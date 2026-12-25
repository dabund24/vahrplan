import { Profile } from "#lib/server/profiles/profile.ts";
import {
	FptfDataService,
	type FptfOptionId,
} from "#lib/server/journey-data/fptf-clients/FptfDataService.ts";
import { createClient } from "hafas-client";
import { profile } from "hafas-client/p/sbahn-muenchen";
import { SbahnmuenchenLineShapeParser } from "#lib/server/profiles/profile-implementations/sbahnmuenchen/SbahnmuenchenLineShapeParser.ts";
import { DbnavTicketUrlParser } from "#lib/server/profiles/profile-implementations/dbnav/DbnavTicketUrlParser.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

export class SbahnmuenchenProfile extends Profile<
	"sbahnmuenchen",
	| "longDistanceExpress"
	| "longDistance"
	| "regionalExpress"
	| "regional"
	| "suburban"
	| "bus"
	| "subway"
	| "tram"
	| "taxi",
	FptfOptionId
> {
	protected override readonly id = "sbahnmuenchen";
	protected override readonly name = {
		de: "München" as LocalizedString,
		en: "Munich" as LocalizedString,
	};
	protected override readonly supportedLanguages = ["de", "en"] as const satisfies string[];
	protected override readonly fallbackLanguage = "en";
	protected override readonly products = {
		longDistanceExpress: { name: Profile.translingual("InterCityExpress" as LocalizedString) },
		longDistance: { name: Profile.translingual("InterCity/EuroCity" as LocalizedString) },
		regionalExpress: {
			name: {
				de: "sonst. Fernzüge" as LocalizedString,
				en: "other Long-Distance Trains" as LocalizedString,
			},
		},
		regional: {
			name: {
				de: "Regionalzüge" as LocalizedString,
				en: "Regional Trains" as LocalizedString,
			},
		},
		suburban: { name: Profile.translingual("S-Bahn" as LocalizedString) },
		subway: { name: Profile.translingual("U-Bahn" as LocalizedString) },
		tram: { name: { de: "Tram" as LocalizedString, en: "Tram" as LocalizedString } },
		bus: { name: { de: "Bus" as LocalizedString, en: "Bus" as LocalizedString } },
		taxi: {
			name: { de: "Ruftaxi" as LocalizedString, en: "On-Demand Service" as LocalizedString },
		},
	};
	protected override readonly options = {
		bike: {},
		accessible: {},
		maxTransfers: {},
		minTransferTime: {},
	};

	protected override readonly journeyDataService = new FptfDataService({
		client: createClient(profile, this.userAgent),
		productMapping: {
			longDistanceExpress: "ice",
			longDistance: "ic-ec",
			regionalExpress: "ir-d",
			regional: "region",
			suburban: "sbahn",
			subway: "ubahn",
			tram: "tram",
			bus: "bus",
			taxi: "on-call",
		},
		lineShapeParser: new SbahnmuenchenLineShapeParser(),
		ticketUrlParser: new DbnavTicketUrlParser(), // uses same ids as dbnav
		quota: {
			threshold: 60,
			interval: 60,
		},
	});
}
