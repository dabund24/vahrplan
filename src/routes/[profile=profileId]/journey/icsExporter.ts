import { m } from "#lib/paraglide/messages.js";
import type { LegBlock, ParsedLocation, SubJourney, TransitData } from "#lib/types.ts";
import { journeyToPlainText, legToPlainText } from "./plainTextExporter.ts";
import type { DisplayedJourney } from "#lib/state/displayedJourney.svelte.ts";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { page } from "$app/state";
import { version } from "$app/env";

type CalendarEvent = {
	id: string;
	now: string;
	start: string;
	end: string;
	summary: string;
	location: ParsedLocation;
	platform?: string;
	description: string;
	isCancelled: boolean;
	url: string;
};

type JourneyData = Omit<DisplayedJourney, "selectedSubJourneys"> & {
	selectedSubJourneys: SubJourney[];
	url: string;
};

const CRLF = "\r\n";
const MAX_LINE_OCTETS = 75;
const PRODUCT_ID = `-//Vahrplan//Vahrplan ${version}//EN`;
const UID_DOMAIN = "vahrplan";

export function journeyToIcs(journeyData: JourneyData, exportOption: "journey" | "legs"): File {
	const now = formatIcsDate(new Date());
	const legs = journeyData.selectedSubJourneys
		.flatMap((subJourney) => subJourney.blocks)
		.filter((block) => block.type === "leg");
	const events =
		exportOption === "legs"
			? legs.flatMap((leg) => legToEvent(leg, now) ?? [])
			: [...(journeyToEvent(journeyData, now) ?? [])];

	const lines = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		`PRODID:${PRODUCT_ID}`,
		"CALSCALE:GREGORIAN",
		"METHOD:PUBLISH",
		...events.flatMap(buildCalendarEvent),
		"END:VCALENDAR",
	];

	return new File([lines.map(foldLine).join(CRLF) + CRLF], "journey.ics", {
		type: "text/calendar;charset=utf-8",
	});
}

function journeyToEvent(journeyData: JourneyData, now: string): [CalendarEvent] | undefined {
	if (journeyData.departure === undefined || journeyData.arrival === undefined) {
		return undefined;
	}

	const firstBlock = journeyData.selectedSubJourneys.flatMap(({ blocks }) => blocks)[0];
	return [
		{
			location: journeyData.locations[0].value,
			platform:
				firstBlock.type === "leg" ? formatPlatform(firstBlock.departureData) : undefined,
			summary: `${journeyData.locations[0].value.name} → ${journeyData.locations.at(-1)?.value.name}`,
			start: journeyData.departure,
			end: journeyData.arrival,
			now,
			id: journeyData.selectedSubJourneys.map(({ refreshToken }) => refreshToken).join(),
			description: journeyToPlainText(journeyData, journeyData.url),
			isCancelled: journeyData.statuses.has("cancelled"),
			url: journeyData.url,
		},
	];
}

function legToEvent(leg: LegBlock, now: string): CalendarEvent | undefined {
	const departureTime = leg.departureData.time.departure?.time;
	const arrivalTime = leg.arrivalData.time.arrival?.time;
	if (departureTime === undefined || arrivalTime === undefined) {
		return undefined;
	}

	const departureName = leg.departureData.location.name;
	const arrivalName = leg.arrivalData.location.name;
	const lineName = leg.name ?? leg.productName;
	const route = `${departureName} → ${arrivalName}`;
	const summary = lineName === undefined ? route : `${lineName}: ${route}`;

	const departurePlatform = formatPlatform(leg.departureData);

	const description = legToPlainText(leg);

	const isCancelled = leg.attribute === "cancelled";

	return {
		id: `${leg.tripId}-${formatIcsDate(departureTime)}`,
		now,
		start: departureTime,
		end: arrivalTime,
		summary,
		location: leg.departureData.location,
		description,
		isCancelled,
		platform: departurePlatform,
		url: apiClient("GET", "trip/[tripId]").formatNonApiUrl(
			{
				tripId: leg.tripId,
				highlightData: {
					fromStop: leg.departureData.location.id,
					toStop: leg.arrivalData.location.id,
				},
			},
			{ profileConfig: page.data.profileConfig },
		).href,
	};
}

function formatPlatform(transitData: TransitData): string | undefined {
	const platform = transitData.platformData?.platform;
	return platform === undefined || platform === ""
		? undefined
		: `${m.journey_share_platform()} ${platform}`;
}

/**
 * formats a date as UTC date-time, e.g. `20261215T134500Z`
 */
function formatIcsDate(date: Date | string): string {
	return new Date(date)
		.toISOString()
		.replace(/[-:]/g, "")
		.replace(/\.\d{3}/, "");
}

function escapeText(text: string): string {
	return text
		.replace(/\\/g, "\\\\")
		.replace(/;/g, "\\;")
		.replace(/,/g, "\\,")
		.replace(/\r?\n/g, "\\n");
}

function buildCalendarEvent(calendarEvent: CalendarEvent): string[] {
	const { name, position } = calendarEvent.location;
	const location =
		calendarEvent.platform === undefined ? name : `${name}, ${calendarEvent.platform}`;
	return [
		"BEGIN:VEVENT",
		`UID:${escapeText(`${calendarEvent.id}`)}@${UID_DOMAIN}`,
		`DTSTAMP:${calendarEvent.now}`,
		`DTSTART:${formatIcsDate(calendarEvent.start)}`,
		`DTEND:${formatIcsDate(calendarEvent.end)}`,
		`SUMMARY:${escapeText(calendarEvent.summary)}`,
		`LOCATION:${escapeText(location)}`,
		`GEO:${position.lat.toFixed(6)};${position.lng.toFixed(6)}`,
		`DESCRIPTION:${escapeText(calendarEvent.description)}`,
		`URL:${escapeText(calendarEvent.url)}`,
		`STATUS:${calendarEvent.isCancelled ? "CANCELLED" : "CONFIRMED"}`,
		"TRANSP:OPAQUE",
		"END:VEVENT",
	];
}

/**
 * folds a content line so that no line exceeds 75 octets (RFC 5545 section 3.1).
 * Multi-byte characters are never split.
 */
function foldLine(line: string): string {
	const encoder = new TextEncoder();
	const parts: string[] = [];
	let current = "";
	let currentOctets = 0;
	for (const char of line) {
		const charOctets = encoder.encode(char).length;
		// continuation lines start with a space, which counts towards the limit
		const limit = parts.length === 0 ? MAX_LINE_OCTETS : MAX_LINE_OCTETS - 1;
		if (currentOctets + charOctets > limit) {
			parts.push(current);
			current = "";
			currentOctets = 0;
		}
		current += char;
		currentOctets += charOctets;
	}
	parts.push(current);
	return parts.join(`${CRLF} `);
}
