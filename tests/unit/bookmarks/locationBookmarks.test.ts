/**
 * @vitest-environment jsdom
 */

import { expect, test, vi } from "vitest";
import {
	type BookmarkData,
	type Bookmarks,
	toggleBookmark,
	getBookmarks,
	getIsBookmarked,
	initBookmarks,
} from "#lib/bookmarks.svelte.ts";
import { withStationId } from "#lib/motisStation.ts";
import { exampleProfileConfig, exampleProfileConfig2 } from "../../testUtils";

const bookmarkData: BookmarkData<"location"> = {
	id: "sun",
	type: "poi",
	name: "Sonne",
	position: { lat: -1, lng: -1 },
};

const bookmark: Bookmarks["location"][number] = { ...bookmarkData, profile: "transitous" };

test("format location bookmark", () => {
	const spy = vi.spyOn(Storage.prototype, "setItem");
	toggleBookmark("location", bookmarkData, { profileConfig: exampleProfileConfig });
	expect(spy).toHaveBeenCalledExactlyOnceWith("locationBookmarks", JSON.stringify([bookmark]));
});

test("old and new station suggestions share one bookmark without rewriting storage on load", () => {
	const ctx = { profileConfig: exampleProfileConfig };
	const station = {
		id: "demo_1",
		type: "station",
		name: "Hauptbahnhof",
		position: { lat: 50, lng: 8 },
	} as const;
	const saved = JSON.stringify([{ ...station, profile: "transitous" }]);
	localStorage.setItem("locationBookmarks", saved);
	initBookmarks("location");
	const suggestion = withStationId(getBookmarks("location")[0]);
	expect(suggestion.id).not.toBe(station.id);
	expect(withStationId(suggestion)).toEqual(suggestion);
	expect(getIsBookmarked("location", suggestion, ctx)).toBe(true);
	expect(localStorage.getItem("locationBookmarks")).toBe(saved);

	toggleBookmark("location", suggestion, ctx);
	expect(getBookmarks("location")).toEqual([]);
	toggleBookmark("location", withStationId(station), ctx);
	expect(getIsBookmarked("location", station, ctx)).toBe(true);
	expect(localStorage.getItem("locationBookmarks")).toBe(saved);
});

test("toggling a Transitous station leaves the same id in another profile alone", () => {
	const ctx = { profileConfig: exampleProfileConfig };
	const station = {
		id: "123",
		type: "station",
		name: "West",
		position: { lat: 50, lng: 8 },
	} as const;
	const other = { ...station, profile: exampleProfileConfig2.id };
	localStorage.setItem("locationBookmarks", JSON.stringify([other]));
	initBookmarks("location");

	const suggestion = withStationId(station);
	expect(getIsBookmarked("location", suggestion, ctx)).toBe(false);
	toggleBookmark("location", suggestion, ctx);
	expect(getIsBookmarked("location", suggestion, ctx)).toBe(true);
	toggleBookmark("location", suggestion, ctx);
	expect(getBookmarks("location")).toEqual([other]);
});
