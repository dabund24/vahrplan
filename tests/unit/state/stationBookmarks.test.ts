/**
 * @vitest-environment jsdom
 */

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getBookmarks, initBookmarks } from "#lib/bookmarks.svelte.ts";
import {
	getDisplayedFormData,
	searchDiagram,
	type DisplayedFormData,
} from "#lib/state/diagramSession.svelte.ts";
import { getEmptyDiagramData } from "#lib/state/diagramSessionUtils.ts";
import { defaultJourneysFilters } from "#lib/state/settingStore.ts";
import type { ParsedLocation } from "#lib/types.ts";
import { toast } from "#lib/state/toastStore.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { exampleProfileConfig, exampleProfileConfig2 } from "../../testUtils";

vi.hoisted(() => {
	document.head.innerHTML = '<meta id="theme-color">';
});
vi.mock("$app/env", () => ({ browser: true }));
vi.mock("$app/navigation", () => ({ goto: vi.fn() }));
vi.mock("#lib/state/toastStore.ts", () => ({ toast: vi.fn() }));
vi.mock("$app/state", () => ({
	page: { data: { profileConfig: exampleProfileConfig, lang: "de" } },
}));

const station = {
	type: "station",
	name: "West",
	id: "old",
	position: { lat: 48.1, lng: 11.5 },
} as const;
const replacement = { ...station, id: "new" };
const elsewhere = { ...station, id: "far", position: { lat: 52, lng: 13 } };
const saved = { ...station, profile: "transitous" };
const other = { ...station, profile: "oebb" };
const form: DisplayedFormData = {
	locations: [
		{ key: 1, value: station },
		{ key: 2, value: { ...station, id: "end", name: "East" } },
	],
	filters: defaultJourneysFilters,
	timeData: { type: "absolute", scrollDirection: "later", time: "2026-03-01T12:00:00Z" },
	geolocationDate: new Date(),
	profileConfig: exampleProfileConfig,
};

const request = vi.fn<(req: Request) => Promise<Response>>();
const missing = (): Response =>
	Response.json(new VahrplanError("HAFAS_NOT_FOUND", "de"), { status: 404 });
const success = (): Response =>
	Response.json(new VahrplanSuccess({ ...getEmptyDiagramData(1), selection: [-1] }));

beforeEach(() => {
	vi.stubGlobal("plausible", undefined);
	vi.stubGlobal("fetch", request);
	localStorage.setItem("locationBookmarks", JSON.stringify([saved, other]));
	initBookmarks("location");
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function mockExpiredStation(
	candidates: readonly ParsedLocation[] = [elsewhere, replacement],
): void {
	request
		.mockResolvedValueOnce(missing())
		.mockResolvedValueOnce(missing())
		.mockResolvedValueOnce(Response.json(new VahrplanSuccess(candidates)));
}

test("retry the diagram once with a new station ID and save it only in the affected profile", async () => {
	mockExpiredStation();
	request.mockResolvedValueOnce(success());

	await searchDiagram(form);

	const requests = request.mock.calls.map(([req]) => req);
	expect(requests).toHaveLength(4);
	expect(toast).not.toHaveBeenCalled();
	expect(requests.slice(1, 3).map((req) => req.cache)).toEqual(["reload", "reload"]);
	expect(new URL(requests[3].url).searchParams.getAll("stops[]")).toEqual(["new", "end"]);
	expect(getDisplayedFormData()?.locations[0]).toEqual({ key: 1, value: replacement });
	expect(getBookmarks("location")).toEqual([{ ...saved, id: "new" }, other]);
	expect(localStorage.getItem("locationBookmarks")).toBe(
		JSON.stringify(getBookmarks("location")),
	);
});

test.each([
	["different city", [elsewhere]],
	["different name", [{ ...replacement, name: "North" }]],
	["two possible stops", [replacement, { ...replacement, id: "third" }]],
	["not a station", [{ ...replacement, type: "poi" }]],
	["the expired ID", [station]],
] as const)("leave the original bookmark alone for %s", async (_, candidates) => {
	mockExpiredStation(candidates);
	await searchDiagram(form);
	expect(request).toHaveBeenCalledTimes(3);
	expect(toast).toHaveBeenCalledExactlyOnceWith(expect.stringContaining(station.name), "red");
	expect(getBookmarks("location")).toEqual([saved, other]);
});

test.each(["NOT_FOUND", "HAFAS_SERVER_ERROR", "HAFAS_QUOTA_EXCEEDED"] as const)(
	"do not look up bookmarks for %s",
	async (type) => {
		request.mockResolvedValueOnce(Response.json(new VahrplanError(type, "de")));
		await searchDiagram(form);
		expect(request).toHaveBeenCalledOnce();
		expect(toast).toHaveBeenCalledOnce();
		expect(getBookmarks("location")).toEqual([saved, other]);
	},
);

test("do not check stop IDs for other profiles", async () => {
	request.mockResolvedValueOnce(missing());
	await searchDiagram({ ...form, profileConfig: exampleProfileConfig2 });
	expect(request).toHaveBeenCalledOnce();
	expect(getBookmarks("location")).toEqual([saved, other]);
});

test("a valid stop ID needs no replacement even when the route returned a 404", async () => {
	request
		.mockResolvedValueOnce(missing())
		.mockResolvedValueOnce(Response.json(new VahrplanSuccess(station)));
	await searchDiagram(form);
	expect(request).toHaveBeenCalledTimes(2);
	expect(getBookmarks("location")).toEqual([saved, other]);
});

test("a failed retry neither loops nor changes the bookmark", async () => {
	mockExpiredStation();
	request.mockResolvedValueOnce(missing());
	await searchDiagram(form);
	expect(request).toHaveBeenCalledTimes(4);
	expect(toast).toHaveBeenCalledOnce();
	expect(getBookmarks("location")).toEqual([saved, other]);
});

test("do not restore a bookmark removed in another tab during the retry", async () => {
	mockExpiredStation();
	request.mockImplementationOnce(() => {
		localStorage.setItem("locationBookmarks", JSON.stringify([other]));
		return Promise.resolve(success());
	});
	await searchDiagram(form);
	expect(getBookmarks("location")).toEqual([other]);
});

test("a superseded search cannot update the diagram or bookmarks", async () => {
	const retry = Promise.withResolvers<Response>();
	mockExpiredStation();
	request.mockReturnValueOnce(retry.promise).mockResolvedValueOnce(success());
	const first = searchDiagram(form);
	await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(4));
	const latest = { ...form, locations: form.locations.toReversed() };
	await searchDiagram(latest);
	retry.resolve(success());
	await first;
	expect(getDisplayedFormData()).toEqual(latest);
	expect(getBookmarks("location")).toEqual([saved, other]);
});
