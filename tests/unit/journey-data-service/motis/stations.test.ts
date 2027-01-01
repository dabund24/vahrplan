import type { PlanData, ReverseGeocodeData } from "@motis-project/motis-client";
import { beforeEach, expect, test, vi } from "vitest";
import { TransitousProfile } from "#lib/server/profiles/profile-implementations/transitous/transitousProfile.ts";
import { withStationId } from "#lib/motisStation.ts";
import { defaultJourneysFilters } from "#lib/state/settingStore.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { RateLimiter } from "#lib/server/RateLimiter.ts";
import type { ParsedLocation } from "#lib/types.ts";

vi.mock("$app/server", () => ({ read: (): object => ({ text: () => "" }) }));
const motis = vi.hoisted(() => ({
	plan: vi.fn<(options: PlanData) => Promise<unknown>>(),
	geocode: vi.fn(),
	reverseGeocode: vi.fn<(options: ReverseGeocodeData) => Promise<unknown>>(),
	stoptimes: vi.fn(),
}));
vi.mock("@motis-project/motis-client", () => motis);

let service: TransitousProfile["dataService"];
const ctx = { lang: "en" } as const;
const options = {
	timeData: { time: "2027-01-12T08:00:00Z", type: "absolute", scrollDirection: "later" },
	filters: defaultJourneysFilters,
} as const;
const a = { type: "STOP", id: "old_a", name: "Zürich / A & B", lat: 47.38, lon: 8.54, areas: [] };
const b = { type: "STOP", id: "old_b", name: "Bern", lat: 46.94, lon: 7.44, areas: [] };
const origin: ParsedLocation = {
	type: "station",
	id: a.id,
	name: a.name,
	position: { lat: a.lat, lng: a.lon },
};
const from = withStationId(origin).id;
const to = withStationId({
	type: "station",
	id: b.id,
	name: b.name,
	position: { lat: b.lat, lng: b.lon },
}).id;
const emptyPlan = {
	from: { ...a, stopId: a.id },
	to: { ...b, stopId: b.id },
	itineraries: [],
	previousPageCursor: "before",
	nextPageCursor: "after",
};

function ok<T>(data: T): { data: T; response: Response } {
	return { data, response: new Response() };
}

function failure(status: number): { error: string; response: Response } {
	return { error: "upstream error", response: new Response(null, { status }) };
}

beforeEach(() => {
	vi.restoreAllMocks();
	vi.resetAllMocks();
	service = new TransitousProfile().dataService;
});

test("station suggestions round-trip through location without contacting MOTIS again", async () => {
	motis.geocode.mockResolvedValueOnce(
		ok([a, { ...b, type: "PLACE" }, { ...b, type: "ADDRESS" }]),
	);
	const locations = (await service.locations(a.name, ctx)).throwIfError().content;
	expect(locations[0]).toEqual({ ...origin, id: from });
	expect(from).not.toBe(a.id);
	for (const location of locations) {
		expect((await service.location(location.id, ctx)).throwIfError().content).toEqual(location);
	}
	expect(locations.map(({ type }) => type)).toEqual(["station", "poi", "address"]);
	expect(motis.stoptimes).not.toHaveBeenCalled();
});

test("plain ids still use stoptimes and are passed through unchanged", async () => {
	motis.stoptimes.mockResolvedValueOnce(ok({ place: emptyPlan.from }));
	expect((await service.location(a.id, ctx)).throwIfError().content).toEqual(origin);
	motis.plan.mockResolvedValueOnce(failure(404));
	expect(await service.journeys({ from: a.id, to: b.id }, options, ctx)).toMatchObject({
		type: "HAFAS_NOT_FOUND",
	});
	expect(motis.reverseGeocode).not.toHaveBeenCalled();
});

test("empty results and a rename alone do not trigger a lookup", async () => {
	motis.plan.mockResolvedValueOnce(ok({ ...emptyPlan, from: { ...emptyPlan.from, name: "A" } }));
	const result = await service.journeys({ from, to }, options, ctx);
	expect(result.throwIfError().content).toEqual({
		journeys: [],
		earlierRef: "before",
		laterRef: "after",
	});
	expect(motis.plan).toHaveBeenCalledTimes(1);
	expect(motis.plan.mock.calls[0][0].query).toMatchObject({ fromPlace: a.id, toPlace: b.id });
	expect(motis.reverseGeocode).not.toHaveBeenCalled();
});

test("recovers both ends, counts distinct ids and preserves the original plan options", async () => {
	const quota = vi.spyOn(RateLimiter.prototype, "accessResource");
	const current = { ...a, id: "new_a" };
	motis.plan.mockResolvedValueOnce(failure(404)).mockResolvedValueOnce(ok(emptyPlan));
	motis.reverseGeocode
		.mockResolvedValueOnce(ok([current, current]))
		.mockResolvedValueOnce(ok([{ ...b, id: "new_b" }]));
	const result = await service.journeys({ from, to }, options, ctx);
	expect(result.isError).toBe(false);
	expect(motis.reverseGeocode).toHaveBeenCalledTimes(2);
	expect(motis.reverseGeocode.mock.calls[0][0].query).toEqual({
		place: "47.38,8.54",
		type: ["STOP"],
		numResults: 10,
	});
	const [[first], [retry]] = motis.plan.mock.calls;
	expect(retry.query).toEqual({ ...first.query, fromPlace: "new_a", toPlace: "new_b" });
	expect(quota).toHaveBeenCalledTimes(4);
});

test("checks a reassigned id even after a successful response, leaving the other end alone", async () => {
	const reassigned = { ...emptyPlan, from: { ...emptyPlan.from, name: "Elsewhere", lat: 46 } };
	motis.plan.mockResolvedValueOnce(ok(reassigned)).mockResolvedValueOnce(ok(emptyPlan));
	motis.reverseGeocode.mockResolvedValueOnce(ok([{ ...a, id: "new_a" }]));
	expect((await service.journeys({ from, to }, options, ctx)).isError).toBe(false);
	expect(motis.reverseGeocode).toHaveBeenCalledTimes(1);
	expect(motis.plan.mock.calls[1][0].query).toMatchObject({ fromPlace: "new_a", toPlace: b.id });
});

test("a coordinate result cannot stand in for a station even at the same position", async () => {
	const coordinate = { name: a.name, lat: a.lat, lon: a.lon };
	motis.plan.mockResolvedValueOnce(ok({ ...emptyPlan, from: coordinate }));
	motis.reverseGeocode.mockResolvedValueOnce(ok([]));
	const result = await service.journeys({ from, to }, options, ctx);
	expect(result).toMatchObject({ type: "NOT_FOUND" });
	expect(result.isError && result.message).toContain(a.name);
	expect(motis.reverseGeocode).toHaveBeenCalledTimes(1);
	expect(motis.plan).toHaveBeenCalledTimes(1);
});

test.each([
	{ reason: "missing", matches: [] },
	{
		reason: "ambiguous",
		matches: [
			{ ...a, id: "x" },
			{ ...a, id: "y" },
		],
	},
	{ reason: "different name", matches: [{ ...a, id: "x", name: "Other" }] },
	{ reason: "nearby", matches: [{ ...a, id: "x", lon: 8.54001 }] },
	{ reason: "a POI", matches: [{ ...a, id: "x", type: "PLACE" }] },
])("requests re-selection when the station is $reason", async ({ matches }) => {
	motis.plan.mockResolvedValueOnce(failure(404));
	motis.reverseGeocode.mockResolvedValueOnce(ok(matches));
	const result = await service.journeys({ from, to: b.id }, options, ctx);
	expect(result).toMatchObject({ type: "NOT_FOUND" });
	expect(result.isError && result.message).toContain(a.name);
	expect(motis.plan).toHaveBeenCalledTimes(1);
});

test("never retries unchanged ids", async () => {
	motis.plan.mockResolvedValueOnce(failure(404));
	motis.reverseGeocode.mockResolvedValueOnce(ok([a]));
	expect(await service.journeys({ from, to: b.id }, options, ctx)).toMatchObject({
		type: "HAFAS_NOT_FOUND",
	});
	expect(motis.plan).toHaveBeenCalledTimes(1);
});

test("retries once, preserving coordinate destinations and pagination", async () => {
	const address = JSON.stringify({ type: "location", latitude: 1, longitude: 2, poi: true });
	motis.plan.mockResolvedValue(failure(404));
	motis.reverseGeocode.mockResolvedValueOnce(ok([{ ...a, id: "new_a" }]));
	const timeData = { type: "relative", scrollDirection: "earlier", time: "cursor" } as const;
	expect(
		await service.journeys({ from, to: address }, { ...options, timeData }, ctx),
	).toMatchObject({ type: "HAFAS_NOT_FOUND" });
	expect(motis.plan).toHaveBeenCalledTimes(2);
	expect(motis.reverseGeocode).toHaveBeenCalledTimes(1);
	expect(motis.plan.mock.calls[1][0].query).toMatchObject({
		fromPlace: "new_a",
		toPlace: "1,2",
		pageCursor: "cursor",
	});
});

test("rejects a conflicting endpoint on the retry", async () => {
	motis.plan
		.mockResolvedValueOnce(failure(404))
		.mockResolvedValueOnce(ok({ ...emptyPlan, to: emptyPlan.from }));
	motis.reverseGeocode.mockResolvedValueOnce(ok([{ ...b, id: "new_b" }]));
	const result = await service.journeys({ from: a.id, to }, options, ctx);
	expect(result).toMatchObject({ type: "NOT_FOUND" });
	expect(result.isError && result.message).toContain(b.name);
	expect(motis.plan).toHaveBeenCalledTimes(2);
});

test.each([400, 403, 429, 500])(
	"passes through status %i without a second request",
	async (status) => {
		motis.plan.mockResolvedValueOnce(failure(status));
		expect(await service.journeys({ from, to }, options, ctx)).toMatchObject({ code: status });
		expect(motis.reverseGeocode).not.toHaveBeenCalled();
	},
);

test("reports a lookup failure instead of calling it a missing stop", async () => {
	motis.plan.mockResolvedValueOnce(failure(404));
	motis.reverseGeocode.mockResolvedValueOnce(failure(429));
	expect(await service.journeys({ from, to: b.id }, options, ctx)).toMatchObject({
		type: "HAFAS_QUOTA_EXCEEDED",
	});
	expect(motis.plan).toHaveBeenCalledTimes(1);
});

test("a failed lookup takes precedence over an inconclusive match at the other end", async () => {
	motis.plan.mockResolvedValueOnce(failure(404));
	motis.reverseGeocode.mockResolvedValueOnce(ok([])).mockResolvedValueOnce(failure(429));
	expect(await service.journeys({ from, to }, options, ctx)).toMatchObject({
		type: "HAFAS_QUOTA_EXCEEDED",
	});
	expect(motis.plan).toHaveBeenCalledTimes(1);
});

test.each([
	"station:v1:{",
	"station:v2:{}",
	"station:v1:null",
	from.replace("47.38", "91"),
	from.replace("old_a", "station:v1:bad"),
])("rejects invalid station id %s before requesting MOTIS", async (id) => {
	expect(await service.location(id, ctx)).toMatchObject({ code: 400 });
	expect(await service.journeys({ from: id, to }, options, ctx)).toMatchObject({ code: 400 });
	expect(motis.stoptimes).not.toHaveBeenCalled();
	expect(motis.plan).not.toHaveBeenCalled();
});

test("a verified replacement can be reused and is checked again after another feed change", async () => {
	motis.plan
		.mockResolvedValueOnce(failure(404))
		.mockResolvedValueOnce(ok(emptyPlan))
		.mockResolvedValueOnce(ok(emptyPlan))
		.mockResolvedValueOnce(failure(404))
		.mockResolvedValueOnce(ok(emptyPlan));
	motis.reverseGeocode
		.mockResolvedValueOnce(ok([{ ...a, id: "new_a" }]))
		.mockResolvedValueOnce(ok([{ ...a, id: "newer_a" }]));
	const stops = { from, to: b.id };
	for (let i = 0; i < 3; i++) {
		expect((await service.journeys(stops, options, ctx)).isError).toBe(false);
	}
	expect(motis.plan.mock.calls.map(([{ query }]) => query.fromPlace)).toEqual([
		a.id,
		"new_a",
		"new_a",
		"new_a",
		"newer_a",
	]);
	expect(motis.reverseGeocode).toHaveBeenCalledTimes(2);
});

test("failed retries never update the saved id hint", async () => {
	motis.plan
		.mockResolvedValueOnce(failure(404))
		.mockResolvedValueOnce(failure(500))
		.mockResolvedValueOnce(ok(emptyPlan));
	motis.reverseGeocode.mockResolvedValueOnce(ok([{ ...a, id: "new_a" }]));
	const stops = { from, to: b.id };
	expect(await service.journeys(stops, options, ctx)).toMatchObject({ code: 500 });
	expect((await service.journeys(stops, options, ctx)).isError).toBe(false);
	expect(motis.plan.mock.calls[2][0].query.fromPlace).toBe(a.id);
});

test("expired hints no longer override the id supplied by the user", async () => {
	const now = vi.spyOn(Date, "now").mockReturnValue(0);
	motis.plan.mockResolvedValueOnce(failure(404)).mockResolvedValue(ok(emptyPlan));
	motis.reverseGeocode.mockResolvedValueOnce(ok([{ ...a, id: "new_a" }]));
	await service.journeys({ from, to: b.id }, options, ctx);
	now.mockReturnValue(6 * 60_000);
	await service.journeys({ from, to: b.id }, options, ctx);
	expect(motis.plan.mock.calls[2][0].query.fromPlace).toBe(a.id);
});

test("a local quota error stops recovery before issuing a lookup", async () => {
	motis.plan.mockImplementationOnce(() => {
		vi.spyOn(RateLimiter.prototype, "accessResource").mockReturnValueOnce(
			new VahrplanError("QUOTA_EXCEEDED", "en"),
		);
		return Promise.resolve(failure(404));
	});
	expect(await service.journeys({ from, to: b.id }, options, ctx)).toMatchObject({
		type: "QUOTA_EXCEEDED",
		code: 429,
	});
	expect(motis.reverseGeocode).not.toHaveBeenCalled();
	expect(motis.plan).toHaveBeenCalledTimes(1);
});
