import type { Ctx, JourneysFilters, RelativeTimeType, SubJourney, TimeData } from "#lib/types.ts";
import { type JourneyNodesWithRefs } from "#lib/server/journey-data/JourneyDataService.ts";
import { type VahrplanResult, VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { DIAGRAM_COLUMN_MAX_REQUESTS, MAX_DATE } from "#lib/constants.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { dateDifference } from "#lib/util.ts";
import { m } from "#lib/paraglide/messages.js";
import { postprocessSubJourney } from "#lib/server/postprocessSubJourney.ts";

type RequestData = {
	fromTo: { from: string; to: string };
	timeData: TimeData;
	filters: JourneysFilters;
};

export async function fetchJourneys(
	stops: string[],
	{ timeStart, filters }: { timeStart: TimeData[] | TimeData; filters: JourneysFilters },
	ctx: Pick<Ctx, "dataService" | "lang">,
): Promise<VahrplanResult<JourneyNodesWithRefs[]>> {
	const scrollDirection = (Array.isArray(timeStart) ? timeStart[0] : timeStart).scrollDirection;

	const isReverseOrder = scrollDirection === "earlier";

	const result: JourneyNodesWithRefs[] = [];

	let nextColumnTimeLimit = new Date(isReverseOrder ? MAX_DATE : 0).toISOString();

	const indexStart = isReverseOrder ? stops.length - 2 : 0;
	const indexStep = isReverseOrder ? -1 : 1;

	let nextColumnStart = Array.isArray(timeStart) ? timeStart[indexStart] : timeStart;

	for (let i = indexStart; isReverseOrder ? i >= 0 : i < stops.length - 1; i += indexStep) {
		const from = stops[i];
		const to = stops[i + 1];
		const column = await fetchUntil(
			{ fromTo: { from, to }, timeData: nextColumnStart, filters },
			nextColumnTimeLimit,
			ctx,
		);
		if (column.isError) {
			return column;
		}
		if (column.content.journeys.length === 0) {
			const errMessage = m.error_no_connections_found_from_m_to_n({ m: i + 1, n: i + 2 });
			return VahrplanError.withMessage("NOT_FOUND", errMessage);
		}
		column.content.journeys = column.content.journeys.map((j) =>
			postprocessSubJourney(j, { isFirst: i === 0, isLast: i === stops.length - 2 }),
		);
		result[i] = column.content;

		if (Array.isArray(timeStart)) {
			nextColumnStart = timeStart[i + indexStep];
		} else {
			nextColumnStart = {
				type: "absolute",
				scrollDirection,
				time: determineNextCoulumnStart(column.content.journeys, scrollDirection),
			};
		}
		nextColumnTimeLimit = determineNextColumnTimeLimit(
			column.content.journeys,
			scrollDirection,
		);
	}

	return new VahrplanSuccess(result);
}

function determineNextColumnTimeLimit(
	subJourneys: SubJourney[],
	scrollDirection: RelativeTimeType,
): string {
	if (scrollDirection === "later") {
		return subJourneys.at(-1)?.arrivalTime?.time ?? "";
	}
	return subJourneys.at(0)?.departureTime?.time ?? "";
}

function determineNextCoulumnStart(
	subJourneys: SubJourney[],
	scrollDirection: RelativeTimeType,
): string {
	if (scrollDirection === "later") {
		return subJourneys.at(0)?.arrivalTime?.time ?? "";
	}
	return subJourneys.at(-1)?.departureTime?.time ?? "";
}

async function fetchUntil(
	{ fromTo, timeData, filters }: RequestData,
	timeLimit: string,
	{ dataService, lang }: Pick<Ctx, "dataService" | "lang">,
): Promise<VahrplanResult<JourneyNodesWithRefs>> {
	const reverseScrollDirection: RelativeTimeType =
		timeData.scrollDirection === "earlier" ? "later" : "earlier";
	let remainingSearches = DIAGRAM_COLUMN_MAX_REQUESTS - 1;
	const result: JourneyNodesWithRefs = { journeys: [], earlierRef: "", laterRef: "" };

	do {
		const j = await dataService.journeys(fromTo, { timeData, filters }, { lang });
		if (j.isError) {
			return j;
		}

		// update result refs
		if (result[`${reverseScrollDirection}Ref`] === "") {
			result[`${reverseScrollDirection}Ref`] = j.content[`${reverseScrollDirection}Ref`];
		}
		result[`${timeData.scrollDirection}Ref`] = j.content[`${timeData.scrollDirection}Ref`];

		// update request data
		timeData = {
			type: "relative",
			scrollDirection: timeData.scrollDirection,
			time: j.content[`${timeData.scrollDirection}Ref`],
		};

		// update result
		result.journeys.push(...j.content.journeys);
	} while (
		!journeysExceedLimit[timeData.scrollDirection](result.journeys, timeLimit) &&
		remainingSearches-- > 0 &&
		timeData.time !== ""
	);

	// sort by departure time and use arrival time as tiebreaker
	result.journeys.sort((a, b) => {
		const departureDiff = dateDifference(b.departureTime?.time, a.departureTime?.time);
		if (departureDiff !== undefined && departureDiff !== 0) {
			return departureDiff;
		}
		return dateDifference(b.arrivalTime?.time, a.arrivalTime?.time) ?? 0;
	});

	return new VahrplanSuccess(result);
}

/**
 * determine whether given nodes exceed a given limit.
 * Two functions are available:
 * - `departure` compares the limit with the first departure of the given nodes
 * - `arrival` compares the limit with the last arrival of the given nodes
 */
const journeysExceedLimit: Record<
	RelativeTimeType,
	(subJourneys: SubJourney[], time: string) => boolean
> = {
	later: (journeys, time) =>
		new Date(journeys.at(-1)?.departureTime?.time ?? MAX_DATE).getTime() >
		new Date(time).getTime(),
	earlier: (journeys, time) =>
		new Date(journeys.at(0)?.arrivalTime?.time ?? 0).getTime() < new Date(time).getTime(),
};
