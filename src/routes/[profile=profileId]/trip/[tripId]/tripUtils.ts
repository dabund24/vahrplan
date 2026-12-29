import type { Trip } from "#lib/types.ts";
import type { DisplayedJourney } from "#lib/state/diagramSession.svelte.ts";
import type { GetTripApiClient } from "../../api/trip/[tripId]/getClient";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { toast } from "#lib/state/toastStore.ts";
import { m } from "#lib/paraglide/messages.js";

export function tripToDisplayedJourney(trip: Trip): DisplayedJourney {
	const departureTime = trip.leg.departureData.time.departure;
	const arrivalTime = trip.leg.arrivalData.time.arrival;
	const scheduledDepartureTime = trip.leg.departureData.scheduledTime.departure;
	const scheduledArrivalTime = trip.leg.arrivalData.scheduledTime.arrival;
	return {
		departureTime: departureTime?.time,
		arrivalTime: arrivalTime?.time,
		blocks: [{ key: trip.leg.blockKey, value: [trip.leg] }],
		locations: [
			{ key: 0, value: trip.leg.departureData.location },
			{ key: 0, value: trip.leg.arrivalData.location },
		],
		selectedSubJourneys: [
			{
				blocks: [trip.leg],
				departureTime,
				arrivalTime,
				scheduledDepartureTime,
				scheduledArrivalTime,
				refreshToken: trip.leg.tripId,
			},
		],
		statuses: new Set(),
	};
}

export async function refreshTrip(
	tripId: string,
	highlightData: ReturnType<GetTripApiClient["parseRequestContent"]>["highlightData"],
): Promise<{ trip: Trip; displayedJourney: DisplayedJourney } | undefined> {
	const tripApiClient = apiClient("GET", "trip/[tripId]");
	const res = await tripApiClient.request({ tripId, highlightData });
	if (!res.isError) {
		toast(m.refreshed_journey_data(), "green");
		return { trip: res.content, displayedJourney: tripToDisplayedJourney(res.content) };
	}
	return undefined;
}
