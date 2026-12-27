import { expect, test, vi } from "vitest";
import { journeyDataService } from "#lib/server/profiles/profileRegistry.ts";
import type { PlanData, PlanResponse } from "@motis-project/motis-client";
import { transitousJourneysFormattedReq } from "./transitousJourneys-formattedReq";
import { transitousJourneysRawRes } from "./transitousJourneys-rawRes";
import { transitousJourneysParsedRes } from "./transitousJourneys-parsedRes";

vi.mock("$app/server", () => ({
	read: (): object => ({ text: () => "" }),
}));
vi.mock("@motis-project/motis-client", () => ({
	plan: (options: PlanData): Promise<{ data: PlanResponse; response: Response }> => {
		expect(options.query, "request was formatted incorrectly").toEqual(
			transitousJourneysFormattedReq,
		);
		return Promise.resolve({ data: transitousJourneysRawRes, response: new Response() });
	},
}));

test("motis data service journeys", async () => {
	vi.setSystemTime(new Date(42));
	const dataService = journeyDataService("transitous", "de");
	const res = await dataService.journeys(
		{
			from: JSON.stringify({
				type: "location",
				latitude: 48.3958,
				longitude: 11.7262,
				address: "Weihenstephaner Berg, Freising",
			}),
			to: JSON.stringify({
				type: "location",
				latitude: 48.1372,
				longitude: 11.5755,
				address: "Marienplatz, München",
			}),
		},
		{
			timeData: {
				time: "2026-12-28T08:00:00+01:00",
				type: "absolute",
				scrollDirection: "later",
			},
			filters: {
				products: {
					longDistanceExpress: true,
					longDistance: true,
					regionalExpress: true,
					regional: true,
					suburban: true,
					subway: true,
					tram: true,
					coach: false,
					bus: true,
					taxi: true,
					ferry: true,
				},
				options: {
					bike: false,
					accessible: false,
					noReservation: true,
					maxTransfers: -1,
					minTransferTime: 5,
				},
			},
		},
		{ lang: "de" },
	);

	expect(!res.isError && res.content, "response was parsed incorrectly").toEqual(
		transitousJourneysParsedRes,
	);
});
