import {
	JourneyDataService,
	type JourneyDataServiceConfig,
	type JourneyNodesWithRefs,
} from "#lib/server/journey-data/JourneyDataService.ts";
import {
	geocode,
	plan,
	refreshItinerary,
	reverseGeocode,
	stoptimes,
	trip,
	type Mode,
} from "@motis-project/motis-client";
import type { ParsedLocation, Product, SubJourney, Trip } from "#lib/types.ts";
import { type VahrplanResult, VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import type { OptionId } from "../../profiles/profile";
import { MotisRequestFormatter } from "#lib/server/journey-data/motis/MotisRequestFormatter.ts";
import {
	MotisResponseParser,
	type MotisLineDetails,
} from "#lib/server/journey-data/motis/MotisResponseParser.ts";
import type { LineShapeParser } from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";
import type { TicketUrlParser } from "#lib/server/journey-data/TicketUrlParser.ts";
import type { Locale } from "#lib/paraglide/runtime.js";
import { m } from "#lib/paraglide/messages.js";
import { isStationId, parseStationId } from "#lib/motisStation.ts";
import { MotisStationResolver } from "./resolveStation.ts";

export type MotisOptionId = Extract<
	OptionId,
	"bike" | "accessible" | "noReservation" | "maxTransfers" | "minTransferTime"
>;

/**
 * maps each vahrplan product to one or more MOTIS modes.
 * The first mode is the canonical one; additional modes are requested and parsed as the same product
 */
export type MotisProductMapping<ProductT extends Product> = Record<
	ProductT,
	readonly [Mode, ...Mode[]]
>;

export type MotisDataServiceConfig<ProductT extends Product> = Pick<
	JourneyDataServiceConfig<ProductT, MotisOptionId>,
	"quota"
> & {
	/** base url of the MOTIS instance, e.g. `https://api.transitous.org` */
	baseUrl: string;
	userAgent: string;
	productMapping: MotisProductMapping<ProductT>;
	lineShapeParser: LineShapeParser<MotisLineDetails>;
	ticketUrlParser?: TicketUrlParser;
};

/**
 * error thrown by requests to a MOTIS instance
 */
export class MotisError extends Error {
	public readonly isMotisError = true as const;

	public constructor(
		public readonly status: number,
		message: string,
	) {
		super(message);
	}
}

/**
 * Talks to a MOTIS instance directly via `@motis-project/motis-client`
 */
export class MotisDataService<ProductT extends Product> extends JourneyDataService<
	ProductT,
	MotisOptionId
> {
	protected override readonly requestFormatter: MotisRequestFormatter<ProductT>;
	protected override readonly responseParser: MotisResponseParser<ProductT>;

	private readonly stations = new MotisStationResolver();
	private readonly requestConfig: {
		baseUrl: string;
		headers: Record<string, string>;
		querySerializer: { array: { explode: false; style: "form" } };
	};

	public constructor(config: MotisDataServiceConfig<ProductT>) {
		const optionMapping = {
			bike: "requireBikeTransport",
			accessible: "pedestrianProfile",
			noReservation: "noCompulsoryReservation",
			maxTransfers: "maxTransfers",
			minTransferTime: "minTransferTime",
		} as const;
		const primaryProductMapping = MotisDataService.getPrimaryProductMapping(
			config.productMapping,
		);
		super({
			productMapping: primaryProductMapping,
			optionMapping,
			quota: config.quota,
		});

		this.requestConfig = {
			baseUrl: config.baseUrl,
			headers: { "User-Agent": config.userAgent },
			// MOTIS expects comma separated lists for array parameters
			querySerializer: { array: { explode: false, style: "form" } },
		};
		this.requestFormatter = new MotisRequestFormatter({
			optionMapping,
			productMapping: primaryProductMapping,
			motisProductMapping: config.productMapping,
		});
		this.responseParser = new MotisResponseParser({
			productMapping: config.productMapping,
			lineShapeParser: config.lineShapeParser,
			ticketUrlParser: config.ticketUrlParser,
		});
	}

	/**
	 * wrap a motis-client call such that it throws a {@linkcode MotisError} on failure
	 * and resolves to the response data otherwise
	 */
	private readonly request =
		<QueryT, DataT>(
			endpoint: (options: {
				query: QueryT;
				baseUrl: string;
				headers: Record<string, string>;
				querySerializer: { array: { explode: false; style: "form" } };
			}) => Promise<{ data?: DataT; error?: unknown; response: Response }>,
		) =>
		async (query: QueryT): Promise<DataT> => {
			const { data, error, response } = await endpoint({ ...this.requestConfig, query });
			if (error !== undefined || data === undefined) {
				throw new MotisError(response.status, MotisDataService.getErrorMessage(error));
			}
			return data;
		};

	public override journeys = async (
		...[stops, options, ctx]: Parameters<
			JourneyDataService<ProductT, MotisOptionId>["journeys"]
		>
	): Promise<VahrplanResult<JourneyNodesWithRefs>> => {
		const requestPlan = this.request(plan);
		const result = await this.stations.planJourney(
			stops,
			(ids) => {
				const [query] = this.requestFormatter.formatRequest.journeys(ids, options, ctx);
				return this.requestWithQuota(() => requestPlan(query), ctx.lang);
			},
			({ lat, lon }) => {
				const requestStops = this.request(reverseGeocode);
				const place = `${lat},${lon}`;
				return this.requestWithQuota(
					() => requestStops({ place, type: ["STOP"], numResults: 10 }),
					ctx.lang,
				);
			},
			ctx.lang,
		);
		return result.isError
			? result
			: new VahrplanSuccess(this.responseParser.parseResponse.journeys(result.content));
	};

	public override refresh = (
		...params: Parameters<JourneyDataService<ProductT, MotisOptionId>["refresh"]>
	): Promise<VahrplanResult<SubJourney>> =>
		this.performRequest(
			"refresh",
			{
				formatReqParams: this.requestFormatter.formatRequest.refresh,
				request: this.request(refreshItinerary),
				parseRes: this.responseParser.parseResponse.refresh,
			},
			params[1].lang,
			...params,
		);

	public override trip = (
		...params: Parameters<JourneyDataService<ProductT, MotisOptionId>["trip"]>
	): Promise<VahrplanResult<Trip>> =>
		this.performRequest(
			"trip",
			{
				formatReqParams: this.requestFormatter.formatRequest.trip,
				request: this.request(trip),
				parseRes: this.responseParser.parseResponse.trip,
			},
			params[1].lang,
			...params,
		);

	public override location = (
		...params: Parameters<JourneyDataService<ProductT, MotisOptionId>["location"]>
	): Promise<VahrplanResult<ParsedLocation>> => {
		const [id, { lang }] = params;
		if (isStationId(id)) {
			const station = parseStationId(id);
			if (!station) {
				return Promise.resolve(new VahrplanError("HAFAS_INVALID_REQUEST", lang));
			}
			return Promise.resolve(
				new VahrplanSuccess<ParsedLocation>({
					type: "station",
					id,
					name: station.name,
					position: { lat: station.lat, lng: station.lon },
				}),
			);
		}
		if (MotisRequestFormatter.isCoordinateLocationId(id)) {
			// addresses and pois are encoded in their id, no request necessary
			const parsedLocation = this.responseParser.parseCoordinateLocationId(id);
			if (parsedLocation === undefined) {
				return Promise.resolve(new VahrplanError("HAFAS_INVALID_REQUEST", lang));
			}
			return Promise.resolve(new VahrplanSuccess(parsedLocation));
		}

		return this.performRequest(
			"location",
			{
				formatReqParams: this.requestFormatter.formatRequest.location,
				request: this.request(stoptimes),
				parseRes: this.responseParser.parseResponse.location,
			},
			lang,
			...params,
		);
	};

	public override locations = (
		...params: Parameters<JourneyDataService<ProductT, MotisOptionId>["locations"]>
	): Promise<VahrplanResult<ParsedLocation[]>> =>
		this.performRequest(
			"locations",
			{
				formatReqParams: this.requestFormatter.formatRequest.locations,
				request: this.request(geocode),
				parseRes: this.responseParser.parseResponse.locations,
			},
			params[1].lang,
			...params,
		);

	protected override parseError = (err: unknown, lang: Locale): VahrplanError => {
		if (!MotisDataService.isMotisError(err)) {
			return VahrplanError.withMessage(
				"ERROR",
				m.error_date_source_server_possibly_invalid_request({}, { locale: lang }),
			);
		}
		const message = m.error_data_source_something(
			{ something: err.message || m.error_server({}, { locale: lang }) },
			{ locale: lang },
		);
		return VahrplanError.withMessage(MotisDataService.getErrorType(err.status), message);
	};

	private static readonly getErrorType = (status: number): VahrplanError["type"] => {
		switch (status) {
			case 400:
			case 422:
				return "HAFAS_INVALID_REQUEST";
			case 401:
			case 403:
				return "HAFAS_ACCESS_DENIED";
			case 404:
				return "HAFAS_NOT_FOUND";
			case 429:
				return "HAFAS_QUOTA_EXCEEDED";
			default:
				return "HAFAS_SERVER_ERROR";
		}
	};

	private static readonly getErrorMessage = (error: unknown): string => {
		if (typeof error === "string") {
			return error;
		}
		if (
			typeof error === "object" &&
			error !== null &&
			"error" in error &&
			typeof error.error === "string"
		) {
			return error.error;
		}
		return "";
	};

	private static readonly isMotisError = (error: unknown): error is MotisError =>
		typeof error === "object" &&
		error !== null &&
		"isMotisError" in error &&
		error.isMotisError === true;

	private static readonly getPrimaryProductMapping = <ProductT extends Product>(
		productMapping: MotisProductMapping<ProductT>,
	): Record<ProductT, string> => {
		const res = {} as Record<ProductT, string>;
		for (const product in productMapping) {
			res[product] = productMapping[product][0];
		}
		return res;
	};
}
