import type {
	JourneyBlock,
	DefiningBlock,
	LocationBlock,
	ParsedLocation,
	TransitData,
	KeyedItem,
	TransitType,
	ParsedTime,
} from "#lib/types.ts";
import { MINUTE_IN_MS } from "#lib/constants.ts";
import type { Locale } from "#lib/paraglide/runtime.js";

export function isDefined<T>(arg: T | undefined): arg is T {
	return arg !== undefined;
}

export function valueIsDefined<T, K extends number | string>(
	keyedItem: KeyedItem<T | undefined, K>,
): keyedItem is KeyedItem<T, K> {
	return keyedItem.value !== undefined;
}

export function isTimeDefined(block: JourneyBlock): block is DefiningBlock {
	return block.type === "leg" || block.type === "location";
}

export function getFirstAndLastTime(blocks: JourneyBlock[]): Record<TransitType, ParsedTime> {
	const departureBlock = blocks.find<DefiningBlock>(isTimeDefined);
	const arrivalBlock = blocks.findLast<DefiningBlock>(isTimeDefined);
	return {
		departure: getTimeFromBlock(departureBlock, "departure"),
		arrival: getTimeFromBlock(arrivalBlock, "arrival"),
	};
}

function getTimeFromBlock(block: DefiningBlock | undefined, type: TransitType): ParsedTime {
	if (block?.type === "leg") {
		return block[`${type}Data`].time;
	} else {
		return { [type]: block?.time[type] };
	}
}

/**
 * returns the start location of a block or `undefined` if it cannot be determined
 * @param block
 */
export function getBlockStart(block: JourneyBlock | undefined): ParsedLocation | undefined {
	switch (block?.type) {
		case "location":
			return block.location;
		case "transfer":
			return block.transitData.location;
		case "onward-journey":
		case "walk":
			return block.originLocation;
		case "leg":
			return block.departureData.location;
	}
}

/**
 * returns the end location of a block or `undefined` if it cannot be determined
 * @param block
 */
export function getBlockEnd(block: JourneyBlock | undefined): ParsedLocation | undefined {
	switch (block?.type) {
		case "location":
			return block.location;
		case "transfer":
			return block.transitData.location;
		case "onward-journey":
		case "walk":
			return block.destinationLocation;
		case "leg":
			return block.arrivalData.location;
	}
}

export function mergeTransitData(
	transitData1: TransitData,
	transitData2: TransitData,
	singlePlatform?: boolean,
): TransitData {
	return {
		location: transitData1.location,
		time: {
			arrival: transitData1.time.arrival,
			departure: transitData2.time.departure,
		},
		attribute: transitData1.attribute,
		attribute2: transitData2.attribute,
		platformData: transitData1.platformData,
		platformData2: singlePlatform ? undefined : transitData2.platformData,
	};
}

export function getRawLocationBlock(location: ParsedLocation): LocationBlock {
	return {
		type: "location",
		location,
		time: {},
		hidden: false,
	};
}

const UTC_OFFSET_REGEX = /([+-])(\d{2}):?(\d{2})$/;

/**
 * Prepares a time for formatting in the local time of the place it belongs to.
 *
 * Times from journey data carry the utc offset of their stop (e.g. `2026-12-23T18:00:00+01:00`).
 * For those, the result formats to that local time, no matter which time zone the code runs in.
 * This keeps server and browser rendering identical. Times without an explicit offset (`Z` or
 * timestamps, e.g. user input) are formatted in the time zone of the runtime.
 * @param time
 * @returns the date to format and the `timeZone` option to format it with
 */
function toLocalTime(time: string | number): { date: Date; timeZone?: "UTC" } {
	const date = new Date(time);
	const offsetMatch = typeof time === "string" ? UTC_OFFSET_REGEX.exec(time) : null;
	if (offsetMatch === null) {
		return { date };
	}
	const [, sign, hours, minutes] = offsetMatch;
	const offsetMinutes = (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
	return { date: new Date(date.getTime() + offsetMinutes * MINUTE_IN_MS), timeZone: "UTC" };
}

export function timeToString(time: string | number | undefined): string {
	if (time === undefined || time === null) {
		return "−−:−−";
	}
	const { date, timeZone } = toLocalTime(time);
	return date.toLocaleTimeString("de-DE", {
		hour: "2-digit",
		minute: "2-digit",
		timeZone,
	});
}

export function dateToString(date: string | undefined, lang: Locale): string {
	if (date === undefined) {
		return "";
	}
	const { date: localDate, timeZone } = toLocalTime(date);
	return localDate.toLocaleDateString(lang, {
		weekday: "short",
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone,
	});
}

export function dateToShortString(date: string | number | undefined): string {
	if (date === undefined) {
		return "";
	}
	const { date: localDate, timeZone } = toLocalTime(date);
	return localDate.toLocaleDateString("de-DE", {
		day: "2-digit",
		month: "2-digit",
		timeZone,
	});
}

/**
 * @returns whether the passed times are on the same day, each in the local time of the place it belongs to
 */
export function isSameLocalDay(a: string | number, b: string | number): boolean {
	const toDayString = (time: string | number): string => {
		const { date, timeZone } = toLocalTime(time);
		return date.toLocaleDateString("en-CA", { timeZone }); // yyyy-mm-dd
	};
	return toDayString(a) === toDayString(b);
}

export function dateToInputDate(date: string): string {
	const dateObject = new Date(date);
	const timezoneOffset = dateObject.getTimezoneOffset() * MINUTE_IN_MS;
	const timeIsoString = new Date(dateObject.getTime() - timezoneOffset).toISOString();
	return timeIsoString.substring(0, timeIsoString.indexOf("T") + 6);
}

/**
 * subtract a date from another
 * @param sooner the first date
 * @param later the second date
 * @returns the difference in minutes
 */
export function dateDifference(
	sooner: string | number | Date | undefined,
	later: string | number | Date | undefined,
): number | undefined {
	if (sooner === undefined || later === undefined) {
		return undefined;
	}
	const dateA = new Date(sooner).getTime();
	const dateB = new Date(later).getTime();
	const differenceMilliseconds = dateB - dateA;
	return differenceMilliseconds / MINUTE_IN_MS;
}

export function capFirstLetter(str: string): string {
	return str.charAt(0).toUpperCase() + str.slice(1);
}
