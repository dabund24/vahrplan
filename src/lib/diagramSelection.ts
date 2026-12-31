import type { LegBlock, SubJourney } from "#lib/types.ts";

/**
 * Identifies a leg independently of realtime data and of its position in a diagram
 */
export type SelectedLegKey = {
	scheduledDeparture: string;
	name: string;
	scheduledArrival: string;
};

/**
 * Identifies the sub-journey selected in a diagram column by its legs. `null` means that nothing is selected
 */
export type SubJourneySelection = SelectedLegKey[] | null;

const LEG_SEPARATOR = ";";
const FIELD_SEPARATOR = "~";
/** encoding of a selected sub-journey without any legs */
const NO_LEGS = "-";

export function subJourneyToSelection(subJourney: SubJourney): SelectedLegKey[] {
	return subJourney.blocks
		.filter((block): block is LegBlock => block.type === "leg")
		.map((leg) => ({
			scheduledDeparture: leg.departureData.scheduledTime.departure ?? "",
			name: leg.name ?? "",
			scheduledArrival: leg.arrivalData.scheduledTime.arrival ?? "",
		}));
}

function escapeField(field: string): string {
	return field.replaceAll("%", "%25").replaceAll("~", "%7E").replaceAll(";", "%3B");
}

/**
 * encodes a selection as a string. See {@linkcode decodeSelection} for the inverse.
 * - unselected: `""`
 * - selected without legs: `"-"`
 * - otherwise: `<scheduledDeparture>~<name>~<scheduledArrival>` for every leg, joined by `;`
 */
export function encodeSelection(selection: SubJourneySelection): string {
	if (selection === null) {
		return "";
	}
	if (selection.length === 0) {
		return NO_LEGS;
	}
	return selection
		.map((leg) =>
			[leg.scheduledDeparture, leg.name, leg.scheduledArrival]
				.map(escapeField)
				.join(FIELD_SEPARATOR),
		)
		.join(LEG_SEPARATOR);
}

/**
 * inverse of {@linkcode encodeSelection}
 * @returns the decoded selection or `null` if the value is empty or malformed
 */
export function decodeSelection(value: string): SubJourneySelection {
	if (value === "") {
		return null;
	}
	if (value === NO_LEGS) {
		return [];
	}
	const legs: SelectedLegKey[] = [];
	for (const encodedLeg of value.split(LEG_SEPARATOR)) {
		const fields = encodedLeg.split(FIELD_SEPARATOR);
		if (fields.length !== 3) {
			return null;
		}
		try {
			const [scheduledDeparture, name, scheduledArrival] = fields.map(decodeURIComponent);
			legs.push({ scheduledDeparture, name, scheduledArrival });
		} catch {
			return null;
		}
	}
	return legs;
}

function timesAreEqual(a: string, b: string): boolean {
	if (a === b) {
		return true;
	}
	const timeA = new Date(a).getTime();
	return !Number.isNaN(timeA) && timeA === new Date(b).getTime();
}

function legKeysAreEqual(a: SelectedLegKey, b: SelectedLegKey): boolean {
	return (
		a.name === b.name &&
		timesAreEqual(a.scheduledDeparture, b.scheduledDeparture) &&
		timesAreEqual(a.scheduledArrival, b.scheduledArrival)
	);
}

/**
 * @returns the index of the first sub-journey matching the selection or `-1` if there is none
 */
export function findSelectedRow(journeys: SubJourney[], selection: SubJourneySelection): number {
	if (selection === null) {
		return -1;
	}
	return journeys.findIndex((journey) => {
		const legKeys = subJourneyToSelection(journey);
		return (
			legKeys.length === selection.length &&
			legKeys.every((legKey, i) => legKeysAreEqual(legKey, selection[i]))
		);
	});
}

/**
 * computes the selections of all columns of a diagram
 * @param diagramData the diagram or `undefined` while it is loading
 * @param selection for each column the selected row index or `-1`
 * @returns one selection per column or an empty array if nothing is selected
 */
export function selectionFromSession(
	diagramData: { columns: { journeys: SubJourney[] }[] } | undefined,
	selection: number[],
): SubJourneySelection[] {
	if (diagramData === undefined || selection.every((rowIndex) => rowIndex === -1)) {
		return [];
	}
	return selection.map((rowIndex, columnIndex) => {
		const subJourney = diagramData.columns[columnIndex]?.journeys[rowIndex];
		return subJourney === undefined ? null : subJourneyToSelection(subJourney);
	});
}

/**
 * @param selections one selection per column or an empty array if nothing is selected
 * @param columnIndex the column that is split by the via
 * @param legIndex the index of the first leg in the column's selection departing from the via.
 * @returns one selection per column of the new diagram or an empty array if nothing is selected
 */
export function splitSelections(
	selections: SubJourneySelection[],
	columnIndex: number,
	legIndex: number,
): SubJourneySelection[] {
	if (selections.length === 0) {
		return [];
	}
	const selection = selections[columnIndex] ?? null;
	const parts: SubJourneySelection[] =
		selection === null || legIndex <= 0 || legIndex >= selection.length
			? [null, null]
			: [selection.slice(0, legIndex), selection.slice(legIndex)];
	return [...selections.slice(0, columnIndex), ...parts, ...selections.slice(columnIndex + 1)];
}

/**
 * @param selections one selection per column or an empty array if nothing is selected
 * @param locationIndex the index of the removed location
 * @param isStopover whether the selected journey stays in the same vehicle at the removed location.
 * The two parts of that leg are then merged into one leg.
 * @returns one selection per column of the new diagram or an empty array if nothing is selected
 */
export function mergeSelections(
	selections: SubJourneySelection[],
	locationIndex: number,
	isStopover: boolean,
): SubJourneySelection[] {
	if (selections.length === 0) {
		return [];
	}
	if (locationIndex <= 0) {
		// start removed
		return selections.slice(1);
	}
	if (locationIndex >= selections.length) {
		// destination removed
		return selections.slice(0, -1);
	}
	const arriving = selections[locationIndex - 1];
	const departing = selections[locationIndex];
	let merged: SubJourneySelection = null;
	if (arriving !== null && departing !== null) {
		const arrivingLeg = arriving.at(-1);
		const departingLeg = departing.at(0);
		merged =
			isStopover && arrivingLeg !== undefined && departingLeg !== undefined
				? [
						...arriving.slice(0, -1),
						{ ...arrivingLeg, scheduledArrival: departingLeg.scheduledArrival },
						...departing.slice(1),
					]
				: [...arriving, ...departing];
	}
	return [
		...selections.slice(0, locationIndex - 1),
		merged,
		...selections.slice(locationIndex + 1),
	];
}
