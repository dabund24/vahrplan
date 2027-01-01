import type { Match, Place, PlanResponse } from "@motis-project/motis-client";
import { type MotisStation, isStationId, parseStationId } from "#lib/motisStation.ts";
import type { Locale } from "#lib/paraglide/runtime.js";
import { m } from "#lib/paraglide/messages.js";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { type VahrplanResult, VahrplanSuccess } from "#lib/VahrplanResult.ts";

const hintLifetimeMs = 5 * 60_000;
const maxHints = 256;

type Stops = { from: string; to: string };
type Plan = (stops: Stops) => Promise<VahrplanResult<PlanResponse>>;
type Lookup = (station: MotisStation) => Promise<VahrplanResult<Match[]>>;

// A valid id may have been reassigned. Compare the requested endpoints, not
// the boarding platforms, which may legitimately be different. A rename or
// a coordinate correction alone does not invalidate a working id.
function conflicts(station: MotisStation | undefined, place: Place): boolean {
	return (
		station !== undefined &&
		(place.stopId === undefined ||
			(station.name !== place.name &&
				(station.lat !== place.lat || station.lon !== place.lon)))
	);
}

function unavailable(station: MotisStation, lang: Locale): VahrplanError {
	return VahrplanError.withMessage(
		"NOT_FOUND",
		m.error_station_unavailable({ stop: station.name }, { locale: lang }),
	);
}

async function resolveStation(
	station: MotisStation,
	lookup: Lookup,
	lang: Locale,
): Promise<VahrplanResult<string>> {
	const result = await lookup(station);
	if (result.isError) {
		return result;
	}
	// MOTIS can return the same id more than once. A nearby stop, even
	// one with the same name, is not evidence of an id change.
	const ids = new Set(
		result.content
			.filter(
				(match) =>
					match.type === "STOP" &&
					match.name === station.name &&
					match.lat === station.lat &&
					match.lon === station.lon,
			)
			.map((match) => match.id),
	);
	const [id] = ids;
	return ids.size === 1 && id ? new VahrplanSuccess(id) : unavailable(station, lang);
}

/**
 * One resolver per MOTIS instance. Reuse verified repairs for pagination and
 * repeated searches. Every plan still checks the returned endpoints.
 */
export class MotisStationResolver {
	private readonly hints = new Map<string, { id: string; until: number }>();

	private currentId(token: string, station: MotisStation | undefined): string {
		if (!station) {
			return token;
		}
		const hint = this.hints.get(token);
		return hint && hint.until > Date.now() ? hint.id : station.id;
	}

	private remember(token: string, id: string): void {
		// Keep this process-local optimization small even after a large feed change.
		if (this.hints.size >= maxHints) {
			const [oldest] = this.hints.keys();
			this.hints.delete(oldest);
		}
		this.hints.set(token, { id, until: Date.now() + hintLifetimeMs });
	}

	/** Try the saved ids first. Only a missing or conflicting stop warrants one retry. */
	public async planJourney(
		stops: Stops,
		plan: Plan,
		lookup: Lookup,
		lang: Locale,
	): Promise<VahrplanResult<PlanResponse>> {
		const from = parseStationId(stops.from);
		const to = parseStationId(stops.to);
		if ((isStationId(stops.from) && !from) || (isStationId(stops.to) && !to)) {
			return new VahrplanError("HAFAS_INVALID_REQUEST", lang);
		}

		const ids = { from: this.currentId(stops.from, from), to: this.currentId(stops.to, to) };
		const first = await plan(ids);
		if (first.isError && first.type !== "HAFAS_NOT_FOUND") {
			return first;
		}

		// A 404 does not identify which end failed. On a successful response
		// only re-check the end that conflicts with the stored station.
		const checkFrom = first.isError || conflicts(from, first.content.from) ? from : undefined;
		const checkTo = first.isError || conflicts(to, first.content.to) ? to : undefined;
		const suspect = checkFrom ?? checkTo;
		if (!suspect) {
			return first;
		}
		if (checkFrom) {
			this.hints.delete(stops.from);
		}
		if (checkTo) {
			this.hints.delete(stops.to);
		}
		const [origin, destination] = await Promise.all([
			checkFrom ? resolveStation(checkFrom, lookup, lang) : new VahrplanSuccess(ids.from),
			checkTo ? resolveStation(checkTo, lookup, lang) : new VahrplanSuccess(ids.to),
		]);
		// A failed lookup takes priority over asking the user to reselect a stop.
		if (origin.isError && destination.isError && origin.type === "NOT_FOUND") {
			return destination;
		}
		if (origin.isError) {
			return origin;
		}
		if (destination.isError) {
			return destination;
		}
		if (origin.content === ids.from && destination.content === ids.to) {
			return first.isError ? first : unavailable(suspect, lang);
		}

		const retry = await plan({ from: origin.content, to: destination.content });
		if (retry.isError) {
			return retry;
		}
		if (from && conflicts(from, retry.content.from)) {
			return unavailable(from, lang);
		}
		if (to && conflicts(to, retry.content.to)) {
			return unavailable(to, lang);
		}
		if (checkFrom && origin.content !== checkFrom.id) {
			this.remember(stops.from, origin.content);
		}
		if (checkTo && destination.content !== checkTo.id) {
			this.remember(stops.to, destination.content);
		}
		return retry;
	}
}
