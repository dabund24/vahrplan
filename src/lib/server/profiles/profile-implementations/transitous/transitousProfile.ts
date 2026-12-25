import { Profile } from "#lib/server/profiles/profile.ts";
import {
	MotisDataService,
	type MotisOptionId,
} from "#lib/server/journey-data/motis/MotisDataService.ts";
import { TransitousLineShapeParser } from "#lib/server/profiles/profile-implementations/transitous/TransitousLineShapeParser.ts";

export class TransitousProfile extends Profile<
	"transitous",
	| "longDistanceExpress"
	| "longDistance"
	| "regionalExpress"
	| "regional"
	| "suburban"
	| "subway"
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
	protected override readonly name = { de: "Weltweit", en: "Worldwide" };
	protected override readonly infoLink = {
		name: { de: "Über die Datenquelle", en: "About this data source" },
		url: "https://transitous.org/sources/",
	};
	protected override readonly supportedLanguages = ["de", "en"] as const satisfies string[];
	protected override readonly fallbackLanguage = "en";
	protected override readonly products = {
		longDistanceExpress: { name: { de: "Hochgeschwindigkeits-Zug", en: "High-Speed Train" } },
		longDistance: { name: { de: "Fernzug", en: "Long-Distance Train" } },
		regionalExpress: { name: { de: "Nachtzug", en: "Night Train" } },
		regional: { name: { de: "Regionalzug", en: "Regional Train" } },
		suburban: { name: { de: "S-Bahn", en: "Commuter Train" } },
		subway: { name: { de: "U-Bahn", en: "Underground Railway" } },
		tram: { name: { de: "Straßenbahn", en: "Tram" } },
		bus: { name: { de: "Bus", en: "Bus" } },
		taxi: { name: { de: "Ruftaxi", en: "On-Demand Service" } },
		ferry: { name: { de: "Schiff", en: "Ferry" } },
	};

	// TODO more options
	protected override readonly options = {
		bike: {},
		accessible: {},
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
			bus: ["BUS", "COACH"],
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
