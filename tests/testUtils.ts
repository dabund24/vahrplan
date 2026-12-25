import type { ProfileConfig } from "#lib/server/profiles/profile.ts";

export const exampleProfileConfig: ProfileConfig = {
	name: "Beispiel",
	id: "transitous",
	lang: "de",
	supportedLanguages: ["de"],
	products: {
		longDistanceExpress: {
			name: "InterCityExpress",
		},
		bus: {
			name: "Bus",
		},
	},
	options: {
		minTransferTime: {},
		bike: {},
		noReservation: {},
	},
};

export const exampleProfileConfig2: ProfileConfig = {
	name: "Beispiel2",
	id: "oebb",
	lang: "de",
	supportedLanguages: ["de"],
	products: {
		tram: {
			name: "Straßenbahn",
		},
		suburban: {
			name: "S-Bahn",
		},
	},
	options: {
		maxTransfers: {},
		accessible: {},
		noReservation: {},
	},
};
