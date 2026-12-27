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
		longDistanceExpress: {
			name: {
				de: "Hochgeschwindigkeits-Zug" as LocalizedString,
				en: "High-Speed Train" as LocalizedString,
			},
		},
		longDistance: {
			name: {
				de: "Fernzug" as LocalizedString,
				en: "Long-Distance Train" as LocalizedString,
			},
		},
		regionalExpress: {
			name: { de: "Nachtzug" as LocalizedString, en: "Night Train" as LocalizedString },
		},
		regional: {
			name: { de: "Regionalzug" as LocalizedString, en: "Regional Train" as LocalizedString },
		},
		suburban: {
			name: { de: "S-Bahn" as LocalizedString, en: "Commuter Train" as LocalizedString },
		},
		subway: {
			name: { de: "U-Bahn" as LocalizedString, en: "Underground Railway" as LocalizedString },
		},
		tram: { name: { de: "Straßenbahn" as LocalizedString, en: "Tram" as LocalizedString } },
		coach: { name: { de: "Fernbus" as LocalizedString, en: "Coach" as LocalizedString } },
		bus: { name: { de: "Bus" as LocalizedString, en: "Bus" as LocalizedString } },
		taxi: {
			name: { de: "Ruftaxi" as LocalizedString, en: "On-Demand Service" as LocalizedString },
		},
		ferry: { name: { de: "Schiff" as LocalizedString, en: "Ferry" as LocalizedString } },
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
