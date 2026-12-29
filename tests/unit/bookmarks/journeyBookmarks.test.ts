/**
 * @vitest-environment jsdom
 * @vitest-environment-options {"url": "http://localhost/"}
 */

import { expect, test, vi } from "vitest";
import { type BookmarkData, type Bookmarks, toggleBookmark } from "#lib/bookmarks.svelte.ts";
import type { SubJourney } from "#lib/types.ts";
import { exampleProfileConfig } from "../../testUtils";

const bookmarkData: BookmarkData<"journey"> = {
	blocks: [],
	locations: [
		{
			key: 0,
			value: {
				name: "start",
				type: "address",
				id: "startId",
				position: { lat: 1, lng: 0 },
			},
		},
		{
			key: 1,
			value: {
				name: "dest",
				type: "address",
				id: "destId",
				position: { lat: 0, lng: 1 },
			},
		},
	],
	selectedSubJourneys: [{ refreshToken: "a" } as SubJourney],
	departureTime: new Date(1).toISOString(),
	arrivalTime: new Date(2).toISOString(),
	scheduledDepartureTime: new Date(3).toISOString(),
	scheduledArrivalTime: new Date(4).toISOString(),
	statuses: new Set(),
};

const bookmark: Bookmarks["journey"][number] = {
	id: "http://localhost/transitous/journey?tokens%5B%5D=a",
	profile: "transitous",
	start: { type: "address", name: "start" },
	destination: { type: "address", name: "dest" },
	departure: new Date(3).toISOString(),
	arrival: new Date(4).toISOString(),
};

test("format journey bookmark", () => {
	const spy = vi.spyOn(Storage.prototype, "setItem");
	toggleBookmark("journey", bookmarkData, { profileConfig: exampleProfileConfig });
	expect(spy).toHaveBeenCalledExactlyOnceWith("journeyBookmarks", JSON.stringify([bookmark]));
});
