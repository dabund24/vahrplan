import { test, vi } from "vitest";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { apiClientParseFormatTest, apiClientPlausibleTest } from "./testApiClientUtils";

vi.mock("$app/env", () => ({ browser: true }));

const route = "locations/[name]";
const client = apiClient("GET", route);
let input: Parameters<(typeof client)["request"]>[0];

test(`GET ${route} api client parsing and formatting`, async () => {
	input = "Nordpol";
	await apiClientParseFormatTest(client, input, {
		expectedPath: `/de/transitous/api/locations/${input}`,
		params: { name: input },
	});
});

test(`GET ${route} api client plausible`, async () => {
	input = "Das Haus vom Nikolaus";
	await apiClientPlausibleTest(client, input, {
		goal: "GET /api/locations/[name]",
		props: {},
	});
});
