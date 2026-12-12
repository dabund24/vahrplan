import type {
	BlockSvgData,
	SubJourneySvgData,
	SvgData,
	SvgPosition,
} from "#lib/server/svgData/svgData.server.ts";
import { dateToShortString, timeToString } from "#lib/util.ts";
import { MINUTE_IN_MS } from "#lib/constants.ts";

export function svgJourneyToPolylinePoints(
	journey: SubJourneySvgData,
	minTime: number,
	columnIndex: number,
): string {
	const journeyStartPoint = formatSvgPoint(journey.blocks[0].start, columnIndex, minTime);
	return journey.blocks.reduce((acc, block) => {
		const stopoverString = svgStopoversToPolylinePoints(block, columnIndex, minTime);
		const blockEndPoint = formatSvgPoint(block.end, columnIndex, minTime);
		return `${acc} ${stopoverString} ${blockEndPoint}`;
	}, journeyStartPoint);
}

export function svgBlockToPolylinePoints(
	block: BlockSvgData,
	columnIndex: number,
	minTime: number,
): string {
	const blockStartPoint = formatSvgPoint(block.start, columnIndex, minTime);
	const stopoverString = svgStopoversToPolylinePoints(block, columnIndex, minTime);
	const blockEndPoint = formatSvgPoint(block.end, columnIndex, minTime);
	return `${blockStartPoint} ${stopoverString} ${blockEndPoint}`;
}

function svgStopoversToPolylinePoints(
	block: BlockSvgData,
	columnIndex: number,
	minTime: number,
): string {
	if (block.type !== "leg") {
		return "";
	}

	return block.transferableStopovers.reduce((acc, stopoverData) => {
		const startPoint = formatSvgPoint(stopoverData.start, columnIndex, minTime);
		const endPoint = formatSvgPoint(stopoverData.end, columnIndex, minTime);
		return `${acc} ${startPoint} ${endPoint}`;
	}, "");
}

export function formatSvgPoint([x, y]: SvgPosition, columnIndex: number, minTime: number): string {
	return `${x + columnIndex},${y - minTime}`;
}

export type TimeMark = {
	content: string;
	newDateContent?: string;
	yCoordinate: number;
	topInsetPercent: number;
};

export function* timeMarkIt(
	timeMarksData: SvgData["timeMarksData"],
	minTime: number,
	maxTime: number,
): Generator<TimeMark> {
	// time marks earlier than `firstTimeMark`
	for (let t = timeMarksData.firstTimeMark; t >= minTime; t -= timeMarksData.timeMarkInterval) {
		yield formatTimeMark(t, minTime, maxTime);
	}

	// time marks later than `firstTimeMark`
	for (
		let t = timeMarksData.firstTimeMark + timeMarksData.timeMarkInterval;
		t <= maxTime;
		t += timeMarksData.timeMarkInterval
	) {
		yield formatTimeMark(t, minTime, maxTime);
	}
}

function formatTimeMark(t: number, minTime: number, maxTime: number): TimeMark {
	const timeStamp = t * MINUTE_IN_MS;
	const content = timeToString(timeStamp);
	const date = new Date(timeStamp);
	const newDateContent =
		date.getMinutes() === 0 && date.getHours() === 0 ? dateToShortString(timeStamp) : undefined;
	const yCoordinate = t - minTime;
	const yRange = maxTime - minTime;
	const topInsetPercent = (100 * yCoordinate) / yRange;
	return { content, newDateContent, yCoordinate, topInsetPercent };
}

/**
 * Compute if some, and if some, what initial date should be displayed above the svg diagram
 *
 * @param minMarkTime earliest possible time mark
 * @param displayedFormDate date selected in the main form
 * @param timeMarks time marks
 */
export function computeDisplayedInitialDate(
	minMarkTime: number,
	displayedFormDate: string | undefined,
	timeMarks: TimeMark[],
): string | undefined {
	const minDate = new Date(minMarkTime * MINUTE_IN_MS);
	if (
		displayedFormDate === undefined ||
		minDate.getDate() === new Date(displayedFormDate).getDate() ||
		timeMarks.at(0)?.newDateContent !== undefined
	) {
		return undefined;
	}
	return dateToShortString(minMarkTime * MINUTE_IN_MS);
}
