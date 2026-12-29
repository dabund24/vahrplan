import type { Ctx, KeylessDatabaseEntry } from "#lib/types.ts";
import { toast } from "#lib/state/toastStore.ts";
import type { DisplayedJourney, SelectedData } from "#lib/state/diagramSession.svelte.ts";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { m } from "#lib/paraglide/messages.js";
import { downloadFile, sharePlainText, shareUrl } from "#lib/share/share.ts";
import { journeyToIcs } from "./icsExporter.ts";
import { isDefined } from "#lib/util.ts";
import { journeyToPlainText } from "./plainTextExporter.ts";
import { page } from "$app/state";

/**
 * shares a journey if no sub-journey is unselected and shows the share dialog if supported.
 * Generates a short url if enabled in the settings.
 */
export async function shareJourney(
	{
		displayedJourney,
		selectedData,
	}: { displayedJourney: DisplayedJourney; selectedData: SelectedData },
	options: {
		shareType: "url" | "plainText" | "calendarJourney" | "calendarLegs";
		isGenerateShortUrl: boolean;
	},
): Promise<void> {
	const selectedSubJourneys = displayedJourney.selectedSubJourneys;
	if (
		selectedSubJourneys.length === 0 ||
		!selectedSubJourneys.every(isDefined) ||
		!selectedData.isFullJourneySelected
	) {
		return;
	}

	const tokens = selectedSubJourneys.map((subJourney) => subJourney?.refreshToken ?? "");
	const journeyDeparture = displayedJourney?.scheduledDepartureTime ?? new Date(0).toISOString();

	const profileConfig = page.data.profileConfig;
	let url: string | undefined;
	if (options.isGenerateShortUrl) {
		url = (await generateJourneyShortUrl(tokens, journeyDeparture, { profileConfig }))?.href;
	}
	url ??= apiClient("GET", "journey").formatNonApiUrl(tokens, {
		profileConfig,
		origin: location.origin,
	}).href;

	switch (options.shareType) {
		case "url":
			return shareUrl(document.title, url);
		case "calendarJourney": {
			const file = journeyToIcs({ ...displayedJourney, selectedSubJourneys, url }, "journey");
			return downloadFile(file);
		}
		case "calendarLegs": {
			const file = journeyToIcs({ ...displayedJourney, selectedSubJourneys, url }, "legs");
			return downloadFile(file);
		}
		case "plainText": {
			const text = journeyToPlainText(displayedJourney, url);
			return sharePlainText(text);
		}
	}
}

/**
 * generates a short url for a given journey
 * @param tokens
 * @param departure
 * @param ctx
 */
async function generateJourneyShortUrl(
	tokens: string[],
	departure: string,
	ctx: Pick<Ctx, "profileConfig">,
): Promise<URL | undefined> {
	const keylessDatabaseEntry: KeylessDatabaseEntry<string[]> = {
		type: "journey",
		value: tokens,
		expirationDate: new Date(departure).getTime() + 604_800_000, // 7 days
	};

	const response = await apiClient("PUT", "journey/shorturl").request(keylessDatabaseEntry);
	if (response.isError) {
		toast(m.short_url_generation_failed(), "red");
		return;
	}
	return apiClient("GET", "journey/shorturl/[shortJourneyId]").formatNonApiUrl(response.content, {
		...ctx,
		origin: location.origin,
	});
}
