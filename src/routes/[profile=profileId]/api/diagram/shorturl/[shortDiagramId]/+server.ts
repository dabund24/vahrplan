import type { RequestHandler } from "./$types";
import { getDatabaseEntry } from "#lib/server/database.ts";
import { VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import type { ApiClient } from "#lib/api-client/ApiClient.ts";
import type { GetDiagramShortUrlApiClient } from "./getClient";
import { m } from "#lib/paraglide/messages.js";

type ResType =
	GetDiagramShortUrlApiClient extends ApiClient<infer _A, infer ResT, infer _B, infer _C>
		? ResT
		: never;

export const GET: RequestHandler = async function ({ url, params, route }) {
	const client = apiClient("GET", route.id);
	const { reqContent, lang } = client.parseRequest({ url, params });
	const diagramData = await getDatabaseEntry<ResType>("journeys", reqContent);
	if (diagramData === undefined) {
		// invalid token
		return client.formatResponse(
			VahrplanError.withMessage("NOT_FOUND", m.error_link_invalid({}, { locale: lang })),
		);
	}
	return client.formatResponse(new VahrplanSuccess(diagramData));
};
