import { browser } from "$app/env";
import { getContext, setContext } from "svelte";
import { goto } from "$app/navigation";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { DIAGRAM_MAX_COLUMNS, DIAGRAM_MIN_COLUMNS } from "#lib/constants.ts";
import { m } from "#lib/paraglide/messages.js";
import { toast } from "#lib/state/toastStore.ts";
import { findStationReplacements, replaceStationBookmarks } from "#lib/bookmarks.svelte.ts";
import type { ParsedLocation, RelativeTimeType } from "#lib/types.ts";
import {
	applyRefresh,
	applyScroll,
	computeDisplayedJourney,
	computeSelectedData,
	getEmptyDiagramData,
	getEmptyDisplayedJourney,
	shiftSelectionAfterScroll,
	toggleSelection,
	type DiagramData,
	type DisplayedFormData,
	type DisplayedJourney,
	type SelectedData,
} from "#lib/state/diagramSessionUtils.ts";
import {
	mergeSelections,
	selectionFromSession,
	splitSelections,
	type SubJourneySelection,
} from "#lib/diagramSelection.ts";

export type { DiagramData, DisplayedFormData, DisplayedJourney, SelectedData };

/**
 * Everything describing the diagram currently shown to the user.
 *
 * The object is never mutated, only replaced as a whole by the transitions below.
 */
type DiagramSession = {
	formData: DisplayedFormData | undefined;
	/** `undefined` while the diagram for `formData` is loading */
	diagramData: DiagramData | undefined;
	/** for each column the index of the selected row or `-1` */
	selection: number[];
	/** incremented whenever a new diagram replaces the old one; used to discard stale responses */
	generation: number;
};

let session: DiagramSession = $state.raw({
	formData: undefined,
	diagramData: getEmptyDiagramData(0),
	selection: [],
	generation: 0,
});

const selectedData: SelectedData = $derived(computeSelectedData(session.selection));
const selectionKeys: SubJourneySelection[] = $derived(
	selectionFromSession(session.diagramData, session.selection),
);
const displayedJourney: DisplayedJourney = $derived(
	computeDisplayedJourney(session.formData, session.diagramData, session.selection),
);

// --- getters

const SSR_SESSION_KEY = Symbol("diagramSession");

/**
 * Makes the getters below return the passed journey while rendering on the server.
 *
 * Module state is shared across requests on the server, so it is never used there. Instead, the
 * session for the current request is put into the context of the calling component.
 *
 * Must be called during component initialisation. In the browser, use {@linkcode showJourney} instead.
 */
export function provideJourney(formData: DisplayedFormData, diagramData: DiagramData): void {
	if (browser) {
		return;
	}
	setContext<DiagramSession>(SSR_SESSION_KEY, {
		formData,
		diagramData,
		selection: diagramData.columns.map(() => 0),
		generation: 0,
	});
}

/**
 * On the server, this reads the context, so the getters must only be called during component
 * initialisation there (which is the case: loaders and event handlers only call them in the browser).
 * @returns the session of the current request, or `undefined` if there is none
 */
function getServerSession(): DiagramSession | undefined {
	return getContext<DiagramSession | undefined>(SSR_SESSION_KEY);
}

export function getDisplayedFormData(): DisplayedFormData | undefined {
	return browser ? session.formData : getServerSession()?.formData;
}

/**
 * @returns the displayed diagram or `undefined` while it is loading
 */
export function getDiagramData(): DiagramData | undefined {
	return browser ? session.diagramData : getServerSession()?.diagramData;
}

export function getSelectedData(): SelectedData {
	return browser ? selectedData : computeSelectedData(getServerSession()?.selection ?? []);
}

/**
 * @returns for each column the legs of the selected sub-journey, or an empty array if nothing is selected
 */
export function getSelectionKeys(): SubJourneySelection[] {
	if (browser) {
		return selectionKeys;
	}
	const serverSession = getServerSession();
	return selectionFromSession(serverSession?.diagramData, serverSession?.selection ?? []);
}

export function getDisplayedJourney(): DisplayedJourney {
	if (browser) {
		return displayedJourney;
	}
	const serverSession = getServerSession();
	if (serverSession === undefined) {
		return getEmptyDisplayedJourney();
	}
	return computeDisplayedJourney(
		serverSession.formData,
		serverSession.diagramData,
		serverSession.selection,
	);
}

// --- transitions

function startNewSession(
	formData: DisplayedFormData,
	diagramData: DiagramData | undefined,
	selection: number[],
): number {
	const generation = session.generation + 1;
	session = { formData, diagramData, selection, generation };
	return generation;
}

/**
 * - shows the passed form data, with nothing selected and the diagram loading
 * - fetches the diagram for it and selects the sub-journeys matching `selections`
 * - navigates to the url corresponding to the form data if the current url is different
 * @param formData
 * @param options
 * - `replaceUrl`: replace the current history entry instead of pushing a new one
 * - `selections`: the sub-journeys to select once the diagram has loaded
 * @returns a promise that resolves once the diagram has loaded
 */
export async function searchDiagram(
	formData: DisplayedFormData,
	{
		replaceUrl = false,
		selections = [],
	}: { replaceUrl?: boolean; selections?: SubJourneySelection[] } = {},
): Promise<void> {
	const diagramApiClient = apiClient("GET", "diagram");
	const columnCount = formData.locations.length - 1;
	const generation = startNewSession(
		formData,
		undefined,
		Array.from({ length: columnCount }, () => -1),
	);

	const requestData = diagramApiClient.formDataToRequestData(formData, selections);
	const diagramRequest = diagramApiClient.request(requestData, undefined, { silent: true });

	const diagramHref = diagramApiClient.formatNonApiHref(requestData, {
		profileConfig: formData.profileConfig,
	});
	if (`${location.pathname}${location.search}` !== diagramHref) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		await goto(diagramHref, { replace: replaceUrl, reset: false });
	}

	let result = await diagramRequest;
	if (session.generation !== generation) {
		return;
	}
	if (
		result.isError &&
		result.type === "HAFAS_NOT_FOUND" &&
		formData.profileConfig.id === "transitous"
	) {
		const replacements = await findStationReplacements(formData);
		if (session.generation !== generation) {
			return;
		}
		if (replacements.isError) {
			result = replacements;
		} else if (replacements.content.size > 0) {
			const locations = formData.locations.map(({ key, value }) => ({
				key,
				value:
					value.type === "station"
						? (replacements.content.get(value.id) ?? value)
						: value,
			}));
			const retry = diagramApiClient.formDataToRequestData(
				{ ...formData, locations },
				selections,
			);
			result = await diagramApiClient.request(retry, undefined, { silent: true });
			if (session.generation !== generation) {
				return;
			}
			if (!result.isError) {
				replaceStationBookmarks(formData.profileConfig.id, replacements.content);
				session = { ...session, formData: { ...formData, locations } };
			}
		}
	}
	if (result.isError) {
		toast(result.message, "red");
		session = { ...session, diagramData: getEmptyDiagramData(columnCount) };
		return;
	}
	const { selection, ...diagramData } = result.content;
	session = { ...session, diagramData, selection };
}

/**
 * shows an already loaded journey, with every column selected
 * @param formData
 * @param diagramData a diagram having exactly one journey per column
 */
export function showJourney(formData: DisplayedFormData, diagramData: DiagramData): void {
	startNewSession(
		formData,
		diagramData,
		diagramData.columns.map(() => 0),
	);
}

/**
 * - if the row with the passed `rowIndex` in the column with the passed `columnIndex` is selected, unselect it
 * - otherwise, select it
 * @returns whether the row is selected after this function returns
 */
export function toggleJourneySelection(columnIndex: number, rowIndex: number): boolean {
	const selection = toggleSelection(session.selection, columnIndex, rowIndex);
	session = { ...session, selection };
	return selection[columnIndex] === rowIndex;
}

/**
 * find earlier or later journeys and add them to the diagram
 * @param scrollDirection
 */
export async function scrollDiagram(scrollDirection: RelativeTimeType): Promise<void> {
	const scrollApiClient = apiClient("POST", "diagram/scroll/[scrollDirection]");
	const { formData, diagramData } = session;

	const tokens = diagramData?.columns.map((c) => c[`${scrollDirection}Ref`]) ?? [];
	if (
		formData === undefined ||
		diagramData === undefined ||
		tokens.length === 0 ||
		tokens.some((token) => token === "")
	) {
		toast(m.cannot_scroll(), "red");
		return;
	}

	const res = await scrollApiClient.request({
		scrollDirection,
		tokens,
		stops: formData.locations.map((l) => l.value.id),
		tree: diagramData.tree,
		transferLocations: diagramData.transferLocations,
		recommendedVias: diagramData.recommendedVias,
		filters: formData.filters,
	});

	// discard the result if the diagram changed in the meantime (new search, other scroll, refresh)
	if (res.isError || session.diagramData !== diagramData) {
		return;
	}

	session = {
		...session,
		diagramData: applyScroll(diagramData, res.content, scrollDirection),
		selection: shiftSelectionAfterScroll(session.selection, res.content, scrollDirection),
	};
}

/**
 * fetch up-to-date data for the selected journey and replace it in the diagram
 */
export async function refreshSelectedJourney(): Promise<void> {
	const journeyApiClient = apiClient("GET", "journey");
	const { diagramData, selection } = session;
	if (diagramData === undefined || !computeSelectedData(selection).isFullJourneySelected) {
		return;
	}

	const tokens = selection.map(
		(rowIndex, columnIndex) => diagramData.columns[columnIndex].journeys[rowIndex].refreshToken,
	);
	const res = await journeyApiClient.request(tokens);

	// discard the result if the diagram changed in the meantime (new search, scroll, other refresh)
	if (res.isError || session.diagramData !== diagramData) {
		return;
	}

	session = {
		...session,
		diagramData: applyRefresh(
			diagramData,
			selection,
			res.content.subJourneys,
			res.content.svgData,
		),
	};
	toast(m.refreshed_journey_data(), "green");
}

/**
 * invokes {@linkcode searchDiagram} with the displayed locations updated according to the passed callback
 * @param updateLocationsFn
 * @param selections the sub-journeys to select in the new diagram, if they can be found
 */
export function updateDisplayedLocations(
	updateLocationsFn: (formData: DisplayedFormData) => DisplayedFormData["locations"],
	selections: SubJourneySelection[] = [],
): void {
	const { formData } = session;
	if (formData === undefined) {
		return;
	}

	const locations = updateLocationsFn(formData);
	if (locations.length - 1 < DIAGRAM_MIN_COLUMNS) {
		toast(m.cannot_remove_stop(), "red");
		return;
	}
	if (locations.length - 1 > DIAGRAM_MAX_COLUMNS) {
		toast(m.max_via_warning(), "red");
		return;
	}

	void searchDiagram({ ...formData, locations }, { selections });
}

/**
 * calls {@linkcode searchDiagram} with the passed location added to the displayed locations at the passed index.
 */
export function addDisplayedLocation(location: ParsedLocation, index: number): void {
	const columnIndex = index - 1;
	const splitSubJourney = displayedJourney.selectedSubJourneys[columnIndex];
	const legIndex =
		splitSubJourney?.blocks
			.filter((block) => block.type === "leg")
			.findIndex((leg, i) => i > 0 && leg.departureData.location.id === location.id) ?? -1;

	updateDisplayedLocations(
		({ locations }) => [
			...locations.slice(0, index),
			{ value: location, key: Math.random() },
			...locations.slice(index),
		],
		splitSelections(selectionKeys, columnIndex, legIndex),
	);
}

/**
 * calls {@linkcode searchDiagram} with the location at the passed index removed from the displayed locations.
 */
export function removeDisplayedLocation(index: number): void {
	const arrivingLeg = displayedJourney.selectedSubJourneys[index - 1]?.blocks.at(-1);
	const departingLeg = displayedJourney.selectedSubJourneys[index]?.blocks.at(0);
	const isStopover =
		arrivingLeg?.type === "leg" &&
		departingLeg?.type === "leg" &&
		arrivingLeg.blockKey === departingLeg.blockKey;

	updateDisplayedLocations(
		({ locations }) => [...locations.slice(0, index), ...locations.slice(index + 1)],
		mergeSelections(selectionKeys, index, isStopover),
	);
}
