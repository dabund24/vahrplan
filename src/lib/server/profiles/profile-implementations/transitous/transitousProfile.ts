import { Profile } from "#lib/server/profiles/profile.ts";
import {
	MotisDataService,
	type MotisOptionId,
} from "#lib/server/journey-data/motis/MotisDataService.ts";
import { TransitousLineShapeParser } from "#lib/server/profiles/profile-implementations/transitous/TransitousLineShapeParser.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

export class TransitousProfile extends Profile<
	"transitous",
	| "longDistanceExpress"
	| "longDistance"
	| "regionalExpress"
	| "regional"
	| "suburban"
	| "subway"
	| "coach"
	| "tram"
	| "bus"
	| "taxi"
	| "ferry",
	MotisOptionId
> {
	static readonly operatorNames = {
		db: ["DB Fernverkehr AG", "Deutsche Bahn AG"],
		oebb: ["OEBB Personenverkehr AG Kundenservice", "Österreichische Bundesbahnen"],
		sbb: ["Schweizerische Bundesbahnen SBB", "SBB"],
		ns: ["NS Int"],
		westbahn: ["WESTbahn Management GmbH"],
	};

	protected override readonly id = "transitous" as const;
	protected override readonly name = {
		de: "Weltweit" as LocalizedString,
		en: "Worldwide" as LocalizedString,
	};
	protected override readonly infoLink = {
		name: {
			de: "Über die Datenquelle" as LocalizedString,
			en: "About this data source" as LocalizedString,
		},
		url: "https://transitous.org/sources/",
	};
	protected override readonly supportedLanguages = ["de", "en"] as const satisfies string[];
	protected override readonly fallbackLanguage = "en";
	protected override readonly products = {
		longDistanceExpress: { name: Profile.translatedMessage("product_high_speed_train") },
		longDistance: { name: Profile.translatedMessage("product_long_distance_train") },
		regionalExpress: { name: Profile.translatedMessage("product_regional_train") },
		regional: { name: Profile.translatedMessage("product_regional_train") },
		suburban: { name: Profile.translatedMessage("product_suburban_train") },
		subway: { name: Profile.translatedMessage("product_subway") },
		tram: { name: Profile.translatedMessage("product_tram") },
		coach: { name: Profile.translatedMessage("product_coach") },
		bus: { name: Profile.translatedMessage("product_bus") },
		taxi: { name: Profile.translatedMessage("product_on_demand") },
		ferry: { name: Profile.translatedMessage("product_ferry") },
	};

	protected override readonly options = {
		bike: {},
		accessible: {},
		noReservation: {},
		maxTransfers: {},
		minTransferTime: {},
	};

	// TODO separate products
	protected override readonly journeyDataService = new MotisDataService({
		baseUrl: process.env.MOTIS_BASE_URL ?? "https://api.transitous.org",
		userAgent: this.userAgent,
		productMapping: {
			longDistanceExpress: ["HIGHSPEED_RAIL"],
			longDistance: ["LONG_DISTANCE"],
			regionalExpress: ["NIGHT_RAIL"],
			regional: ["REGIONAL_FAST_RAIL", "REGIONAL_RAIL", "OTHER"],
			suburban: ["SUBURBAN"],
			subway: ["SUBWAY"],
			tram: ["TRAM"],
			coach: ["COACH"],
			bus: ["BUS"],
			ferry: ["FERRY"],
			taxi: ["ODM"],
		},
		lineShapeParser: new TransitousLineShapeParser(),
		quota: {
			threshold: 5000,
			interval: 60,
		},
	});
}
