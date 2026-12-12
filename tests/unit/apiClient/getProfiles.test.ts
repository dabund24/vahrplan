import { test, vi } from "vitest";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { apiClientParseFormatTest, apiClientPlausibleTest } from "./testApiClientUtils";

vi.mock("$app/env", () => ({ browser: true }));

const route = "profiles";
const client = apiClient("GET", route);
let input: Parameters<(typeof client)["request"]>[0];

test(`GET ${route} api client parsing and formatting`, async () => {
	input = { lang: "de" };
	await apiClientParseFormatTest(client, input, {
		expectedPath: `/de/transitous/api/profiles`,
		params: {},
	});
});

test(`GET ${route} api client plausible`, async () => {
	input = { lang: "de" };
	await apiClientPlausibleTest(client, input, {
		goal: "GET /api/profiles",
		props: {},
	});
});
