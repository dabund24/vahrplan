import { describe, expect, test } from "vitest";
import type { JourneyBlock, LegBlock, SubJourney } from "#lib/types.ts";
import {
	decodeSelection,
	encodeSelection,
	findSelectedRow,
	mergeSelections,
	selectionFromSession,
	splitSelections,
	subJourneyToSelection,
	type SelectedLegKey,
	type SubJourneySelection,
} from "#lib/diagramSelection.ts";

function leg(name: string | undefined, departure: string, arrival: string): LegBlock {
	return {
		type: "leg",
		name,
		departureData: { scheduledTime: { departure } },
		arrivalData: { scheduledTime: { arrival } },
	} as LegBlock;
}

function subJourney(token: string, blocks: JourneyBlock[]): SubJourney {
	return { refreshToken: token, blocks } as unknown as SubJourney;
}

const walk = { type: "walk" } as JourneyBlock;

const ice = leg("ICE 1", "2026-12-29T10:00:00+01:00", "2026-12-29T11:00:00+01:00");
const bus = leg("Bus 2", "2026-12-29T11:10:00+01:00", "2026-12-29T11:30:00+01:00");

const iceKey: SelectedLegKey = {
	scheduledDeparture: "2026-12-29T10:00:00+01:00",
	name: "ICE 1",
	scheduledArrival: "2026-12-29T11:00:00+01:00",
};
const busKey: SelectedLegKey = {
	scheduledDeparture: "2026-12-29T11:10:00+01:00",
	name: "Bus 2",
	scheduledArrival: "2026-12-29T11:30:00+01:00",
};

describe("encoding", () => {
	test.each<[string, SubJourneySelection]>([
		["unselected", null],
		["no legs", []],
		["one leg", [iceKey]],
		["multiple legs", [iceKey, busKey]],
		[
			"special characters",
			[{ scheduledDeparture: "~;%", name: "a~b;c%3Bd%", scheduledArrival: "" }],
		],
	])("round trip: %s", (_, selection) => {
		expect(decodeSelection(encodeSelection(selection))).toEqual(selection);
	});

	test("encoding format", () => {
		expect(encodeSelection(null)).toBe("");
		expect(encodeSelection([])).toBe("-");
		expect(encodeSelection([iceKey, busKey])).toBe(
			"2026-12-29T10:00:00+01:00~ICE 1~2026-12-29T11:00:00+01:00;" +
				"2026-12-29T11:10:00+01:00~Bus 2~2026-12-29T11:30:00+01:00",
		);
	});

	test.each(["a~b", "a~b~c~d", "a~b~c;", "a~%E0%A4%A~c"])("malformed: %s", (value) => {
		expect(decodeSelection(value)).toBeNull();
	});
});

describe("matching", () => {
	const journeys = [
		subJourney("a", [bus]),
		subJourney("b", [ice, walk, bus]),
		subJourney("c", [{ type: "location" } as JourneyBlock]),
		subJourney("d", [ice]),
	];

	test("subJourneyToSelection only uses legs", () => {
		expect(subJourneyToSelection(journeys[1])).toEqual([iceKey, busKey]);
		expect(subJourneyToSelection(subJourney("x", [leg(undefined, "1", "2")]))).toEqual([
			{ scheduledDeparture: "1", name: "", scheduledArrival: "2" },
		]);
	});

	test("finds matching row", () => {
		expect(findSelectedRow(journeys, [iceKey, busKey])).toBe(1);
		expect(findSelectedRow(journeys, [iceKey])).toBe(3);
		expect(findSelectedRow(journeys, [])).toBe(2);
	});

	test("compares times independently of their notation", () => {
		expect(
			findSelectedRow(journeys, [
				{ ...iceKey, scheduledDeparture: "2026-12-29T09:00:00.000Z" },
			]),
		).toBe(3);
	});

	test("returns -1 if nothing matches", () => {
		expect(findSelectedRow(journeys, null)).toBe(-1);
		expect(findSelectedRow(journeys, [{ ...iceKey, name: "ICE 2" }])).toBe(-1);
		expect(findSelectedRow(journeys, [busKey, iceKey])).toBe(-1);
		expect(findSelectedRow(journeys, [iceKey, busKey, busKey])).toBe(-1);
		expect(findSelectedRow([], [iceKey])).toBe(-1);
	});

	test("selectionFromSession", () => {
		const diagramData = { columns: [{ journeys }, { journeys }] };
		expect(selectionFromSession(undefined, [0, 1])).toEqual([]);
		expect(selectionFromSession(diagramData, [-1, -1])).toEqual([]);
		expect(selectionFromSession(diagramData, [1, -1])).toEqual([[iceKey, busKey], null]);
		expect(selectionFromSession(diagramData, [2, 3])).toEqual([[], [iceKey]]);
	});
});

describe("adding and removing vias", () => {
	const a: SelectedLegKey = { scheduledDeparture: "1", name: "A", scheduledArrival: "2" };
	const b: SelectedLegKey = { scheduledDeparture: "3", name: "B", scheduledArrival: "4" };
	const c: SelectedLegKey = { scheduledDeparture: "5", name: "C", scheduledArrival: "6" };
	const d: SelectedLegKey = { scheduledDeparture: "7", name: "D", scheduledArrival: "8" };

	test("splitSelections splits the selection of the column at the passed leg", () => {
		expect(splitSelections([[a, b, c], [d]], 0, 1)).toEqual([[a], [b, c], [d]]);
		expect(splitSelections([[a, b, c], [d]], 0, 2)).toEqual([[a, b], [c], [d]]);
		expect(splitSelections([[d], [a, b]], 1, 1)).toEqual([[d], [a], [b]]);
	});

	test("splitSelections unselects both parts if the selection can't be split", () => {
		expect(splitSelections([[a, b], [d]], 0, -1)).toEqual([null, null, [d]]);
		expect(splitSelections([[a, b], [d]], 0, 0)).toEqual([null, null, [d]]);
		expect(splitSelections([[a, b], [d]], 0, 2)).toEqual([null, null, [d]]);
		expect(splitSelections([null, [d]], 0, 1)).toEqual([null, null, [d]]);
	});

	test("splitSelections keeps an empty selection", () => {
		expect(splitSelections([], 0, 1)).toEqual([]);
	});

	test("mergeSelections concatenates the selections around the location", () => {
		expect(mergeSelections([[a], [b, c], [d]], 1, false)).toEqual([[a, b, c], [d]]);
		expect(mergeSelections([[a], [b], [c, d]], 2, false)).toEqual([[a], [b, c, d]]);
		expect(mergeSelections([[a], [], [d]], 1, false)).toEqual([[a], [d]]);
	});

	test("mergeSelections merges a leg passing the location", () => {
		const firstPart = { scheduledDeparture: "1", name: "ICE", scheduledArrival: "2" };
		const secondPart = { scheduledDeparture: "3", name: "ICE", scheduledArrival: "4" };
		expect(
			mergeSelections(
				[
					[a, firstPart],
					[secondPart, d],
				],
				1,
				true,
			),
		).toEqual([[a, { scheduledDeparture: "1", name: "ICE", scheduledArrival: "4" }, d]]);
	});

	test("mergeSelections unselects the merged column if a part is unselected", () => {
		expect(mergeSelections([[a], null, [d]], 1, false)).toEqual([null, [d]]);
		expect(mergeSelections([null, [b], [d]], 1, false)).toEqual([null, [d]]);
	});

	test("mergeSelections drops the first or last column when removing start or destination", () => {
		expect(mergeSelections([[a], [b], [c]], 0, false)).toEqual([[b], [c]]);
		expect(mergeSelections([[a], [b], [c]], 3, false)).toEqual([[a], [b]]);
	});

	test("mergeSelections keeps an empty selection", () => {
		expect(mergeSelections([], 1, false)).toEqual([]);
	});
});
