import { Profile } from "#lib/server/profiles/profile.ts";
import {
	FptfDataService,
	type FptfOptionId,
} from "#lib/server/journey-data/fptf-clients/FptfDataService.ts";
import { createClient } from "hafas-client";
import { profile } from "hafas-client/p/oebb";
import { OebbTicketUrlParser } from "#lib/server/profiles/profile-implementations/oebb/OebbTicketUrlParser.ts";
import { OebbLineShapeParser } from "#lib/server/profiles/profile-implementations/oebb/OebbLineShapeParser.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

export class OebbProfile extends Profile<
	"oebb",
	| "longDistanceExpress"
	| "longDistance"
	| "regionalExpress"
	| "regional"
	| "suburban"
	| "bus"
	| "ferry"
	| "subway"
	| "tram"
	| "taxi",
	FptfOptionId
> {
	protected override readonly id = "oebb";
	protected override readonly name = {
		de: "Österreich" as LocalizedString,
		en: "Austria" as LocalizedString,
	};
	protected override readonly supportedLanguages = ["de", "en"] as const satisfies string[];
	protected override readonly fallbackLanguage = "en";
	protected override readonly products = {
		longDistanceExpress: {
			name: Profile.translingual("RailJet/InterCityExpress" as LocalizedString),
		},
		longDistance: {
			name: Profile.translingual("InterCity/EuroCity/InterRegio" as LocalizedString),
		},
		regionalExpress: {
			name: {
				de: "Nacht-/Schnellzug" as LocalizedString,
				en: "Night Train/Fast Train" as LocalizedString,
			},
		},
		regional: { name: Profile.translatedMessage("product_regional_train") },
		suburban: { name: Profile.translatedMessage("product_suburban_train") },
		subway: { name: Profile.translatedMessage("product_subway") },
		tram: { name: Profile.translatedMessage("product_tram") },
		bus: { name: Profile.translatedMessage("product_bus") },
		taxi: { name: Profile.translatedMessage("product_on_demand") },
		ferry: { name: Profile.translatedMessage("product_ferry") },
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
			longDistanceExpress: "nationalExpress",
			longDistance: "national",
			regionalExpress: "interregional",
			regional: "regional",
			suburban: "suburban",
			subway: "subway",
			tram: "tram",
			bus: "bus",
			ferry: "ferry",
			taxi: "onCall",
		},
		lineShapeParser: new OebbLineShapeParser(),
		ticketUrlParser: new OebbTicketUrlParser(),
		quota: {
			threshold: 90,
			interval: 60,
		},
	});
}
