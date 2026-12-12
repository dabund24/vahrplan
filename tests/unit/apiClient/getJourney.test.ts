import { test, vi } from "vitest";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { apiClientParseFormatTest, apiClientPlausibleTest } from "./testApiClientUtils";

vi.mock("$app/env", () => ({ browser: true }));

const route = "journey";
const client = apiClient("GET", route);
let input: Parameters<(typeof client)["request"]>[0];

test(`GET ${route} api client parsing and formatting`, async () => {
	input = ["@#$^&*()", "fjewghiue", "qwerty"];
	await apiClientParseFormatTest(client, input, {
		expectedPath: `/de/transitous/api/journey`,
		params: {},
	});
});

test(`GET ${route} api client plausible`, async () => {
	input = ["@#$^&*()", "jo;wew", "mgwol", "fjewghiue", "mf;qe", "qwerty"];

	await apiClientPlausibleTest(client, input, {
		goal: "GET /api/journey",
		props: { viaCount: 5 },
	});
});
