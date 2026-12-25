import { expect, test, vi } from "vitest";
import { journeyDataService } from "#lib/server/profiles/profileRegistry.ts";
import type { TripData, TripResponse } from "@motis-project/motis-client";
import { transitousTripFormattedReq } from "./transitousTrip-formattedReq";
import { transitousTripRawRes } from "./transitousTrip-rawRes";
import { transitousTripParsedRes } from "./transitousTrip-parsedRes";

vi.mock("$app/server", () => ({
	read: (): object => ({ text: () => "" }),
}));
vi.mock("@motis-project/motis-client", () => ({
	trip: (options: TripData): Promise<{ data: TripResponse; response: Response }> => {
		expect(options.query, "request was formatted incorrectly").toEqual(
			transitousTripFormattedReq,
		);
		return Promise.resolve({ data: transitousTripRawRes, response: new Response() });
	},
}));

test("motis data service trip", async () => {
	vi.setSystemTime(new Date(42));
	const dataService = journeyDataService("transitous", "de");
	const res = await dataService.trip("20260608_14:46_de-DELFI_3211624697", { lang: "de" });

	expect(!res.isError && res.content, "response was parsed incorrectly").toEqual(
		transitousTripParsedRes,
	);
});
