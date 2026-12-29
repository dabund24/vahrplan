import type { OptionId, PossibleOptionValues, ProfileConfig } from "./server/profiles/profile";
import type { JourneyDataService } from "#lib/server/journey-data/JourneyDataService.ts";
import type { LineShape } from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";
import type { Locale } from "#lib/paraglide/runtime.js";
import type { ProfileId } from "../params.ts";

export type KeyedItem<T, K extends number | string> = {
	value: T;
	key: K;
};

// see https://github.com/public-transport/hafas-client/blob/336a9ba115d6a7e6b946349376270907f5c0742c/lib/errors.js
export type HafasErrorCode =
	"ACCESS_DENIED" | "INVALID_REQUEST" | "NOT_FOUND" | "SERVER_ERROR" | "QUOTA_EXCEEDED";

export type TransitType = "arrival" | "departure";

export type RelativeTimeType = "earlier" | "later";

export type TransitAttribute = "cancelled" | "additional" | undefined;

/**
 * each time displayed in this app is either representing departure or arrival.
 * Usually, both are shown vertically next to each other.
 * This type represents such a time pair and can be used universally
 */
export type ParsedTime = Partial<
	Record<
		TransitType,
		{
			time: string;
			status?: "on-time" | "delayed" | "cancelled";
			delay?: number;
		} | null
	>
>;

export type ParsedLocation =
	| {
			name: string;
			address?: string;
			id: string;
			readonly type: "station" | "address" | "poi";
			position: { lat: number; lng: number };
	  }
	| ParsedGeolocation;

export type ParsedGeolocation = {
	name: string;
	address?: string;
	id: string;
	readonly type: "currentLocation";
	asAt: Date;
	position: { lat: number; lng: number };
};

/**
 * This type is used whenever a journey comes in touch with a station.
 * In particular, it is used in [transfer blocks]{@linkcode TransferBlock} and for stopovers in [leg blocks]{@linkcode LegBlock}
 */
export type TransitData = {
	location: ParsedLocation;
	attribute?: TransitAttribute;
	attribute2?: TransitAttribute;
	time: ParsedTime;
	scheduledTime: Partial<Record<TransitType, string>>;
	platformData: {
		platform: string;
		platformChanged: boolean;
	} | null;
	platformData2?: {
		platform: string;
		platformChanged: boolean;
	} | null;
};

export type TimeData = {
	type: "absolute" | "relative";
	time: string;
	scrollDirection: RelativeTimeType;
};

export type Product =
	| "longDistanceExpress"
	| "longDistance"
	| "regionalExpress"
	| "regional"
	| "suburban"
	| "subway"
	| "tram"
	| "coach"
	| "bus"
	| "taxi"
	| "ferry";

export type JourneysFilters<
	ProductT extends Product = Product,
	OptionT extends OptionId = OptionId,
> = {
	products: Record<ProductT, boolean>;
	options: { [K in OptionT]: PossibleOptionValues<K> };
};

export type SubJourney = {
	refreshToken: string;
	blocks: JourneyBlock[];
	ticketData?: {
		minPrice?: number;
		currency: string;
		hint?: string;
		url?: string;
	};
} & {
	[K in TransitType as `${K}Time`]: ParsedTime[K];
} & {
	[K in TransitType as `scheduled${Capitalize<K>}Time`]: string | undefined;
};

export type TreeNode = JourneyNode | EmptyNode;

export type JourneyNode = {
	type: "journeyNode";
	timeData: Record<TransitType, string>;
	columnIndex: number;
	rowIndex: number;
	children: TreeNode[];
};

export type EmptyNode = {
	type: "emptyNode";
	children: TreeNode[];
};

export type JourneyBlock =
	| LegBlock
	| WalkingBlock
	| OnwardJourneyBlock
	| TransferBlock
	| LocationBlock
	| ErrorBlock
	| UnselectedBlock;

/**
 * Every block with an even index in a journey is such a block. (*Exception*: unselected journeys!
 * Those consist of one {@linkcode UnselectedBlock})
 *
 * Because users select journeys only based on those blocks, they define the way a journey looks like.
 * Important characteristics:
 * - Selected journeys start and end with a defining block.
 * - Every defining block has a departure time and arrival time
 */
export type DefiningBlock = LegBlock | LocationBlock;

/**
 * Every block with an odd index in a journey is such a block. (*Exception*: unselected journeys! Those consist of one {@linkcode UnselectedBlock})
 *
 * What they look like for a journey depends directly on the preceding and succeeding {@linkcode DefiningBlock}.
 */
export type FillerBlock = Exclude<JourneyBlock, DefiningBlock>;

/**
 * When merging two journeys all possibilities are covered by this type.
 * Check out the function {@linkcode getMergingBlock} in `#lib/merge.ts` for all merging possibilities
 */
export type AdhesiveBlock = LocationBlock | WalkingBlock | TransferBlock | undefined;

export type LegBlock = {
	type: "leg";
	tripId: string;
	blockKey: string;
	attribute?: TransitAttribute;
	duration: number;
	direction?: string;
	name?: string;
	productName?: string;
	product: Product;
	lineShape?: LineShape;
	operator?: string;
	loadFactor?: "low" | "medium" | "high" | "very-high";
	cycle?: {
		min: number;
		max: number;
	};
	tripNumber?: string;
	info: {
		statuses: string[];
		hints: string[];
		isWheelchairAccessible?: boolean;
		isBikeAllowed?: boolean;
		isReservationRequired?: boolean;
	};
	currentLocation?: ParsedGeolocation;
	stopovers: TransitData[];
	polyline: [number, number][];
	highlightData?: { beginIndex: number; endIndex: number };
	precededBy?: "transfer" | "stopover";
	succeededBy?: "transfer" | "stopover";
} & { [K in TransitType as `${K}Data`]: TransitData };

export type WalkingBlock = {
	type: "walk";
	originLocation: ParsedLocation;
	destinationLocation: ParsedLocation;
	polyline: [number, number][];
	time: ParsedTime;
	transferTime: number;
	travelTime?: number;
	distance: number;
};

export type OnwardJourneyBlock = {
	type: "onward-journey";
	originLocation: ParsedLocation;
	destinationLocation: ParsedLocation;
	polyline: [number, number][];
	time: ParsedTime;
	transferTime: number;
	travelTime?: number;
	recommendedAction?: string;
	distance: number;
};

export type TransferBlock = {
	type: "transfer";
	transferTime: number;
	transitData: TransitData;
	arrivalProduct: Product;
	departureProduct: Product;
	isStopover: boolean;
};

export type LocationBlock = {
	type: "location";
	scheduledTime: Partial<Record<TransitType, string>>;
	time: ParsedTime;
	location: ParsedLocation;
	hidden: boolean;
};

export type ErrorBlock = {
	type: "error";
};

export type UnselectedBlock = {
	type: "unselected";
};

export type Trip = {
	leg: LegBlock;
};

export type PopupData = PopupDataStation | PopupDataLine | PopupDataWalk | PopupDataOnwardJourney;

export type PopupDataWalk = {
	type: "walk";
	duration: number;
	walkingTime?: number;
	distance?: number;
};

export type PopupDataLine = {
	type: "line";
	duration: number;
	direction?: string;
	product: Product;
	productName?: string;
	name?: string;
	lineShape?: LineShape;
};

export type PopupDataStation = {
	type: "station";
	transitData: TransitData;
	product1?: Product;
	product2?: Product;
};

export type PopupDataOnwardJourney = {
	type: "onward-journey";
	duration: number;
	travelTime?: number;
	recommendedAction?: string;
	distance: number;
};

export type DatabaseEntry<T> = {
	type: DatabaseEntryType;
	key: string;
	value: T;
	expirationDate: number;
};

export type KeylessDatabaseEntry<T> = Omit<DatabaseEntry<T>, "key">;

export type DatabaseEntryType = "journey" | "journeys";

export type Ctx = {
	profileConfig: ProfileConfig;
	pathBase: `/${Locale}/${ProfileId}/`;
	apiPathBase: `${Ctx["pathBase"]}api/`;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	dataService: JourneyDataService<any, any>; // we do not care about the generic types here!
	lang: Locale;
};
