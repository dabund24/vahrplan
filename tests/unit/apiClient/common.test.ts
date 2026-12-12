import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { json } from "@sveltejs/kit";
import { expect, test, vi } from "vitest";
import { VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { exampleProfileConfig } from "../../testUtils";
import { DEFAULT_LOCALE } from "#lib/constants.ts";

test("api client success", async () => {
	const client = apiClient("GET", "journey/shorturl/[shortJourneyId]");
	const input = "station";
	const response = ["journeyId"];

	global.location = { origin: "http://localhost" } as Location;
	global.fetch = vi.fn(async (_request: RequestInfo | URL, _?: RequestInit) => {
		return Promise.resolve(Response.json(new VahrplanSuccess(response)));
	});

	const result = await client.request(input, {
		profileConfig: exampleProfileConfig,
		lang: "de",
		fetchFn: fetch,
	});

	expect(fetch).toHaveBeenCalledOnce();
	expect(result.isError).toBe(false);
	expect((result as VahrplanSuccess<string[]>).content).toEqual(response);
});

test("api client error", async () => {
	const client = apiClient("GET", "journey/shorturl/[shortJourneyId]");

	const input = "station";
	const error = new VahrplanError("ERROR", DEFAULT_LOCALE);

	global.location = { origin: "http://localhost" } as Location;
	global.fetch = vi.fn(async (_request: RequestInfo | URL, _?: RequestInit) =>
		Promise.resolve(Response.json(error)),
	);

	const result = await client.request(input, {
		profileConfig: exampleProfileConfig,
		lang: "de",
		fetchFn: fetch,
	});

	expect(fetch).toHaveBeenCalledOnce();
	expect({ ...result }).toEqual({ ...error });
});
