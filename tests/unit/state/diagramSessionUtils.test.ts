import { describe, expect, test } from "vitest";
import type { SubJourney } from "#lib/types.ts";
import type { SvgData } from "#lib/server/svgData/svgData.server.ts";
import {
	applyRefresh,
	applyScroll,
	computeDisplayedJourney,
	computeSelectedData,
	getEmptyDiagramData,
	shiftSelectionAfterScroll,
	toggleSelection,
	type DiagramData,
} from "#lib/state/diagramSessionUtils.ts";
import { exampleProfileConfig } from "../../testUtils";

function subJourney(token: string): SubJourney {
	return {
		refreshToken: token,
		blocks: [],
		departureTime: { time: "2026-01-01T10:00:00Z" },
		arrivalTime: { time: "2026-01-01T11:00:00Z" },
		scheduledDepartureTime: "2026-01-01T10:30:00Z",
		scheduledArrivalTime: "2026-01-01T11:30:00Z",
	};
}

function svgSubJourney(token: string): SvgData["columns"][number]["subJourneys"][number] {
	return { blocks: [], token } as unknown as SvgData["columns"][number]["subJourneys"][number];
}

/** diagram with one column per entry; each entry lists the refresh tokens of that column's journeys */
function diagram(tokens: string[][], refs = { earlierRef: "e0", laterRef: "l0" }): DiagramData {
	const data = getEmptyDiagramData(tokens.length);
	return {
		...data,
		columns: tokens.map((column) => ({ ...refs, journeys: column.map(subJourney) })),
		svgData: {
			...data.svgData,
			minTime: 100,
			maxTime: 200,
			columns: tokens.map((column) => ({ subJourneys: column.map(svgSubJourney) })),
		},
	};
}

describe("selection", () => {
	test("computeSelectedData derives flags", () => {
		expect(computeSelectedData([])).toMatchObject({
			isFullJourneySelected: false,
			isNoneSelected: true,
		});
		expect(computeSelectedData([-1, -1])).toMatchObject({
			isFullJourneySelected: false,
			isNoneSelected: true,
		});
		expect(computeSelectedData([0, -1])).toMatchObject({
			isFullJourneySelected: false,
			isNoneSelected: false,
		});
		expect(computeSelectedData([0, 3])).toMatchObject({
			isFullJourneySelected: true,
			isNoneSelected: false,
		});
	});

	test("toggleSelection selects, reselects and unselects without mutating", () => {
		const selection = [-1, 2];
		expect(toggleSelection(selection, 0, 1)).toEqual([1, 2]);
		expect(toggleSelection(selection, 1, 0)).toEqual([-1, 0]);
		expect(toggleSelection(selection, 1, 2)).toEqual([-1, -1]);
		expect(selection).toEqual([-1, 2]);
	});
});

describe("scrolling", () => {
	const before = diagram([["a1"], ["b1", "b2"]]);
	const scrolled: DiagramData = {
		...diagram([["a0"], ["b0"]], { earlierRef: "e1", laterRef: "l1" }),
		tree: [],
		isNew: [[true], [true]],
	};
	scrolled.svgData = { ...scrolled.svgData, minTime: 50, maxTime: 250 };
	const snapshot = structuredClone(before);

	test("earlier prepends journeys, updates earlierRef and minTime", () => {
		const after = applyScroll(before, scrolled, "earlier");
		expect(after.columns.map((c) => c.journeys.map((j) => j.refreshToken))).toEqual([
			["a0", "a1"],
			["b0", "b1", "b2"],
		]);
		expect(after.columns[0]).toMatchObject({ earlierRef: "e1", laterRef: "l0" });
		expect(after.svgData.minTime).toBe(50);
		expect(after.svgData.maxTime).toBe(200);
		expect(after.svgData.columns[1].subJourneys).toHaveLength(3);
		expect(after.isNew).toBe(scrolled.isNew);
	});

	test("later appends journeys, updates laterRef and maxTime", () => {
		const after = applyScroll(before, scrolled, "later");
		expect(after.columns[1].journeys.map((j) => j.refreshToken)).toEqual(["b1", "b2", "b0"]);
		expect(after.columns[0]).toMatchObject({ earlierRef: "e0", laterRef: "l1" });
		expect(after.svgData.minTime).toBe(100);
		expect(after.svgData.maxTime).toBe(250);
	});

	test("input diagram is not mutated", () => {
		applyScroll(before, scrolled, "earlier");
		applyScroll(before, scrolled, "later");
		expect(before).toEqual(snapshot);
	});

	test("selection is shifted only when scrolling earlier", () => {
		expect(shiftSelectionAfterScroll([0, -1], scrolled, "earlier")).toEqual([1, -1]);
		expect(shiftSelectionAfterScroll([0, -1], scrolled, "later")).toEqual([0, -1]);
	});
});

describe("refresh", () => {
	test("replaces the selected journeys only, without mutating", () => {
		const before = diagram([
			["a0", "a1"],
			["b0", "b1"],
		]);
		const snapshot = structuredClone(before);
		const refreshedSvg: SvgData = {
			...before.svgData,
			minTime: 90,
			maxTime: 150,
			columns: [
				{ subJourneys: [svgSubJourney("a1*")] },
				{ subJourneys: [svgSubJourney("b0*")] },
			],
		};

		const after = applyRefresh(
			before,
			[1, 0],
			[subJourney("a1*"), subJourney("b0*")],
			refreshedSvg,
		);

		expect(after.columns.map((c) => c.journeys.map((j) => j.refreshToken))).toEqual([
			["a0", "a1*"],
			["b0*", "b1"],
		]);
		expect(after.svgData.columns[0].subJourneys[1]).toBe(
			refreshedSvg.columns[0].subJourneys[0],
		);
		expect(after.svgData.minTime).toBe(90);
		expect(after.svgData.maxTime).toBe(200);
		expect(before).toEqual(snapshot);
	});
});

describe("computeDisplayedJourney", () => {
	const formData = {
		locations: [
			{
				key: 0,
				value: { id: "a", type: "station", name: "A", position: { lat: 0, lng: 0 } },
			},
			{
				key: 1,
				value: { id: "b", type: "station", name: "B", position: { lat: 0, lng: 0 } },
			},
			{
				key: 2,
				value: { id: "c", type: "station", name: "C", position: { lat: 0, lng: 0 } },
			},
		],
		timeData: { type: "absolute", scrollDirection: "later", time: "2026-01-01T10:00:00Z" },
		filters: { products: {}, options: {} },
		geolocationDate: new Date(0),
		profileConfig: exampleProfileConfig,
	} as unknown as Parameters<typeof computeDisplayedJourney>[0];

	test("is empty without form data", () => {
		const journey = computeDisplayedJourney(undefined, diagram([["a0"]]), [0]);
		expect(journey.blocks).toEqual([]);
		expect(journey.selectedSubJourneys).toEqual([]);
	});

	test("picks the selected sub-journeys", () => {
		const data = diagram([["a0", "a1"], ["b0"]]);
		const journey = computeDisplayedJourney(formData, data, [1, -1]);
		expect(journey.selectedSubJourneys).toEqual([data.columns[0].journeys[1], undefined]);
		expect(journey.blocks).toHaveLength(5);
		expect(journey.blocks[3].value).toEqual([{ type: "unselected" }]);
		expect(journey.locations).toBe(formData!.locations);
	});

	test("selects nothing while the diagram is loading", () => {
		const journey = computeDisplayedJourney(formData, undefined, [0, 0]);
		expect(journey.selectedSubJourneys).toEqual([undefined, undefined]);
	});
});
