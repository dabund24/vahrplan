import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { JourneyBlock, LegBlock, ParsedLocation, SubJourney } from "#lib/types.ts";
import { journeyToIcs } from "../../../src/routes/[profile=profileId]/journey/icsExporter.ts";

vi.mock("$app/env", () => ({ browser: false, version: "test" }));
vi.mock("$app/state", async () => {
	const { exampleProfileConfig } = await import("../../testUtils.ts");
	return { page: { data: { profileConfig: exampleProfileConfig, lang: "de" } } };
});

type JourneyData = Parameters<typeof journeyToIcs>[0];

function station(id: string, name: string): ParsedLocation {
	return { id, name, type: "station", position: { lat: 52.5, lng: 13.4 } };
}

function leg(
	tripId: string,
	name: string,
	[from, departure]: [ParsedLocation, string],
	[to, arrival]: [ParsedLocation, string],
): LegBlock {
	return {
		type: "leg",
		tripId,
		blockKey: tripId,
		name,
		direction: to.name,
		product: "regional",
		duration: (new Date(arrival).getTime() - new Date(departure).getTime()) / 60_000,
		info: { statuses: [], hints: [] },
		stopovers: [],
		polyline: [],
		departureData: {
			location: from,
			scheduledTime: { departure },
			time: { departure: { time: departure } },
			platformData: { platform: "1", platformChanged: false },
		},
		arrivalData: {
			location: to,
			scheduledTime: { arrival },
			time: { arrival: { time: arrival } },
			platformData: { platform: "2", platformChanged: false },
		},
	};
}

const berlin = station("1", "Berlin Hbf");
const leipzig = station("2", "Leipzig Hbf");
const munich = station("3", "München Hbf");

const firstLeg = leg(
	"trip-a",
	"RE 1",
	[berlin, "2026-12-15T08:00:00.000Z"],
	[leipzig, "2026-12-15T09:30:00.000Z"],
);
const secondLeg = leg(
	"trip-b",
	"RE 2",
	[leipzig, "2026-12-15T09:45:00.000Z"],
	[munich, "2026-12-15T13:15:00.000Z"],
);
const transfer: JourneyBlock = {
	type: "transfer",
	transferTime: 15,
	transitData: { location: leipzig, scheduledTime: {}, time: {}, platformData: null },
	arrivalProduct: "regional",
	departureProduct: "regional",
	isStopover: false,
};

const subJourney: SubJourney = {
	refreshToken: "token",
	blocks: [firstLeg, transfer, secondLeg],
	scheduledDepartureTime: firstLeg.departureData.scheduledTime.departure,
	departureTime: firstLeg.departureData.time.departure,
	scheduledArrivalTime: firstLeg.arrivalData.scheduledTime.arrival,
	arrivalTime: secondLeg.arrivalData.time.arrival,
};

const journeyData: JourneyData = {
	selectedSubJourneys: [subJourney],
	blocks: [{ key: "token", value: subJourney.blocks }],
	locations: [
		{ key: 0, value: berlin },
		{ key: 1, value: munich },
	],
	statuses: new Set(),
	departureTime: "2026-12-15T08:00:00.000Z",
	scheduledDepartureTime: "2026-12-15T08:00:00.000Z",
	arrivalTime: "2026-12-15T13:15:00.000Z",
	scheduledArrivalTime: "2026-12-15T13:14:00.000Z",
	url: "https://example.com/journey",
};

/**
 * reads the calendar file and returns its raw content lines (folded lines are kept as they are)
 */
async function readLines(file: File): Promise<string[]> {
	const text = await file.text();
	expect(text.endsWith("\r\n")).toBe(true);
	return text.slice(0, -"\r\n".length).split("\r\n");
}

describe("journeyToIcs", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	test("journey option exports the whole journey as one event", async () => {
		const file = journeyToIcs(journeyData, "journey");

		expect(file.type).toBe("text/calendar;charset=utf-8");
		expect(await readLines(file)).toEqual([
			"BEGIN:VCALENDAR",
			"VERSION:2.0",
			"PRODID:-//Vahrplan//Vahrplan test//EN",
			"CALSCALE:GREGORIAN",
			"METHOD:PUBLISH",
			"BEGIN:VEVENT",
			"UID:token@vahrplan",
			"DTSTAMP:20261201T120000Z",
			"DTSTART:20261215T080000Z",
			"DTEND:20261215T131400Z",
			"SUMMARY:Berlin Hbf → München Hbf",
			"LOCATION:Berlin Hbf\\, Platform 1",
			"GEO:52.500000;13.400000",
			"DESCRIPTION:Berlin Hbf → München Hbf\\n15.12.2026\\n\\nRE 1\\nTo Leipzig Hbf",
			" \\nFrom 08:00 Berlin Hbf\\, Platform 1\\nTo 09:30 Leipzig Hbf\\, Platform 2\\n\\",
			" nRE 2\\nTo München Hbf\\nFrom 09:45 Leipzig Hbf\\, Platform 1\\nTo 13:15 Mün",
			" chen Hbf\\, Platform 2\\n\\nView journey details:\\nhttps://example.com/journe",
			" y",
			"URL:https://example.com/journey",
			"STATUS:CONFIRMED",
			"TRANSP:OPAQUE",
			"END:VEVENT",
			"END:VCALENDAR",
		]);
	});

	test("legs option exports one event per leg", async () => {
		expect(await readLines(journeyToIcs(journeyData, "legs"))).toEqual([
			"BEGIN:VCALENDAR",
			"VERSION:2.0",
			"PRODID:-//Vahrplan//Vahrplan test//EN",
			"CALSCALE:GREGORIAN",
			"METHOD:PUBLISH",
			"BEGIN:VEVENT",
			"UID:trip-a-20261215T080000Z@vahrplan",
			"DTSTAMP:20261201T120000Z",
			"DTSTART:20261215T080000Z",
			"DTEND:20261215T093000Z",
			"SUMMARY:RE 1: Berlin Hbf → Leipzig Hbf",
			"LOCATION:Berlin Hbf\\, Platform 1",
			"GEO:52.500000;13.400000",
			"DESCRIPTION:RE 1\\nTo Leipzig Hbf\\nFrom 08:00 Berlin Hbf\\, Platform 1\\nTo 09",
			" :30 Leipzig Hbf\\, Platform 2",
			"URL:https://example.com/journey",
			"STATUS:CONFIRMED",
			"TRANSP:OPAQUE",
			"END:VEVENT",
			"BEGIN:VEVENT",
			"UID:trip-b-20261215T094500Z@vahrplan",
			"DTSTAMP:20261201T120000Z",
			"DTSTART:20261215T094500Z",
			"DTEND:20261215T131500Z",
			"SUMMARY:RE 2: Leipzig Hbf → München Hbf",
			"LOCATION:Leipzig Hbf\\, Platform 1",
			"GEO:52.500000;13.400000",
			"DESCRIPTION:RE 2\\nTo München Hbf\\nFrom 09:45 Leipzig Hbf\\, Platform 1\\nTo ",
			" 13:15 München Hbf\\, Platform 2",
			"URL:https://example.com/journey",
			"STATUS:CONFIRMED",
			"TRANSP:OPAQUE",
			"END:VEVENT",
			"END:VCALENDAR",
		]);
	});
});
