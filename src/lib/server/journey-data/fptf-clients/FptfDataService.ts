import {
	JourneyDataService,
	type JourneyDataServiceConfig,
	type JourneyNodesWithRefs,
} from "#lib/server/journey-data/JourneyDataService.ts";
import type { HafasClient, Line, Location, Station, Stop } from "hafas-client";
import type { ParsedLocation, Product, SubJourney, Trip } from "#lib/types.ts";
import { type VahrplanResult, VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import type { OptionId } from "../../profiles/profile";
import { FptfRequestFormatter } from "#lib/server/journey-data/fptf-clients/FptfRequestFormatter.ts";
import type { LineShapeParser } from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";
import { FptfResponseParser } from "#lib/server/journey-data/fptf-clients/FptfResponseParser.ts";
import type { TicketUrlParser } from "#lib/server/journey-data/TicketUrlParser.ts";
import type { Locale } from "#lib/paraglide/runtime.js";
import { m } from "#lib/paraglide/messages.js";

export type FptfOptionId = Extract<
	OptionId,
	"bike" | "accessible" | "maxTransfers" | "minTransferTime"
>;

// see https://github.com/public-transport/hafas-client/blob/336a9ba115d6a7e6b946349376270907f5c0742c/lib/errors.js
export type HafasError = Error & {
	isHafasError: true;
	code: "ACCESS_DENIED" | "INVALID_REQUEST" | "NOT_FOUND" | "SERVER_ERROR" | "QUOTA_EXCEEDED";
	isCausedByServer: boolean;
	hafasCode: string;
	hafasDescription: string;
};

export type FptfDataServiceConfig<ProductT extends Product> = Pick<
	JourneyDataServiceConfig<ProductT, FptfOptionId>,
	"productMapping" | "quota"
> & {
	client: HafasClient;
	lineShapeParser: LineShapeParser<Line>;
	ticketUrlParser?: TicketUrlParser;
};

/**
 * can be used with fptf-clients like hafas-client, db-vendo-client or motis-client
 */
export class FptfDataService<ProductT extends Product> extends JourneyDataService<
	ProductT,
	FptfOptionId
> {
	private readonly client: HafasClient;
	protected override readonly requestFormatter: FptfRequestFormatter<ProductT>;
	protected override readonly responseParser: FptfResponseParser<ProductT>;

	/**
	 * Create a JourneyDataService from a HafasClient
	 * @param config information about how this client should work.
	 * note that the client must support the `refreshJourney()` endpoint! (check `index.js` to verify)
	 */
	public constructor(config: FptfDataServiceConfig<ProductT>) {
		const optionMapping = {
			bike: "bike",
			accessible: "accessibility",
			maxTransfers: "transfers",
			minTransferTime: "transferTime",
		} as const;
		super({
			productMapping: config.productMapping,
			optionMapping,
			quota: config.quota,
		});

		this.client = config.client;
		this.requestFormatter = new FptfRequestFormatter({
			optionMapping,
			productMapping: config.productMapping,
		});
		this.responseParser = new FptfResponseParser({
			productMapping: config.productMapping,
			lineShapeParser: config.lineShapeParser,
			ticketUrlParser: config.ticketUrlParser,
		});
	}

	public override journeys = (
		...params: Parameters<JourneyDataService<ProductT, FptfOptionId>["journeys"]>
	): Promise<VahrplanResult<JourneyNodesWithRefs>> =>
		this.performRequest(
			"journeys",
			{
				formatReqParams: this.requestFormatter.formatRequest.journeys,
				request: this.client.journeys,
				parseRes: this.responseParser.parseResponse.journeys,
			},
			params[2].lang,
			...params,
		);

	public override refresh = (
		...params: Parameters<JourneyDataService<ProductT, FptfOptionId>["refresh"]>
	): Promise<VahrplanResult<SubJourney>> =>
		this.performRequest(
			"refresh",
			{
				formatReqParams: this.requestFormatter.formatRequest.refresh,
				request: this.client.refreshJourney!,
				parseRes: this.responseParser.parseResponse.refresh,
			},
			params[1].lang,
			...params,
		);

	public override trip = (
		...params: Parameters<JourneyDataService<ProductT, FptfOptionId>["trip"]>
	): Promise<VahrplanResult<Trip>> =>
		this.performRequest(
			"trip",
			{
				formatReqParams: this.requestFormatter.formatRequest.trip,
				request: this.client.trip!,
				parseRes: this.responseParser.parseResponse.trip,
			},
			params[1].lang,
			...params,
		);

	public override location = (
		...params: Parameters<JourneyDataService<ProductT, FptfOptionId>["location"]>
	): Promise<VahrplanResult<ParsedLocation>> => {
		const lang = params[1].lang;
		if (params[0].startsWith("{")) {
			let hafasLocation: Station | Stop | Location;
			try {
				hafasLocation = JSON.parse(params[0]) as Station | Stop | Location;
			} catch {
				return Promise.resolve(new VahrplanError("HAFAS_INVALID_REQUEST", lang));
			}
			const parsedLocation = this.responseParser.parseStationStopLocation(hafasLocation);
			return Promise.resolve(new VahrplanSuccess(parsedLocation));
		}

		return this.performRequest(
			"location",
			{
				formatReqParams: this.requestFormatter.formatRequest.location,
				request: this.client.stop,
				parseRes: this.responseParser.parseResponse.location,
			},
			lang,
			...params,
		);
	};

	public override locations = (
		...params: Parameters<JourneyDataService<ProductT, FptfOptionId>["locations"]>
	): Promise<VahrplanResult<ParsedLocation[]>> =>
		this.performRequest(
			"locations",
			{
				formatReqParams: this.requestFormatter.formatRequest.locations,
				request: this.client.locations,
				parseRes: this.responseParser.parseResponse.locations,
			},
			params[1].lang,
			...params,
		);

	protected override parseError = (err: unknown, lang: Locale): VahrplanError => {
		let errorType: VahrplanError["type"] = "ERROR";
		let message = m.error_date_source_server_possibly_invalid_request({}, { locale: lang });
		if (FptfDataService.isHafasError(err)) {
			if (err.code === "QUOTA_EXCEEDED") {
				// handle this in a special way since this error is not thrown by hafas/hafas-client!!!
				return new VahrplanError("QUOTA_EXCEEDED", lang);
			}
			message = m.error_data_source_something(
				{ something: err.hafasDescription ?? m.error_server({}, { locale: lang }) },
				{ locale: lang },
			);
			errorType = `HAFAS_${err.code ?? "SERVER_ERROR"}`;
		}
		return VahrplanError.withMessage(errorType, message);
	};

	/**
	 * Checks if a given error is an instance of HafasError
	 * @param error
	 * @private
	 */
	private static isHafasError = (error: unknown): error is HafasError => {
		return (
			typeof error === "object" &&
			error !== null &&
			"isHafasError" in error &&
			error.isHafasError === true
		);
	};
}
