import { expect, test, vi } from "vitest";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { apiClientParseFormatTest, apiClientPlausibleTest } from "./testApiClientUtils";
import { exampleProfileConfig } from "../../testUtils";

vi.mock("$app/env", () => ({ browser: true }));

const route = "journey/shorturl/[shortJourneyId]";
const client = apiClient("GET", route);
let input: Parameters<(typeof client)["request"]>[0];

test(`GET ${route} api client parsing and formatting`, async () => {
	input = "knjgnaekgnaw";
	await apiClientParseFormatTest(client, input, {
		expectedPath: `/de/transitous/api/journey/shorturl/${input}`,
		params: { shortJourneyId: input },
	});
});

test(`GET ${route} api client non-api url formatting`, () => {
	input = "knjgnaekgnaw";
	const url = client.formatNonApiUrl(input, {
		profileConfig: exampleProfileConfig,
		origin: "https://example.org",
	});
	expect(url.pathname).toEqual("/de/transitous/journey/shorturl/knjgnaekgnaw");
	expect(url.origin).toEqual("https://example.org");
	expect(client.formatNonApiHref(input, { profileConfig: exampleProfileConfig })).toEqual(
		"/de/transitous/journey/shorturl/knjgnaekgnaw",
	);
});

test(`GET ${route} api client non-api url parsing`, () => {
	const url = new URL("http://localhost/journey/shorturl/knjgnaekgnaw");
	const id = client.parseNonApiUrl(url, { profileConfig: exampleProfileConfig });
	expect(id.reqContent).toEqual("knjgnaekgnaw");
});

test(`GET ${route} api client plausible`, async () => {
	input = "fkjewfenjsg";
	await apiClientPlausibleTest(client, input, {
		goal: "GET /api/journey/shorturl/[shortJourneyId]",
		props: {},
	});
});
