import { JourneyDataResponseParser } from "#lib/server/journey-data/JourneyDataResponseParser.ts";
import type {
	JourneyBlock,
	LegBlock,
	LocationBlock,
	OnwardJourneyBlock,
	ParsedGeolocation,
	ParsedLocation,
	ParsedTime,
	Product,
	SubJourney,
	TransitAttribute,
	TransitData,
	TransitType,
	WalkingBlock,
} from "#lib/types.ts";
import type {
	MotisDataService,
	MotisDataServiceConfig,
} from "#lib/server/journey-data/motis/MotisDataService.ts";
import type { JourneyNodesWithRefs } from "#lib/server/journey-data/JourneyDataService.ts";
import { withStationId } from "#lib/motisStation.ts";
import type { MotisCoordinateLocation } from "#lib/server/journey-data/motis/MotisRequestFormatter.ts";
import type { LineShapeParser } from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";
import type { TicketUrlParser } from "#lib/server/journey-data/TicketUrlParser.ts";
import type { UnpackedVahrplanResult } from "#lib/VahrplanResult.ts";
import { dateDifference, getFirstAndLastTime } from "#lib/util.ts";
import { transferToBlock } from "#lib/merge.ts";
import type {
	Alert,
	EncodedPolyline,
	GeocodeResponse,
	Itinerary,
	Leg,
	Match,
	Mode,
	Place,
	PlanResponse,
	StoptimesResponse,
} from "@motis-project/motis-client";

/**
 * line information line shape parsers for MOTIS data operate on
 */
export type MotisLineDetails = {
	name?: string;
	productName?: string;
	operatorId?: string;
	operatorName?: string;
	backgroundColor?: string;
	textColor?: string;
};

type MotisResponseParserConfig<ProductT extends Product> = Pick<
	MotisDataServiceConfig<ProductT>,
	"productMapping" | "lineShapeParser" | "ticketUrlParser"
>;

type MotisTimeData = {
	planned: string | undefined;
	realtime: string | undefined;
	cancelled: boolean;
};

/** modes of legs that are not served by public transport */
const STREET_MODES = new Set<Mode>([
	"WALK",
	"BIKE",
	"RENTAL",
	"CAR",
	"HGV",
	"CAR_PARKING",
	"CAR_DROPOFF",
]);

export class MotisResponseParser<
	ProductT extends Product,
> extends JourneyDataResponseParser<ProductT> {
	private readonly lineShapeParser: LineShapeParser<MotisLineDetails>;
	private readonly ticketUrlParser?: TicketUrlParser;
	private readonly modeToProduct: Partial<Record<Mode, ProductT>> = {};

	public constructor({
		lineShapeParser,
		ticketUrlParser,
		productMapping,
	}: MotisResponseParserConfig<ProductT>) {
		const primaryProductMapping = {} as Record<ProductT, string>;
		for (const product in productMapping) {
			primaryProductMapping[product] = productMapping[product][0];
		}
		super({ productMapping: primaryProductMapping });
		this.lineShapeParser = lineShapeParser;
		this.ticketUrlParser = ticketUrlParser;
		for (const product in productMapping) {
			for (const mode of productMapping[product]) {
				this.modeToProduct[mode] = product;
			}
		}
	}

	protected override readonly parseProduct = (mode: string | undefined): Product =>
		this.modeToProduct[mode as Mode] ?? "longDistanceExpress";

	protected override readonly parseSubJourney = (itinerary: Itinerary): SubJourney => {
		const blocks = this.parseJourneyBlocks(itinerary);
		const { time, scheduledTime } = getFirstAndLastTime(blocks);
		const ticketData = this.parseTicketData(itinerary);
		const res = {
			refreshToken: itinerary.id,
			blocks,
			scheduledArrivalTime: scheduledTime.arrival,
			scheduledDepartureTime: scheduledTime.departure,
			arrivalTime: time.arrival.arrival ?? { time: new Date(0).toISOString() },
			departureTime: time.departure.departure ?? { time: new Date(0).toISOString() },
		};
		if (this.ticketUrlParser !== undefined && ticketData !== undefined) {
			ticketData.url ??= this.ticketUrlParser.generateTicketUrl(res);
		}

		return { ...res, ticketData };
	};

	protected override readonly parseJourneyBlocks = (itinerary: Itinerary): JourneyBlock[] => {
		const legs = itinerary.legs;
		const blocks: JourneyBlock[] = [];
		for (let i = 0; i < legs.length; i++) {
			const leg = legs[i];
			const nextLeg = legs.at(i + 1);
			const lastBlock = blocks.at(-1);
			if (STREET_MODES.has(leg.mode)) {
				const nextDeparture = nextLeg?.startTime ?? leg.endTime;
				const thisBlock = this.parseWalkingBlock(leg, nextDeparture);
				blocks.push(thisBlock);
				if (i === 0) {
					// journey starts with walk => location at beginning
					blocks.splice(
						0,
						0,
						this.parseLocationBlock(
							{ planned: leg.scheduledStartTime, realtime: leg.startTime },
							thisBlock.originLocation,
							"departure",
						),
					);
				}
				if (nextLeg === undefined) {
					// journey ends with walk => location at end
					blocks.push(
						this.parseLocationBlock(
							{ planned: leg.scheduledEndTime, realtime: leg.endTime },
							thisBlock.destinationLocation,
							"arrival",
						),
					);
				}
				continue;
			}
			const thisBlock = this.parseLegBlock(leg);
			blocks.push(thisBlock);
			if (lastBlock?.type === "leg") {
				// last two blocks are legs => no walk => transfer needs to be inserted
				const transferBlock = transferToBlock(
					lastBlock.arrivalData,
					lastBlock.product,
					thisBlock.departureData,
					thisBlock.product,
					false,
				);
				blocks.splice(-1, 0, transferBlock);
				lastBlock.succeededBy = "transfer";
				thisBlock.precededBy = "transfer";
			}
		}
		return blocks.length > 0 ? blocks : [{ type: "error" }];
	};

	protected override readonly parseLegBlock = (leg: Leg): LegBlock => {
		const lineDetails = this.parseLineDetails(leg);
		const departureLocation = this.parseStationStopLocation(leg.from);
		const arrivalLocation = this.parseStationStopLocation(leg.to);
		const stopovers = (leg.intermediateStops ?? []).map((stop) =>
			this.parseStopover(stop, leg.realTime),
		);
		const isDepartureCancelled = MotisResponseParser.isCancelled(leg.from);
		const isArrivalCancelled = MotisResponseParser.isCancelled(leg.to);
		return {
			type: "leg",
			tripId: leg.tripId ?? "",
			blockKey:
				`${leg.agencyName}${leg.tripShortName ?? leg.tripId}${lineDetails.name}${leg.headsign}`.replace(
					/\W/g,
					"_",
				), // make it usable as a css variable
			attribute: leg.cancelled ? "cancelled" : !leg.scheduled ? "additional" : undefined,
			departureData: {
				location: departureLocation,
				attribute: this.parseTransitAttribute(leg.from),
				...this.parseSingleTime(
					{
						planned: leg.scheduledStartTime,
						realtime: leg.realTime ? leg.startTime : undefined,
						cancelled: isDepartureCancelled,
					},
					"departure",
				),
				platformData: this.parsePlatformData(leg.from, isDepartureCancelled),
			},
			arrivalData: {
				location: arrivalLocation,
				attribute: this.parseTransitAttribute(leg.to),
				...this.parseSingleTime(
					{
						planned: leg.scheduledEndTime,
						realtime: leg.realTime ? leg.endTime : undefined,
						cancelled: isArrivalCancelled,
					},
					"arrival",
				),
				platformData: this.parsePlatformData(leg.to, isArrivalCancelled),
			},
			duration: dateDifference(leg.startTime, leg.endTime) ?? 0,
			direction: leg.headsign === "" ? undefined : leg.headsign,
			name: lineDetails.name ?? lineDetails.productName,
			productName: lineDetails.productName ?? lineDetails.name,
			product: this.parseProduct(leg.mode),
			lineShape: this.lineShapeParser.getLineShape(lineDetails),
			operator: leg.agencyName,
			loadFactor: this.parseLoadFactor(),
			cycle: this.parseCycle(),
			tripNumber: leg.tripShortName === "" ? undefined : leg.tripShortName,
			info: this.parseLegInfo(leg),
			currentLocation: this.parseLegCurrentLocation(),
			stopovers,
			polyline: this.parsePolyline(leg.legGeometry, [
				departureLocation,
				...stopovers.map(({ location }) => location),
				arrivalLocation,
			]),
		};
	};

	private readonly parseLineDetails = (leg: Leg): MotisLineDetails => {
		// e.g. "RE 1 (12345)" -> "RE 1"
		const name = (leg.displayName ?? leg.routeLongName ?? leg.routeShortName)?.replace(
			/\s\(.*\)$/,
			"",
		);
		// e.g. "ICE 123" -> "ICE"
		const parsedProductName = (name?.replace(/[\d()]+/g, "") ?? "").trim().split(" ")[0];
		const productName = parsedProductName !== "" ? parsedProductName : leg.category?.shortName;
		const preprocessColor = (color: string | undefined): string | undefined =>
			color === undefined ? undefined : `#${color}`;
		return {
			name,
			productName,
			operatorId: leg.agencyId,
			operatorName: leg.agencyName,
			backgroundColor: preprocessColor(leg.routeColor),
			textColor: preprocessColor(leg.routeTextColor),
		};
	};

	protected override readonly parseLegCurrentLocation = (): ParsedGeolocation | undefined =>
		undefined;

	protected override readonly parseLocationBlock = (
		{ planned, realtime }: { planned: string | undefined; realtime: string },
		location: ParsedLocation,
		type: TransitType,
	): LocationBlock => ({
		type: "location",
		location,
		time: this.parseSingleTime(
			{ planned: realtime, realtime: undefined, cancelled: false },
			type,
		).time,
		scheduledTime: this.parseSingleTime(
			{ planned, realtime: undefined, cancelled: false },
			type,
		).scheduledTime,
		hidden: false,
	});

	protected override readonly parseWalkingBlock = (
		walk: Leg,
		nextDeparture: string,
	): WalkingBlock => {
		const originLocation = this.parseStationStopLocation(walk.from);
		const destinationLocation = this.parseStationStopLocation(walk.to);
		return {
			type: "walk",
			originLocation,
			destinationLocation,
			polyline: this.parsePolyline(walk.legGeometry, [originLocation, destinationLocation]),
			...this.parseTimePair(
				{
					planned: walk.scheduledStartTime,
					realtime: walk.realTime ? walk.startTime : undefined,
					cancelled: false,
				},
				{
					planned: walk.scheduledEndTime,
					realtime: walk.realTime ? walk.endTime : undefined,
					cancelled: false,
				},
			),
			transferTime: dateDifference(walk.startTime, nextDeparture) ?? 0,
			travelTime: dateDifference(walk.startTime, walk.endTime),
			distance: Math.round(
				walk.distance ??
					MotisResponseParser.distance(
						originLocation.position,
						destinationLocation.position,
					),
			),
		};
	};

	/**
	 * MOTIS has no concept of onward journeys
	 */
	protected override readonly parseOnwardJourneyBlock = (
		leg: Leg,
		nextDeparture: string,
	): OnwardJourneyBlock => ({
		...this.parseWalkingBlock(leg, nextDeparture),
		type: "onward-journey",
		recommendedAction: undefined,
	});

	/**
	 * parse a place as it occurs in journeys and trips
	 */
	public override readonly parseStationStopLocation = (place: Place): ParsedLocation => {
		if (place.stopId !== undefined) {
			return {
				name: place.name,
				id: place.stopId,
				type: "station",
				position: { lat: place.lat, lng: place.lon },
			};
		}
		return this.parseCoordinateLocation({
			type: "location",
			latitude: place.lat,
			longitude: place.lon,
			name: place.name,
		});
	};

	/**
	 * parse a geocoding match
	 */
	private readonly parseMatch = (match: Match): ParsedLocation => {
		const address = MotisResponseParser.parseAreas(match);
		if (match.type === "STOP") {
			const station: ParsedLocation = {
				name: match.name,
				address,
				id: match.id,
				type: "station",
				position: { lat: match.lat, lng: match.lon },
			};
			return withStationId(station);
		}
		return this.parseCoordinateLocation({
			type: "location",
			id: match.id,
			latitude: match.lat,
			longitude: match.lon,
			name: match.name,
			address,
			poi: match.type === "PLACE" ? true : undefined,
		});
	};

	private readonly parseCoordinateLocation = (
		location: MotisCoordinateLocation,
	): ParsedLocation => ({
		name: location.name ?? location.address ?? "undefined",
		address: location.name !== undefined ? location.address : undefined,
		id: JSON.stringify(location),
		type: location.poi ? "poi" : "address",
		position: { lat: location.latitude, lng: location.longitude },
	});

	/**
	 * parse a location from its id, if the id is a json-encoded {@linkcode MotisCoordinateLocation}
	 */
	public readonly parseCoordinateLocationId = (id: string): ParsedLocation | undefined => {
		let location: Partial<MotisCoordinateLocation>;
		try {
			location = JSON.parse(id) as Partial<MotisCoordinateLocation>;
		} catch {
			return undefined;
		}
		if (typeof location.latitude !== "number" || typeof location.longitude !== "number") {
			return undefined;
		}
		return this.parseCoordinateLocation(location as MotisCoordinateLocation);
	};

	public override readonly parsePolyline = (
		polyline: EncodedPolyline | undefined,
		stops: [ParsedLocation, ...ParsedLocation[], ParsedLocation],
	): LegBlock["polyline"] => {
		const points =
			polyline !== undefined && polyline.points !== ""
				? MotisResponseParser.decodePolyline(polyline.points, polyline.precision)
				: [];
		if (points.length < 3) {
			return stops.map((stop) => [stop.position.lat, stop.position.lng]);
		}
		const first = stops[0].position;
		const last = stops[stops.length - 1].position;
		return [[first.lat, first.lng], ...points, [last.lat, last.lng]];
	};

	protected override readonly parseStopover = (
		stop: Place,
		legHasRealtime: boolean,
	): TransitData => {
		const isStopCancelled = MotisResponseParser.isCancelled(stop);
		return {
			location: this.parseStationStopLocation(stop),
			attribute: this.parseTransitAttribute(stop),
			...this.parseTimePair(
				{
					planned: stop.scheduledArrival,
					realtime: legHasRealtime ? stop.arrival : undefined,
					cancelled: isStopCancelled,
				},
				{
					planned: stop.scheduledDeparture,
					realtime: legHasRealtime ? stop.departure : undefined,
					cancelled: isStopCancelled,
				},
			),
			platformData: this.parsePlatformData(stop, isStopCancelled),
		};
	};

	protected override readonly parseSingleTime = (
		{ planned, realtime, cancelled }: MotisTimeData,
		type: TransitType,
	): Pick<TransitData, "time" | "scheduledTime"> => {
		if (planned === undefined) {
			return { scheduledTime: {}, time: { [type]: null } };
		}
		const delay = realtime !== undefined ? dateDifference(planned, realtime) : undefined;

		let status: NonNullable<ParsedTime[TransitType]>["status"];
		if (cancelled) {
			status = "cancelled";
		} else if (delay === undefined) {
			status = undefined;
		} else {
			status = delay <= 5 ? "on-time" : "delayed";
		}

		return {
			scheduledTime: {
				[type]: new Date(planned ?? "").toISOString(),
			},
			time: {
				[type]: {
					time: new Date(realtime ?? planned ?? "").toISOString(),
					delay: delay !== undefined ? Math.round(delay) : undefined,
					status,
				},
			},
		};
	};

	protected override readonly parseTimePair = (
		arrivalTimeData: MotisTimeData,
		departureTimeData: MotisTimeData,
	): Pick<TransitData, "time" | "scheduledTime"> => {
		const { scheduledTime: scheduledArrivalTime, time: arrivalTime } = this.parseSingleTime(
			arrivalTimeData,
			"arrival",
		);
		const { scheduledTime: scheduledDepartureTime, time: departureTime } = this.parseSingleTime(
			departureTimeData,
			"departure",
		);
		return {
			scheduledTime: { ...scheduledArrivalTime, ...scheduledDepartureTime },
			time: { ...arrivalTime, ...departureTime },
		};
	};

	protected override readonly parsePlatformData = (
		place: Place,
		isCancelled: boolean,
	): TransitData["platformData"] => {
		const platform = place.track ?? place.scheduledTrack;
		if (isCancelled || platform === undefined || platform === "") {
			return null;
		}
		return {
			platform,
			platformChanged:
				place.scheduledTrack !== undefined && platform !== place.scheduledTrack,
		};
	};

	protected override readonly parseTransitAttribute = (place: Place): TransitAttribute =>
		MotisResponseParser.isCancelled(place) ? "cancelled" : undefined;

	protected override readonly parseLegInfo = (leg: Leg): LegBlock["info"] => {
		const alerts: Alert[] = [
			...(leg.alerts ?? []),
			...(leg.from.alerts ?? []),
			...(leg.to.alerts ?? []),
		];
		const info: LegBlock["info"] = {
			statuses: [],
			hints: [],
			isBikeAllowed: leg.bikesAllowed,
			isWheelchairAccessible: leg.wheelchairAccessible === "ACCESSIBLE",
			isReservationRequired: leg.reservation === "COMPULSORY",
		};
		const seen = new Set<string>();
		for (const alert of alerts) {
			const text = alert.descriptionText || alert.headerText;
			if (text === undefined || text === "" || seen.has(text)) {
				continue;
			}
			seen.add(text);
			info.statuses.push(text);
		}
		return info;
	};

	/**
	 * MOTIS does not provide load factors
	 */
	protected override readonly parseLoadFactor = (): LegBlock["loadFactor"] => undefined;

	/**
	 * MOTIS does not provide cycle information
	 */
	protected override readonly parseCycle = (): LegBlock["cycle"] => undefined;

	/**
	 * MOTIS does not provide prices for journeys. If all transit legs share a ticket url, it is used.
	 * TODO improve
	 */
	protected override readonly parseTicketData = (
		itinerary: Itinerary,
	): SubJourney["ticketData"] => {
		const ticketUrls = new Set(
			itinerary.legs
				.filter(({ mode }) => !STREET_MODES.has(mode))
				.map(({ ticketUrls }) => ticketUrls?.web),
		);
		const [url] = ticketUrls;
		return {
			currency: "EUR",
			url: ticketUrls.size === 1 ? url : undefined,
		};
	};

	public override readonly parseResponse = {
		journeys: (res: PlanResponse): JourneyNodesWithRefs => ({
			journeys: res.itineraries.map(this.parseSubJourney),
			earlierRef: res.previousPageCursor,
			laterRef: res.nextPageCursor,
		}),

		refresh: (
			res: Itinerary,
		): UnpackedVahrplanResult<Awaited<ReturnType<MotisDataService<ProductT>["refresh"]>>> =>
			this.parseSubJourney(res),

		trip: (
			res: Itinerary,
		): UnpackedVahrplanResult<Awaited<ReturnType<MotisDataService<ProductT>["trip"]>>> => {
			const leg = res.legs.find(({ mode }) => !STREET_MODES.has(mode)) ?? res.legs[0];
			return { leg: this.parseLegBlock(leg) };
		},

		locations: (
			res: GeocodeResponse,
		): UnpackedVahrplanResult<Awaited<ReturnType<MotisDataService<ProductT>["locations"]>>> =>
			res.map(this.parseMatch),

		location: (
			res: StoptimesResponse,
		): UnpackedVahrplanResult<Awaited<ReturnType<MotisDataService<ProductT>["location"]>>> =>
			this.parseStationStopLocation(res.place),
	};

	/***********/
	/* Helpers */
	/***********/

	private static readonly isCancelled = (place: Place): boolean =>
		place.cancelled === true ||
		(place.pickupType === "NOT_ALLOWED" && place.dropoffType === "NOT_ALLOWED");

	/**
	 * build a human-readable address from the areas of a geocoding match
	 */
	private static readonly parseAreas = (match: Match): string | undefined => {
		if (match.areas.length === 0) {
			return undefined;
		}
		const names: string[] = [];
		for (let i = match.areas.length - 1; i >= 0; i--) {
			const area = match.areas[i];
			if (
				(area.matched ||
					area.unique ||
					area.default ||
					area.adminLevel === 2 ||
					area.adminLevel === 4) &&
				area.name !== match.name
			) {
				names.push(area.name);
			}
		}
		const streetAddress =
			match.type === "ADDRESS" || match.street === undefined
				? undefined
				: [match.street, match.houseNumber].filter((s) => s !== undefined).join(" ");
		return [streetAddress, ...names].filter((s) => s !== undefined).join(", ") || undefined;
	};

	/**
	 * decode a polyline in the google polyline format
	 * @see https://developers.google.com/maps/documentation/utilities/polylinealgorithm
	 */
	private static readonly decodePolyline = (
		encoded: string,
		precision: number,
	): [number, number][] => {
		const factor = 10 ** precision;
		const points: [number, number][] = [];
		let index = 0;
		let lat = 0;
		let lng = 0;
		const decodeValue = (): number => {
			let result = 0;
			let shift = 0;
			let byte: number;
			do {
				byte = encoded.charCodeAt(index++) - 63;
				result += (byte & 0x1f) * 2 ** shift;
				shift += 5;
			} while (byte >= 0x20);
			return result % 2 === 1 ? -(result + 1) / 2 : result / 2;
		};
		while (index < encoded.length) {
			lat += decodeValue();
			lng += decodeValue();
			points.push([lat / factor, lng / factor]);
		}
		return points;
	};

	/**
	 * approximate distance between two positions in meters
	 */
	private static readonly distance = (
		a: ParsedLocation["position"],
		b: ParsedLocation["position"],
	): number => {
		const toRad = (deg: number): number => (deg * Math.PI) / 180;
		const dLat = toRad(b.lat - a.lat);
		const dLng = toRad(b.lng - a.lng);
		const h =
			Math.sin(dLat / 2) ** 2 +
			Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
		return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
	};
}
