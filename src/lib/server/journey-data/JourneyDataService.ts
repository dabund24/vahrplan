import type {
	Ctx,
	JourneysFilters,
	ParsedLocation,
	Product,
	SubJourney,
	TimeData,
	Trip,
} from "#lib/types.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import {
	type UnpackedVahrplanResult,
	type VahrplanResult,
	VahrplanSuccess,
} from "#lib/VahrplanResult.ts";
import type { OptionId } from "../profiles/profile";
import { RateLimiter } from "#lib/server/RateLimiter.ts";
import type { JourneyDataRequestFormatter } from "#lib/server/journey-data/JourneyDataRequestFormatter.ts";
import type { JourneyDataResponseParser } from "#lib/server/journey-data/JourneyDataResponseParser.ts";
import type { Locale } from "#lib/paraglide/runtime.js";

export type JourneyNodesWithRefs = {
	journeys: SubJourney[];
	earlierRef: string;
	laterRef: string;
};

export type JourneyDataServiceConfig<ProductT extends Product, OptionT extends OptionId> = {
	productMapping: Record<ProductT, string>;
	optionMapping: Record<OptionT, string>;
	quota?: ConstructorParameters<typeof RateLimiter>[0];
};

export abstract class JourneyDataService<ProductT extends Product, OptionT extends OptionId> {
	protected abstract readonly requestFormatter: JourneyDataRequestFormatter<ProductT, OptionT>;
	protected abstract readonly responseParser: JourneyDataResponseParser<ProductT>;

	protected products: Record<ProductT, string>;
	protected optionIds: Record<OptionT, string>;
	private rateLimiter: RateLimiter;

	protected constructor(config: JourneyDataServiceConfig<ProductT, OptionT>) {
		this.products = config.productMapping;
		this.optionIds = config.optionMapping;
		this.rateLimiter = new RateLimiter(config.quota ?? { interval: 60, threshold: 60 });
	}

	/**
	 * get journeys between two stations
	 * @param stops where to start and where to go
	 * @param timeData when to depart or when to arrive
	 * @param options additional options
	 */
	public abstract journeys: (
		stops: { from: string; to: string },
		options: { timeData: TimeData; filters: JourneysFilters<ProductT, OptionT> },
		ctx: Pick<Ctx, "lang">,
	) => Promise<VahrplanResult<JourneyNodesWithRefs>>;

	/**
	 * get a journey consisting of multiple sub-journeys
	 * @param tokens refresh tokens of the sub-journeys
	 */
	public abstract refresh: (
		token: string,
		ctx: Pick<Ctx, "lang">,
	) => Promise<VahrplanResult<SubJourney>>;

	/**
	 * get a trip from a tripId
	 * @param tokens refresh tokens of the sub-journeys
	 */
	public abstract trip: (tripId: string, ctx: Pick<Ctx, "lang">) => Promise<VahrplanResult<Trip>>;

	/**
	 * suggest locations based on a string. Can be used for autocomplete inputs
	 * @param name the location to find
	 */
	public abstract locations: (
		name: string,
		ctx: Pick<Ctx, "lang">,
	) => Promise<VahrplanResult<ParsedLocation[]>>;

	/**
	 * get a single location based on a token
	 * @param token the request token of the location
	 */
	public abstract location: (
		token: ParsedLocation["id"],
		ctx: Pick<Ctx, "lang">,
	) => Promise<VahrplanResult<ParsedLocation>>;

	/**
	 * parse an error that may be thrown when data fetching goes wrong
	 * @param err
	 */
	protected abstract parseError: (err: unknown, lang: Locale) => VahrplanError;

	/**
	 * perform a request and return a `VahrplanResult` wrapping the result or a corresponding error
	 * @sealed
	 */
	protected performRequest = <
		EndpointT extends keyof JourneyDataService<ProductT, OptionT>,
		FormattedReqParamsT extends unknown[],
		UnparsedResT,
	>(
		_endpoint: EndpointT,
		callbacks: {
			formatReqParams: (
				...reqData: Parameters<JourneyDataService<ProductT, OptionT>[EndpointT]>
			) => FormattedReqParamsT;
			request: (...params: FormattedReqParamsT) => Promise<UnparsedResT>;
			parseRes: (
				res: UnparsedResT,
			) => UnpackedVahrplanResult<
				Awaited<ReturnType<JourneyDataService<ProductT, OptionT>[EndpointT]>>
			>;
		},
		lang: Locale,
		...reqData: Parameters<JourneyDataService<ProductT, OptionT>[EndpointT]>
	): ReturnType<JourneyDataService<ProductT, OptionT>[EndpointT]> => {
		const formattedReqParams = callbacks.formatReqParams(...reqData);
		return this.requestWithQuota(() => callbacks.request(...formattedReqParams), lang).then(
			(result) =>
				result.isError ? result : new VahrplanSuccess(callbacks.parseRes(result.content)),
		) as ReturnType<JourneyDataService<ProductT, OptionT>[EndpointT]>;
	};

	/** Count each upstream call, including lookups and retries within a single journey search. */
	protected async requestWithQuota<T>(
		request: () => Promise<T>,
		lang: Locale,
	): Promise<VahrplanResult<T>> {
		const result = this.rateLimiter.accessResource("global", request, lang);
		if (result.isError) {
			return result;
		}
		try {
			return new VahrplanSuccess(await result.content);
		} catch (err) {
			return this.parseError(err, lang);
		}
	}
}
