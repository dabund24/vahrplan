import type { ParsedLocation } from "#lib/types.ts";

// Keep the last known MOTIS id for the common case. The name and coordinates
// let us look up the same stop again if a timetable update invalidates that id.
export type MotisStation = {
	id: string;
	name: string;
	lat: number;
	lon: number;
};

const prefix = "station:v1:";

export function isStationId(id: string): boolean {
	return id.startsWith("station:");
}

function isValidStation(station: Partial<MotisStation>): station is MotisStation {
	return (
		typeof station.id === "string" &&
		station.id.length > 0 &&
		!isStationId(station.id) &&
		!station.id.startsWith("{") &&
		typeof station.name === "string" &&
		station.name.length > 0 &&
		typeof station.lat === "number" &&
		Math.abs(station.lat) <= 90 &&
		typeof station.lon === "number" &&
		Math.abs(station.lon) <= 180
	);
}

/** Also accepts previously saved locations, including ones without coordinates. */
export function withStationId(location: ParsedLocation): ParsedLocation {
	const { id, name, type, position } = location;
	if (type !== "station" || isStationId(id)) {
		return location;
	}
	const station = { id, name, lat: position?.lat, lon: position?.lng };
	if (!isValidStation(station)) {
		return location;
	}
	return { ...location, id: prefix + JSON.stringify(station) };
}

/** Unknown versions and malformed station ids must never be forwarded as MOTIS stop ids. */
export function parseStationId(id: string): MotisStation | undefined {
	if (!id.startsWith(prefix)) {
		return undefined;
	}
	try {
		const station = JSON.parse(id.slice(prefix.length)) as Partial<MotisStation> | null;
		return station !== null && isValidStation(station) ? station : undefined;
	} catch {
		return undefined;
	}
}
