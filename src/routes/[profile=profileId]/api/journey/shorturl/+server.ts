import type { RequestHandler } from "./$types";
import { generateHashedDatabaseEntry, setDatabaseEntry } from "#lib/server/database.ts";
import { VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";

export const PUT: RequestHandler = async function (reqEvent) {
	const client = apiClient("PUT", reqEvent.route.id);
	const { reqContent } = client.parseRequest(reqEvent);
	const entryData = generateHashedDatabaseEntry(await reqContent);
	await setDatabaseEntry(entryData);
	return client.formatResponse(new VahrplanSuccess(entryData.key));
};
