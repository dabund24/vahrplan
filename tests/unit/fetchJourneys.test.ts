import { expect, test, vi } from "vitest";
import { journeyDataService } from "#lib/server/profiles/profileRegistry.ts";
import { defaultJourneysFilters } from "#lib/state/settingStore.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { fetchJourneys } from "../../src/routes/[profile=profileId]/api/diagram/fetchJourneys.server.ts";

vi.mock("$app/server", () => ({
	read: (): object => ({ text: () => "" }),
}));

test("distinguish an upstream 404 from a search with no connections", async () => {
	const dataService = journeyDataService("transitous", "de");
	const ctx = { dataService, lang: "de" } as const;
	const options = {
		timeStart: { type: "absolute", time: "2026-03-01T12:00:00Z", scrollDirection: "later" },
		filters: defaultJourneysFilters,
	} as const;
	vi.spyOn(dataService, "journeys")
		.mockResolvedValueOnce(new VahrplanError("HAFAS_NOT_FOUND", "de"))
		.mockResolvedValueOnce(new VahrplanSuccess({ journeys: [], earlierRef: "", laterRef: "" }));

	expect(await fetchJourneys(["old", "end"], options, ctx)).toMatchObject({
		type: "HAFAS_NOT_FOUND",
	});
	expect(await fetchJourneys(["new", "end"], options, ctx)).toMatchObject({ type: "NOT_FOUND" });
});
