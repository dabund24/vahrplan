import type { Ctx, JourneysFilters, Product, RelativeTimeType, TimeData } from "#lib/types.ts";
import type { RequestEvent } from "./$types";
import { QueryParamSettable } from "#lib/api-client/QueryParamSettableApiClient.ts";
import type { CamelToKebab } from "#lib/utilityTypes.ts";
import type { DiagramData, DisplayedFormData } from "#lib/state/diagramSession.svelte.ts";
import { NonApiUsable } from "#lib/api-client/NonApiUsableApiClient.ts";
import { ApiClient, type MinimalRequestEvent } from "#lib/api-client/ApiClient.ts";
import {
	DEFAULT_LOCALE,
	DIAGRAM_COLUMN_MAX_REQUESTS,
	DIAGRAM_MAX_COLUMNS,
	DIAGRAM_MIN_COLUMNS,
} from "#lib/constants.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import {
	type PlausibleProp,
	PlausiblePropSettable,
} from "#lib/api-client/PlausiblePropSettableApiClient.ts";
import type { OptionId, PossibleOptionValues, Profile } from "#lib/server/profiles/profile.ts";
import { m } from "#lib/paraglide/messages.js";
import { extractLocaleFromUrl } from "#lib/paraglide/runtime.js";
import {
	decodeSelection,
	encodeSelection,
	type SubJourneySelection,
} from "#lib/diagramSelection.ts";

type ReqType = {
	stops: string[];
	timeData: TimeData;
	filters: JourneysFilters;
	selections: SubJourneySelection[];
};

type ResType = DiagramData & {
	selection: number[];
};

export class GetDiagramApiClient extends NonApiUsable<ReqType, ResType, RequestEvent>()(
	PlausiblePropSettable<ReqType, ResType, RequestEvent>()(
		QueryParamSettable<ReqType, ResType, RequestEvent>()(
			ApiClient<ReqType, ResType, "GET", RequestEvent>,
		),
	),
) {
	protected override readonly methodType = "GET";
	protected override readonly route = "diagram";
	protected override readonly isLoadingAnimated = true;
	protected override readonly cacheMaxAge = 120;
	protected override readonly queryParamNames = {
		stops: "stops",
		time: "time",
		timeRole: "time-role",
		longDistanceExpress: "long-distance-express",
		longDistance: "long-distance",
		regionalExpress: "regional-express",
		regional: "regional",
		suburban: "suburban",
		subway: "subway",
		tram: "tram",
		coach: "coach",
		bus: "bus",
		taxi: "taxi",
		ferry: "ferry",
		bike: "bike",
		accessible: "accessible",
		noReservation: "no-reservation",
		maxTransfers: "max-transfers",
		minTransferTime: "min-transfer-time",
		selections: "selections",
	} as const satisfies Record<string, string> & {
		[K in keyof ReqType["filters"]["products"]]: CamelToKebab<K>;
	};

	protected override formatQueryParams = (
		content: ReqType,
		{ profileConfig }: Pick<Ctx, "profileConfig">,
	): URLSearchParams => {
		const queryParams = new URLSearchParams();
		this.writeArrayQueryParameter(queryParams, this.queryParamNames.stops, content.stops);
		queryParams.set(this.queryParamNames.time, content.timeData.time);
		queryParams.set(
			this.queryParamNames.timeRole,
			content.timeData.scrollDirection === "later" ? "departure" : "arrival",
		);

		let product: Product;
		for (product in profileConfig.products) {
			// only set products from profile config
			this.writeBooleanQueryParameter(
				queryParams,
				this.queryParamNames[product],
				content.filters.products[product],
			);
		}

		let optionKey: OptionId;
		for (optionKey in profileConfig.options) {
			// only set options from profile config
			const value = content.filters.options[optionKey];
			if (typeof value === "boolean") {
				this.writeBooleanQueryParameter(
					queryParams,
					this.queryParamNames[optionKey],
					value,
				);
			} else {
				queryParams.set(this.queryParamNames[optionKey], String(value));
			}
		}

		const selections = content.selections ?? [];
		if (selections.some((selection) => selection !== null)) {
			this.writeArrayQueryParameter(
				queryParams,
				this.queryParamNames.selections,
				selections.map(encodeSelection),
			);
		}

		return queryParams;
	};

	/**
	 * read an option value from a query parameter; return the default value if it doesn't exist
	 * @param key option key
	 * @param defaultValue
	 * @param queryParams
	 */
	private readNonBooleanOptionValue = <
		KeyT extends {
			[K in OptionId]: PossibleOptionValues<K> extends boolean ? never : K;
		}[OptionId],
	>(
		key: KeyT,
		defaultValue: PossibleOptionValues<KeyT> &
			(typeof Profile.availableOptions)[KeyT]["defaultValue"],
		queryParams: URLSearchParams,
	): PossibleOptionValues<KeyT> => {
		const paramValue = queryParams.get(this.queryParamNames[key]);
		if (paramValue === null) {
			return defaultValue;
		}
		return Number(paramValue) as PossibleOptionValues<KeyT>;
		// disambiguate between string and number param once a number param exists
	};

	protected override parseRequestContent = (
		reqEvent: MinimalRequestEvent<"GET", RequestEvent>,
	): ReqType => {
		const url = reqEvent.url;
		const lang = extractLocaleFromUrl(url) ?? DEFAULT_LOCALE;
		const stops = this.readArrayQueryParameter(url.searchParams, this.queryParamNames.stops);
		const timeParam = url.searchParams.get(this.queryParamNames.time);
		const scrollDirection: RelativeTimeType =
			url.searchParams.get(this.queryParamNames.timeRole) === "arrival" ? "earlier" : "later";

		if (stops.length - 1 < DIAGRAM_MIN_COLUMNS || stops.length - 1 > DIAGRAM_MAX_COLUMNS) {
			return VahrplanError.withMessage(
				"HAFAS_INVALID_REQUEST",
				m.error_invalid_connection_count({}, { locale: lang }),
			).throwIfError();
		}

		if (timeParam === null) {
			return VahrplanError.withMessage(
				"HAFAS_INVALID_REQUEST",
				m.error_invalid_time({}, { locale: lang }),
			).throwIfError();
		}

		const products: Record<Product, boolean> = {
			longDistanceExpress: url.searchParams.has(this.queryParamNames.longDistanceExpress),
			longDistance: url.searchParams.has(this.queryParamNames.longDistance),
			regionalExpress: url.searchParams.has(this.queryParamNames.regionalExpress),
			regional: url.searchParams.has(this.queryParamNames.regional),
			suburban: url.searchParams.has(this.queryParamNames.suburban),
			subway: url.searchParams.has(this.queryParamNames.subway),
			tram: url.searchParams.has(this.queryParamNames.tram),
			coach: url.searchParams.has(this.queryParamNames.coach),
			bus: url.searchParams.has(this.queryParamNames.bus),
			taxi: url.searchParams.has(this.queryParamNames.taxi),
			ferry: url.searchParams.has(this.queryParamNames.ferry),
		};

		const options: { [K in OptionId]: PossibleOptionValues<K> } = {
			bike: url.searchParams.has(this.queryParamNames.bike),
			accessible: url.searchParams.has(this.queryParamNames.accessible),
			noReservation: url.searchParams.has(this.queryParamNames.noReservation),
			maxTransfers: this.readNonBooleanOptionValue("maxTransfers", -1, url.searchParams),
			minTransferTime: this.readNonBooleanOptionValue("minTransferTime", 0, url.searchParams),
		};

		const encodedSelections = this.readArrayQueryParameter(
			url.searchParams,
			this.queryParamNames.selections,
		);
		// the selection is non-essential, so ignore it instead of failing if it doesn't fit the stops
		const selections =
			encodedSelections.length === stops.length - 1
				? encodedSelections.map(decodeSelection)
				: [];

		return {
			stops,
			selections,
			timeData: {
				type: "absolute",
				time: timeParam,
				scrollDirection,
			},
			filters: {
				products,
				options,
			},
		};
	};

	protected override estimateUpstreamCalls = (reqContent: ReqType): number =>
		1 + (reqContent.stops.length - 2) * DIAGRAM_COLUMN_MAX_REQUESTS; // first column is always one request
	protected override formatProps = (
		content: ReqType,
	): Record<PlausibleProp, string | number> => ({ viaCount: content.stops.length - 2 });

	protected override formatNonApiPath = (
		content: ReqType,
		ctx: Pick<Ctx, "profileConfig" | "pathBase">,
	): { path: string; query: URLSearchParams } => ({
		path: `${ctx.pathBase}diagram`,
		query: this.formatQueryParams(content, ctx),
	});

	protected override requestEventFromUrl = (
		url: URL,
		ctx: Pick<Ctx, "profileConfig">,
	): MinimalRequestEvent<"GET", RequestEvent> => ({
		url,
		params: { profile: ctx.profileConfig.id },
	});

	public formDataToRequestData = (
		formData: DisplayedFormData,
		selections: SubJourneySelection[] = [],
	): ReqType => ({
		stops: formData.locations.map((l) => l.value.id),
		timeData: formData.timeData,
		filters: formData.filters,
		selections,
	});
}
