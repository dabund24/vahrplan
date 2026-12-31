import type { KeylessDatabaseEntry } from "#lib/types.ts";
import { getSelectionKeys, type DisplayedFormData } from "#lib/state/diagramSession.svelte.ts";
import { toast } from "#lib/state/toastStore.ts";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { page } from "$app/state";
import { deLocalizeHref } from "#lib/paraglide/runtime.js";
import { m } from "#lib/paraglide/messages.js";
import { shareUrl } from "#lib/share/share.ts";

/**
 * shares a diagram and shows the share dialog if supported.
 * Generates a short url if enabled in the settings.
 */
export async function shareDiagram(
	formData: DisplayedFormData | undefined,
	isGenerateShortUrl: boolean,
	isShareWithSelection: boolean,
): Promise<void> {
	if (formData === undefined) {
		return;
	}

	let urlHref: string | undefined;
	if (isGenerateShortUrl) {
		urlHref = (await generateDiagramShortUrl(formData, isShareWithSelection))?.href;
	}

	const diagramApiClient = apiClient("GET", "diagram");
	urlHref ??= diagramApiClient.formatNonApiUrl(
		diagramApiClient.formDataToRequestData(
			formData,
			isShareWithSelection ? getSelectionKeys() : undefined,
		),
		{
			profileConfig: page.data.profileConfig,
			origin: location.origin,
		},
	).href;

	urlHref = deLocalizeHref(urlHref);

	void shareUrl(document.title, urlHref);
}

/**
 * generates a short url for a diagram from the given form data
 */
async function generateDiagramShortUrl(
	formData: DisplayedFormData,
	isShareWithSelection: boolean,
): Promise<URL | undefined> {
	const profileConfig = page.data.profileConfig;
	const diagramRequestData = apiClient("GET", "diagram").formDataToRequestData(
		formData,
		isShareWithSelection ? getSelectionKeys() : undefined,
	);

	const keylessDatabaseEntry: KeylessDatabaseEntry<typeof diagramRequestData> = {
		type: "journeys",
		value: diagramRequestData,
		expirationDate: new Date(formData.timeData.time).getTime() + 604_800_000, // 7 days
	};

	const response = await apiClient("PUT", "diagram/shorturl").request(keylessDatabaseEntry);
	if (response.isError) {
		toast(m.short_url_generation_failed(), "red");
		return undefined;
	}

	return apiClient("GET", "diagram/shorturl/[shortDiagramId]").formatNonApiUrl(response.content, {
		profileConfig,
		origin: location.origin,
	});
}
