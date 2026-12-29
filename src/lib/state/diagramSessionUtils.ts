import type { JourneyNodesWithRefs } from "#lib/server/journey-data/JourneyDataService.ts";
import type {
	AdhesiveBlock,
	JourneyBlock,
	JourneysFilters,
	KeyedItem,
	ParsedLocation,
	RelativeTimeType,
	SubJourney,
	TimeData,
	TreeNode,
} from "#lib/types.ts";
import type { LocationEquivalenceSystem } from "../../routes/[profile=profileId]/api/diagram/locationRepresentativesUtils";
import type { SvgData } from "#lib/server/svgData/svgData.server.ts";
import type { RecommendedVia } from "../../routes/[profile=profileId]/api/diagram/viaRecommendations.server";
import type { ProfileConfig } from "../server/profiles/profile";
import { MAX_DATE } from "#lib/constants.ts";
import { getMergingBlock } from "#lib/merge.ts";

/*
 * Pure types and functions backing `diagramSession.svelte.ts`.
 * Nothing in here mutates its arguments.
 */

export type DiagramData = {
	columns: JourneyNodesWithRefs[];
	tree: TreeNode[];
	svgData: SvgData;
	transferLocations: LocationEquivalenceSystem;
	recommendedVias: RecommendedVia[][];
	isNew: boolean[][];
};

export type DisplayedFormData = {
	locations: KeyedItem<ParsedLocation, number>[];
	timeData: TimeData;
	filters: JourneysFilters;
	geolocationDate: Date;
	profileConfig: ProfileConfig;
};

export type SelectedData = {
	/** for each column the index of the selected row or `-1`, if nothing is selected there */
	selectedJourneys: number[];
	isFullJourneySelected: boolean;
	isNoneSelected: boolean;
};

export type DisplayedJourney = {
	blocks: KeyedItem<JourneyBlock[], string>[];
	locations: KeyedItem<ParsedLocation, number>[];
	selectedSubJourneys: (SubJourney | undefined)[];
	statuses: Set<"cancelled" | "impossibleTransfer">;
} & Partial<Record<`${string}Time` & keyof SubJourney, string>>;

export function getEmptyDiagramData(columnCount: number): DiagramData {
	return {
		columns: Array.from({ length: columnCount }, () => ({
			earlierRef: "",
			laterRef: "",
			journeys: [],
		})),
		tree: [],
		svgData: {
			timeMarksData: { firstTimeMark: 0, timeMarkInterval: MAX_DATE },
			minutesPerHeight: 1,
			minTime: 0,
			maxTime: 0,
			columns: [],
		},
		transferLocations: { idToRepresentative: {}, representatives: {} },
		recommendedVias: Array.from({ length: columnCount }, () => []),
		isNew: Array.from({ length: columnCount }, () => []),
	};
}

export function getEmptyDisplayedJourney(): DisplayedJourney {
	return { blocks: [], selectedSubJourneys: [], locations: [], statuses: new Set() };
}

export function computeSelectedData(selectedJourneys: number[]): SelectedData {
	return {
		selectedJourneys,
		isFullJourneySelected:
			selectedJourneys.length > 0 && selectedJourneys.every((rowIndex) => rowIndex !== -1),
		isNoneSelected: selectedJourneys.every((rowIndex) => rowIndex === -1),
	};
}

/**
 * @returns a copy of `selection` where the row at `columnIndex` is unselected if it equals `rowIndex` and selected otherwise
 */
export function toggleSelection(
	selection: number[],
	columnIndex: number,
	rowIndex: number,
): number[] {
	return selection.map((selectedRow, i) => {
		if (i !== columnIndex) {
			return selectedRow;
		}
		return selectedRow === rowIndex ? -1 : rowIndex;
	});
}

/**
 * merges a scroll response into the diagram data
 * @param diagramData the diagram before scrolling
 * @param scrolled the newly found journeys, as returned by the scroll endpoint
 * @param scrollDirection
 * @returns new diagram data; `diagramData` is left untouched
 */
export function applyScroll(
	diagramData: DiagramData,
	scrolled: DiagramData,
	scrollDirection: RelativeTimeType,
): DiagramData {
	const isEarlier = scrollDirection === "earlier";
	const columns = diagramData.columns.map((column, columnIndex) => {
		const newColumn = scrolled.columns[columnIndex];
		return {
			journeys: isEarlier
				? [...newColumn.journeys, ...column.journeys]
				: [...column.journeys, ...newColumn.journeys],
			earlierRef: isEarlier ? newColumn.earlierRef : column.earlierRef,
			laterRef: isEarlier ? column.laterRef : newColumn.laterRef,
		};
	});

	const svgData: SvgData = {
		...diagramData.svgData,
		minTime: isEarlier ? scrolled.svgData.minTime : diagramData.svgData.minTime,
		maxTime: isEarlier ? diagramData.svgData.maxTime : scrolled.svgData.maxTime,
		columns: diagramData.svgData.columns.map((column, columnIndex) => {
			const newSubJourneys = scrolled.svgData.columns[columnIndex].subJourneys;
			return {
				...column,
				subJourneys: isEarlier
					? [...newSubJourneys, ...column.subJourneys]
					: [...column.subJourneys, ...newSubJourneys],
			};
		}),
	};

	return {
		columns,
		tree: scrolled.tree,
		svgData,
		transferLocations: scrolled.transferLocations,
		recommendedVias: scrolled.recommendedVias,
		isNew: scrolled.isNew,
	};
}

/**
 * shifts the selection so that it keeps pointing at the same journeys after scrolling
 */
export function shiftSelectionAfterScroll(
	selection: number[],
	scrolled: DiagramData,
	scrollDirection: RelativeTimeType,
): number[] {
	if (scrollDirection === "later") {
		return selection;
	}
	return selection.map((rowIndex, columnIndex) =>
		rowIndex === -1 ? -1 : rowIndex + scrolled.columns[columnIndex].journeys.length,
	);
}

/**
 * replaces the journeys at the passed selection with refreshed versions
 * @param diagramData
 * @param selection the row index for every column; must not contain `-1`
 * @param refreshedSubJourneys one refreshed sub-journey per column
 * @param refreshedSvgData svg data containing one sub-journey per column
 * @returns new diagram data; `diagramData` is left untouched
 */
export function applyRefresh(
	diagramData: DiagramData,
	selection: number[],
	refreshedSubJourneys: SubJourney[],
	refreshedSvgData: SvgData,
): DiagramData {
	const replaceAt = <T>(array: T[], index: number, value: T | undefined): T[] =>
		array.map((item, i) => (i === index && value !== undefined ? value : item));

	return {
		...diagramData,
		columns: diagramData.columns.map((column, columnIndex) => ({
			...column,
			journeys: replaceAt(
				column.journeys,
				selection[columnIndex],
				refreshedSubJourneys[columnIndex],
			),
		})),
		svgData: {
			...diagramData.svgData,
			minTime: Math.min(diagramData.svgData.minTime, refreshedSvgData.minTime),
			maxTime: Math.max(diagramData.svgData.maxTime, refreshedSvgData.maxTime),
			columns: diagramData.svgData.columns.map((column, columnIndex) => ({
				...column,
				subJourneys: replaceAt(
					column.subJourneys,
					selection[columnIndex],
					refreshedSvgData.columns[columnIndex]?.subJourneys[0],
				),
			})),
		},
	};
}

/**
 * computes how the form data, diagram data and selection result in a journey that can be displayed in the ui
 * @param formData
 * @param diagramData `undefined` while the diagram is loading
 * @param selection
 */
export function computeDisplayedJourney(
	formData: DisplayedFormData | undefined,
	diagramData: DiagramData | undefined,
	selection: number[],
): DisplayedJourney {
	if (formData === undefined) {
		return getEmptyDisplayedJourney();
	}

	const selectedSubJourneys = selection.map((rowIndex, columnIndex) =>
		rowIndex === -1 ? undefined : diagramData?.columns[columnIndex]?.journeys[rowIndex],
	);
	const locations = formData.locations.map((l) => l.value);
	const mergingBlocks = computeMergingBlocks(locations, selectedSubJourneys);
	const blocks = computeDisplayedBlocks(mergingBlocks, selectedSubJourneys);

	return {
		blocks,
		selectedSubJourneys,
		locations: formData.locations,
		statuses: computeStatuses(blocks),
		departureTime: selectedSubJourneys[0]?.departureTime?.time,
		scheduledDepartureTime: selectedSubJourneys[0]?.scheduledDepartureTime,
		arrivalTime: selectedSubJourneys.at(-1)?.arrivalTime?.time,
		scheduledArrivalTime: selectedSubJourneys.at(-1)?.scheduledArrivalTime,
	};
}

function computeMergingBlocks(
	locations: ParsedLocation[],
	selectedSubJourneys: DisplayedJourney["selectedSubJourneys"],
): AdhesiveBlock[] {
	return locations.map((location, columnIndex) => {
		const precedingBlock: JourneyBlock =
			columnIndex === 0
				? { type: "unselected" }
				: (selectedSubJourneys[columnIndex - 1]?.blocks.at(-1) ?? { type: "unselected" });

		const succeedingBlock: JourneyBlock =
			columnIndex === selectedSubJourneys.length
				? { type: "unselected" }
				: (selectedSubJourneys[columnIndex]?.blocks[0] ?? { type: "unselected" });

		return getMergingBlock(precedingBlock, location, succeedingBlock);
	});
}

function computeDisplayedBlocks(
	mergingBlocks: AdhesiveBlock[],
	selectedSubJourneys: DisplayedJourney["selectedSubJourneys"],
): DisplayedJourney["blocks"] {
	return Array.from({ length: 2 * mergingBlocks.length - 1 }, (_v, i) => {
		const mergingBlock = mergingBlocks[i / 2];
		if (i % 2 === 0) {
			return {
				value: mergingBlock !== undefined ? [mergingBlock] : [],
				key: `-${i}`,
			};
		}

		const subJourney = selectedSubJourneys[~~(i / 2)];
		return {
			value: subJourney?.blocks ?? [{ type: "unselected" }],
			key: subJourney?.refreshToken ?? String(i),
		};
	});
}

function computeStatuses(
	displayedBlocks: DisplayedJourney["blocks"],
): DisplayedJourney["statuses"] {
	const statuses: DisplayedJourney["statuses"] = new Set();

	const flatBlocks = displayedBlocks.flatMap((journey) => journey.value);

	const hasBadTransferTime = flatBlocks.some((block) => {
		if (block.type === "transfer") {
			return block.transferTime < 0;
		}
		if (block.type === "walk" || block.type === "onward-journey") {
			return block.transferTime < (block.travelTime ?? 0);
		}
		return false;
	});
	if (hasBadTransferTime) {
		statuses.add("impossibleTransfer");
	}

	const hasCancelledLeg = flatBlocks.some(
		(block) => block.type === "leg" && block.attribute === "cancelled",
	);
	if (hasCancelledLeg) {
		statuses.add("cancelled");
	}
	return statuses;
}
