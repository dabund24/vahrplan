import type { PageLoad } from "./$types";
import type { Ctx, KeyedItem, ParsedLocation, SubJourney, TreeNode } from "#lib/types.ts";
import { getBlockEnd, getBlockStart } from "#lib/util.ts";
import { error } from "@sveltejs/kit";
import { browser } from "$app/env";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { type DisplayedJourney, getDisplayedJourney } from "#lib/state/displayedJourney.svelte.js";
import type { DiagramData } from "#lib/state/diagramData.svelte.js";
import { defaultJourneysFilters } from "#lib/state/settingStore.ts";
import type { DisplayedFormData } from "#lib/state/displayedFormData.svelte.js";
import type { ServerRequestData } from "#lib/api-client/ApiClient.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import type { Locale } from "#lib/paraglide/runtime.js";
import { m } from "#lib/paraglide/messages.js";

const journeyApiClient = apiClient("GET", "journey");

export const load: PageLoad = async function ({ url, fetch, parent }) {
	const { profileConfig, lang } = await parent();

	if (browser && displayedJourneyMatchesUrl(url, getDisplayedJourney(), { profileConfig })) {
		// no need to refetch the journey, displayed journey is already correct
		return {
			formData: undefined,
			diagramData: undefined,
		};
	}

	const { reqContent } = journeyApiClient.parseNonApiUrl(url, { profileConfig });
	if (reqContent.length === 0) {
		// use selected journey
		return;
	}

	// get journey from refresh tokens
	const serverRequestData: ServerRequestData = { fetchFn: fetch, lang, profileConfig };
	const diagramData = await diagramDataFromTokens(reqContent, serverRequestData);
	const formData = formDataFromDiagramData(diagramData, serverRequestData);

	return { diagramData, formData };
};

/**
 * checks if the passed form data matches the passed url
 * @param url
 * @param displayedJourney
 * @param ctx
 */
function displayedJourneyMatchesUrl(
	url: URL,
	displayedJourney: DisplayedJourney,
	ctx: Pick<Ctx, "profileConfig">,
): boolean {
	const currentTokens: string[] = displayedJourney.selectedSubJourneys.map(
		(j) => j?.refreshToken ?? "",
	);
	return journeyApiClient.formatNonApiUrl(currentTokens, ctx).href === url.href;
}

async function diagramDataFromTokens(
	tokens: string[],
	serverRequestData: ServerRequestData,
): Promise<DiagramData> {
	const journeysApiClient = apiClient("GET", "journey");
	const {
		content: { subJourneys, svgData, transferLocations },
	} = (await journeysApiClient.request(tokens, serverRequestData)).throwIfError();

	return Promise.resolve({
		columns: subJourneys.map((j) => ({
			journeys: [j],
			earlierRef: "",
			laterRef: "",
		})),
		tree: journeyNodesToPathGraph(subJourneys, 0),
		svgData,
		transferLocations,
		recommendedVias: [],
		isNew: Array.from({ length: subJourneys.length }, () => [false]),
	});
}

/**
 * Arranges journey nodes to a path graph such that the i-th node points to the (i+1)-th node
 * @param subJourneys the journeys to construct the graph from
 * @param depth current recursion depth
 * @returns the resulting path graph
 */
function journeyNodesToPathGraph(subJourneys: SubJourney[], depth: number): TreeNode[] {
	if (subJourneys.length === 0) {
		return [];
	}
	const node: TreeNode = {
		type: "journeyNode",
		columnIndex: depth,
		rowIndex: 0,
		timeData: {
			departure: subJourneys[0].departureTime?.time ?? new Date(0).toISOString(),
			arrival: subJourneys.at(-1)?.arrivalTime?.time ?? new Date(0).toISOString(),
		},
		children: journeyNodesToPathGraph(subJourneys.slice(1), depth + 1),
	};
	return [node];
}

/**
 * determines all sub-stops for an array of sub-journeys
 * @param diagramData the sub-journeys
 * @param lang
 * @returns the sub-stops with a key
 */
function getKeyedLocationsFromDiagramData(
	diagramData: DiagramData,
	lang: Locale,
): KeyedItem<ParsedLocation, number>[] {
	const columns = diagramData.columns;
	const locations = columns.map((column) => {
		const subJourney = column.journeys[0];
		const startLocation = getBlockStart(subJourney?.blocks[0]);
		if (startLocation === undefined) {
			error(404, m.error_not_found({ lang }), new VahrplanError("NOT_FOUND", lang));
		}
		return startLocation;
	});
	const lastLocation = getBlockEnd(columns?.at(-1)?.journeys.at(-1)?.blocks.at(-1));
	if (lastLocation === undefined) {
		error(404, m.error_not_found({ lang }), new VahrplanError("NOT_FOUND", lang));
	}
	locations.push(lastLocation);
	return locations.map((location) => {
		return { value: location, key: Math.random() };
	});
}

function formDataFromDiagramData(
	diagramData: DiagramData,
	{ profileConfig, lang }: ServerRequestData,
): DisplayedFormData {
	return {
		filters: defaultJourneysFilters,
		locations: getKeyedLocationsFromDiagramData(diagramData, lang),
		timeData: {
			type: "absolute",
			scrollDirection: "later",
			time: diagramData.columns[0]?.journeys[0]?.departureTime?.time ?? "",
		},
		geolocationDate: new Date(),
		profileConfig,
	};
}
