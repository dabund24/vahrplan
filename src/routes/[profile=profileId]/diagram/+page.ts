import type { PageLoad } from "./$types";
import type { Ctx, KeyedItem, ParsedLocation } from "#lib/types.ts";
import { browser } from "$app/env";
import { redirect } from "@sveltejs/kit";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { getDisplayedFormData, type DisplayedFormData } from "#lib/state/diagramSession.svelte.ts";
import type { GetDiagramApiClient } from "../api/diagram/getClient";
import { VahrplanError } from "#lib/VahrplanError.ts";
import type { ServerRequestData } from "#lib/api-client/ApiClient.ts";
import { m } from "#lib/paraglide/messages.js";

const diagramApiClient = apiClient("GET", "diagram");

type DiagramRequestData = Parameters<GetDiagramApiClient["formatNonApiUrl"]>[0];

export const load: PageLoad = async ({ url, fetch, parent }) => {
	if (url.searchParams.size === 0) {
		redirect(303, "/");
	}
	const { profileConfig, lang } = await parent();

	const { reqContent } = diagramApiClient.parseNonApiUrl(url, { profileConfig });

	if (browser && formDataMatchesRequest(reqContent, getDisplayedFormData(), { profileConfig })) {
		// no need to re-fetch the diagram, displayed diagram is already correct.
		return { formData: undefined, selections: undefined };
	}

	const formData = await diagramRequestDataToFormData(reqContent, {
		fetchFn: fetch,
		lang,
		profileConfig,
	});
	return {
		formData,
		selections: reqContent.selections,
	};
};

/**
 * checks if the passed form data describes the same search as the passed request, ignoring selections
 * @param reqContent
 * @param formData
 * @param ctx
 */
function formDataMatchesRequest(
	reqContent: DiagramRequestData,
	formData: DisplayedFormData | undefined,
	ctx: Pick<Ctx, "profileConfig">,
): boolean {
	if (formData === undefined) {
		return false;
	}

	return (
		diagramApiClient.formatNonApiHref(diagramApiClient.formDataToRequestData(formData), ctx) ===
		diagramApiClient.formatNonApiHref({ ...reqContent, selections: [] }, ctx)
	);
}

async function diagramRequestDataToFormData(
	diagramRequestData: DiagramRequestData,
	serverRequestData: ServerRequestData,
): Promise<DisplayedFormData> {
	const locationApiClient = apiClient("GET", "location/[locationId]");
	const stopObjects: KeyedItem<ParsedLocation, number>[] = await Promise.all(
		diagramRequestData.stops.map(async (stopQuery) => {
			const location = (
				await locationApiClient.request(stopQuery, serverRequestData)
			).throwIfError();
			return {
				key: Math.random(),
				value: location.content,
			};
		}),
	);

	if (stopObjects.length < 2) {
		return VahrplanError.withMessage(
			"HAFAS_INVALID_REQUEST",
			m.error_less_than_2_stops_specified({}, { locale: serverRequestData.lang }),
		).throwIfError();
	}

	return {
		locations: stopObjects,
		timeData: diagramRequestData.timeData,
		filters: diagramRequestData.filters,
		geolocationDate: new Date(),
		profileConfig: serverRequestData.profileConfig,
	};
}
