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
