import { test, vi } from "vitest";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { apiClientParseFormatTest, apiClientPlausibleTest } from "./testApiClientUtils";

vi.mock("$app/env", () => ({ browser: true }));

const route = "diagram/shorturl";
const client = apiClient("PUT", route);
const input: Parameters<(typeof client)["request"]>[0] = {
	type: "journeys",
	value: {
		stops: ["12345", "Lorem Ip+um D*lor $it am€t"],
		timeData: {
			type: "absolute",
			time: new Date().toISOString(),
			scrollDirection: "later",
		},
		filters: {
			products: {
				longDistanceExpress: true,
				longDistance: false,
				regionalExpress: true,
				regional: false,
				suburban: true,
				subway: false,
				tram: true,
				coach: true,
				bus: false,
				taxi: true,
				ferry: false,
			},
			options: {
				bike: false,
				accessible: true,
				noReservation: true,
				minTransferTime: 10,
				maxTransfers: 4,
			},
		},
		selections: [null, [{ scheduledDeparture: "a", name: "b", scheduledArrival: "c" }]],
	},
	expirationDate: 69420,
};

test(`PUT ${route} api client parsing and formatting`, async () => {
	await apiClientParseFormatTest(client, input, {
		expectedPath: `/de/transitous/api/diagram/shorturl`,
		params: {},
	});
});

test(`PUT ${route} api client plausible`, async () => {
	await apiClientPlausibleTest(client, input, {
		goal: "PUT /api/diagram/shorturl",
		props: {},
	});
});
