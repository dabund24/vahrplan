import { expect, test, vi } from "vitest";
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

test("reopening a station can bypass cached suggestions without changing later searches", async () => {
	const modes: RequestCache[] = [];
	vi.stubGlobal("location", { origin: "http://localhost" });
	vi.stubGlobal("plausible", undefined);
	vi.stubGlobal("fetch", (request: Request) => {
		modes.push(request.cache);
		return Promise.resolve(Response.json({ isError: false, content: [] }));
	});
	try {
		await client.request("Nordpol", undefined, { cache: "reload" });
		await client.request("Nordpol");
		expect(modes).toEqual(["reload", "default"]);
	} finally {
		vi.unstubAllGlobals();
	}
});
