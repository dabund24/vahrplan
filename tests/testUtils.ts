import type { ProfileConfig } from "#lib/server/profiles/profile.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

export const exampleProfileConfig: ProfileConfig = {
	name: "Beispiel" as LocalizedString,
	id: "transitous",
	lang: "de",
	supportedLanguages: ["de"],
	products: {
		longDistanceExpress: {
			name: "InterCityExpress" as LocalizedString,
		},
		bus: {
			name: "Bus" as LocalizedString,
		},
	},
	options: {
		minTransferTime: {},
		bike: {},
		noReservation: {},
	},
};

export const exampleProfileConfig2: ProfileConfig = {
	name: "Beispiel2" as LocalizedString,
	id: "oebb",
	lang: "de",
	supportedLanguages: ["de"],
	products: {
		tram: {
			name: "Straßenbahn" as LocalizedString,
		},
		suburban: {
			name: "S-Bahn" as LocalizedString,
		},
	},
	options: {
		maxTransfers: {},
		accessible: {},
		noReservation: {},
	},
};
