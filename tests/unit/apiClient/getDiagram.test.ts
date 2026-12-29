import { expect, test, vi } from "vitest";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { apiClientParseFormatTest, apiClientPlausibleTest } from "./testApiClientUtils";
import { exampleProfileConfig } from "../../testUtils";

vi.mock("$app/env", () => ({ browser: true }));

const route = "diagram";
const client = apiClient("GET", route);
const input: Parameters<(typeof client)["request"]>[0] = {
	stops: ["12345", "Lorem Ip+um D*lor $it am€t"],
	timeData: {
		type: "absolute",
		time: new Date().toISOString(),
		scrollDirection: "later",
	},
	filters: {
		products: {
			longDistanceExpress: true, // note: longDistanceExpress is true
			longDistance: false,
			regionalExpress: true,
			regional: false,
			suburban: true,
			subway: false,
			tram: true,
			coach: true,
			bus: false, // note: bus is false
			taxi: true,
			ferry: false,
		},
		options: {
			bike: false, // note: bike is false
			accessible: true,
			noReservation: true,
			minTransferTime: 10, // note: minTransferTime is set
			maxTransfers: 4,
		},
	},
	selections: [],
};

/** filters after parsing; filters not in the profile config get their default value */
const expectedFilters: (typeof input)["filters"] = {
	products: {
		longDistanceExpress: true, // note: longDistanceExpress is true
		longDistance: false,
		regionalExpress: false, // default value, since not in config
		regional: false,
		suburban: false,
		subway: false,
		tram: false, // default value, since not in config
		coach: false, // default value, since not in config
		bus: false, // note: bus is false
		taxi: false, // default value, since not in config
		ferry: false,
	},
	options: {
		bike: false, // note: bike is false
		accessible: false, // default value, since not in config
		noReservation: true,
		minTransferTime: 10, // note: minTransferTime is set
		maxTransfers: -1, // default value, since not in config
	},
};

test(`GET ${route} api client parsing and formatting`, async () => {
	await apiClientParseFormatTest(
		client,
		input,
		{
			expectedPath: "/de/transitous/api/diagram",
			params: {},
		},
		{ ...input, filters: expectedFilters },
	);
});

test(`GET ${route} api client plausible`, async () => {
	await apiClientPlausibleTest(client, input, {
		goal: "GET /api/diagram",
		props: { viaCount: 0 },
	});
});

const inputWithSelections: Parameters<(typeof client)["request"]>[0] = {
	...input,
	stops: ["1", "2", "3", "4"],
	selections: [
		[
			{
				scheduledDeparture: "2026-12-29T10:00:00+01:00",
				name: "ICE 1~2;3%20",
				scheduledArrival: "2026-12-29T11:00:00+01:00",
			},
			{
				scheduledDeparture: "2026-12-29T11:10:00+01:00",
				name: "",
				scheduledArrival: "2026-12-29T11:30:00+01:00",
			},
		],
		null,
		[],
	],
};

test(`GET ${route} api client parsing and formatting with selections`, async () => {
	await apiClientParseFormatTest(
		client,
		inputWithSelections,
		{ expectedPath: "/de/transitous/api/diagram", params: {} },
		{
			...inputWithSelections,
			filters: expectedFilters,
		},
	);
});

test(`GET ${route} api client ignores selections not fitting the stops`, () => {
	const nonApiUrl = client.formatNonApiUrl(inputWithSelections, {
		profileConfig: exampleProfileConfig,
		origin: "http://localhost",
	});
	nonApiUrl.searchParams.delete("selections[]");
	nonApiUrl.searchParams.append("selections[]", "-");
	expect(
		client.parseNonApiUrl(nonApiUrl, { profileConfig: exampleProfileConfig }).reqContent
			.selections,
	).toEqual([]);
});
