import type { RequestHandler } from "./$types";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { journeyDataService } from "#lib/server/profiles/profileRegistry.ts";
import type { ParsedLocation } from "#lib/types.ts";
import { VahrplanSuccess } from "#lib/VahrplanResult.ts";

export const GET: RequestHandler = async ({ url, route, params }) => {
	const client = apiClient("GET", route.id);
	const { lang, profile, reqContent } = client.parseRequest({ url, params });
	const dataService = journeyDataService(profile, lang);
	const result = await dataService.locations(reqContent, { lang });
	if (result.isError) {
		return client.formatResponse(result);
	}
	const postprocessedLocations = postprocessLocations(reqContent, result.content);
	return client.formatResponse(new VahrplanSuccess(postprocessedLocations));
};

function postprocessLocations(req: string, locations: ParsedLocation[]): ParsedLocation[] {
	const firstMatchingStationIndex = locations.findIndex(
		({ type, name }) => type === "station" && name.toLowerCase().startsWith(req.toLowerCase()),
	);
	if (firstMatchingStationIndex === -1) {
		return locations;
	}

	return [
		locations[firstMatchingStationIndex],
		...locations.slice(0, firstMatchingStationIndex),
		...locations.slice(firstMatchingStationIndex + 1),
	];
}
