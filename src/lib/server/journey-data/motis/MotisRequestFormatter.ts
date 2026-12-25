import type { Product } from "#lib/types.ts";
import { JourneyDataRequestFormatter } from "#lib/server/journey-data/JourneyDataRequestFormatter.ts";
import type {
	JourneyDataService,
	JourneyDataServiceConfig,
} from "#lib/server/journey-data/JourneyDataService.ts";
import type {
	MotisOptionId,
	MotisProductMapping,
} from "#lib/server/journey-data/motis/MotisDataService.ts";
import type {
	GeocodeData,
	Mode,
	PlanData,
	RefreshItineraryData,
	StoptimesData,
	TripData,
} from "@motis-project/motis-client";
import type { PossibleOptionValues } from "../../profiles/profile";

/**
 * Addresses and POIs have no id in MOTIS. Instead, their id is a JSON object containing their coordinates.
 * The format is compatible with FPTF locations, which were used previously (via `motis-fptf-client`).
 */
export type MotisCoordinateLocation = {
	type: "location";
	id?: string;
	latitude: number;
	longitude: number;
	name?: string;
	address?: string;
	poi?: boolean;
};

type MotisRequestFormatterConfig<ProductT extends Product> = Omit<
	JourneyDataServiceConfig<ProductT, MotisOptionId>,
	"quota"
> & {
	motisProductMapping: MotisProductMapping<ProductT>;
};

export class MotisRequestFormatter<ProductT extends Product> extends JourneyDataRequestFormatter<
	ProductT,
	MotisOptionId
> {
	private readonly motisProductMapping: MotisProductMapping<ProductT>;

	public constructor({ motisProductMapping, ...config }: MotisRequestFormatterConfig<ProductT>) {
		super(config);
		this.motisProductMapping = motisProductMapping;
	}

	protected override readonly formatOptionValues = {
		bike: (value: PossibleOptionValues<"bike">): PlanData["query"]["requireBikeTransport"] =>
			value,
		accessible: (
			value: PossibleOptionValues<"accessible">,
		): PlanData["query"]["pedestrianProfile"] => (value ? "WHEELCHAIR" : "FOOT"),
		noReservation: (
			value: PossibleOptionValues<"noReservation">,
		): PlanData["query"]["noCompulsoryReservation"] => value,
		minTransferTime: (
			value: PossibleOptionValues<"minTransferTime">,
		): PlanData["query"]["minTransferTime"] => (value === 0 ? undefined : value),
		maxTransfers: (
			value: PossibleOptionValues<"maxTransfers">,
		): PlanData["query"]["maxTransfers"] => (value === -1 ? undefined : value),
	};

	public static readonly isCoordinateLocationId = (id: string): boolean => id.startsWith("{");

	/**
	 * format a location id as a MOTIS place, i.e. a stop id or `lat,lon`
	 */
	private readonly formatPlace = (id: string): string => {
		if (!MotisRequestFormatter.isCoordinateLocationId(id)) {
			return id;
		}
		const { latitude, longitude } = JSON.parse(id) as MotisCoordinateLocation;
		return `${latitude},${longitude}`;
	};

	private readonly formatTransitModes = (
		products: Record<ProductT, boolean>,
	): PlanData["query"]["transitModes"] => {
		const modes: Mode[] = [];
		let isEveryProductSelected = true;
		for (const product in this.motisProductMapping) {
			if (products[product]) {
				modes.push(...this.motisProductMapping[product]);
			} else {
				isEveryProductSelected = false;
			}
		}
		// `TRANSIT` also includes modes that have no vahrplan equivalent (e.g. funiculars)
		return isEveryProductSelected ? ["TRANSIT"] : modes;
	};

	public override readonly formatRequest = {
		journeys: (
			...[{ from, to }, { timeData, filters }, { lang }]: Parameters<
				JourneyDataService<ProductT, MotisOptionId>["journeys"]
			>
		): [PlanData["query"]] => {
			const query: PlanData["query"] = {
				fromPlace: this.formatPlace(from),
				toPlace: this.formatPlace(to),
				transitModes: this.formatTransitModes(filters.products),
				requireBikeTransport: this.formatOptionValues.bike(filters.options.bike),
				pedestrianProfile: this.formatOptionValues.accessible(filters.options.accessible),
				noCompulsoryReservation: this.formatOptionValues.noReservation(
					filters.options.noReservation,
				),
				maxTransfers: this.formatOptionValues.maxTransfers(filters.options.maxTransfers),
				minTransferTime: this.formatOptionValues.minTransferTime(
					filters.options.minTransferTime,
				),
				numItineraries: 10,
				language: [lang],
			};

			if (timeData.type === "absolute") {
				query.time = new Date(timeData.time).toISOString();
				query.arriveBy = timeData.scrollDirection === "earlier";
			} else {
				query.pageCursor = timeData.time;
			}

			return [query];
		},

		refresh: (
			...[token, { lang }]: Parameters<JourneyDataService<ProductT, MotisOptionId>["refresh"]>
		): [RefreshItineraryData["query"]] => [{ itineraryId: token, language: [lang] }],

		trip: (
			...[tripId, { lang }]: Parameters<JourneyDataService<ProductT, MotisOptionId>["trip"]>
		): [TripData["query"]] => [{ tripId, language: [lang] }],

		locations: (
			...[name, { lang }]: Parameters<
				JourneyDataService<ProductT, MotisOptionId>["locations"]
			>
		): [GeocodeData["query"]] => [{ text: name, language: [lang], numResults: 10 }],

		location: (
			...[token, { lang }]: Parameters<
				JourneyDataService<ProductT, MotisOptionId>["location"]
			>
		): [NonNullable<StoptimesData["query"]>] => [{ stopId: token, n: 0, language: [lang] }],
	};
}
