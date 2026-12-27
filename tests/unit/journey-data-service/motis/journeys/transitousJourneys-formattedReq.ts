import type { PlanData } from "@motis-project/motis-client";

export const transitousJourneysFormattedReq: PlanData["query"] = {
	fromPlace: "48.3958,11.7262",
	toPlace: "48.1372,11.5755",
	transitModes: [
		"HIGHSPEED_RAIL",
		"LONG_DISTANCE",
		"NIGHT_RAIL",
		"REGIONAL_FAST_RAIL",
		"REGIONAL_RAIL",
		"OTHER",
		"SUBURBAN",
		"SUBWAY",
		"TRAM",
		"BUS",
		"FERRY",
		"ODM",
	],
	requireBikeTransport: false,
	pedestrianProfile: "FOOT",
	noCompulsoryReservation: true,
	maxTransfers: undefined,
	minTransferTime: 5,
	numItineraries: 10,
	language: ["de"],
	time: "2026-12-28T07:00:00.000Z",
	arriveBy: false,
};
