import { m } from "#lib/paraglide/messages.js";
import type { LegBlock } from "#lib/types.ts";
import { timeToString } from "#lib/util.ts";
import type { DisplayedJourney } from "#lib/state/diagramSession.svelte.ts";
import { page } from "$app/state";

export function journeyToPlainText(journey: DisplayedJourney, url: string): string {
	const header = [
		`${journey.locations[0].value.name} → ${journey.locations.at(-1)?.value.name}`,
		new Date(journey.scheduledDepartureTime ?? "").toLocaleDateString(page.data.lang, {
			day: "numeric",
			month: "numeric",
			year: "numeric",
		}),
	].join("\n");

	const legs = journey.blocks
		.flatMap(({ value }) => value)
		.filter((block) => block.type === "leg");
	const body = legs.map(legToPlainText).join("\n\n");

	const footer = [`${m.diagram_view_journey()}:`, url].join("\n");

	return [header, body, footer].join("\n\n");
}

export function legToPlainText(leg: LegBlock): string {
	return [
		leg.name,
		`${m.journey_share_to()} ${leg.direction}`,
		`${m.journey_share_departing()} ${timeToString(leg.departureData.time.departure?.time)} ${formatLocationPlatform(leg.departureData.location.name, leg.departureData.platformData?.platform)}`,
		`${m.journey_share_arriving()} ${timeToString(leg.arrivalData.time.arrival?.time)} ${formatLocationPlatform(leg.arrivalData.location.name, leg.arrivalData.platformData?.platform)}`,
	].join("\n");
}

function formatLocationPlatform(locationName: string, platform: string | undefined): string {
	if (platform === undefined) {
		return locationName;
	}
	return `${locationName}, ${m.journey_share_platform()} ${platform}`;
}
