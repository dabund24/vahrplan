import { Profile } from "../../profile";
import {
	FptfDataService,
	type FptfOptionId,
} from "#lib/server/journey-data/fptf-clients/FptfDataService.ts";
// @ts-expect-error no types for db-vendo-client yet
import { createClient } from "db-vendo-client";
// @ts-expect-error no types for db-vendo-client yet
import { profile } from "db-vendo-client/p/db";
import type { HafasClient } from "hafas-client";
import { DbnavLineShapeParser } from "#lib/server/profiles/profile-implementations/dbnav/DbnavLineShapeParser.ts";
import { DbnavTicketUrlParser } from "#lib/server/profiles/profile-implementations/dbnav/DbnavTicketUrlParser.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

/**
 * uses https://github.com/public-transport/hafas-client/tree/main/p/db
 * via https://github.com/public-transport/db-vendo-client/tree/main/p/dbnav
 */
export class DbnavProfile extends Profile<
	"empty",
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
	FptfOptionId
> {
	protected override readonly id = "empty";
	protected override readonly name = {
		de: "Deutschland" as LocalizedString,
		en: "Germany" as LocalizedString,
	};
	protected override readonly disabledNotice = {
		name: {
			de: "Leider ist die Datenschnittstelle der DB nicht verwendbar." as LocalizedString,
			en: "Unfortunately, the API of DB is not usable." as LocalizedString,
		},
	};
	protected override readonly supportedLanguages = ["de", "en"] as const satisfies string[];
	protected override readonly fallbackLanguage = "en";
	protected override readonly products = {
		longDistanceExpress: { name: Profile.translingual("InterCityExpress" as LocalizedString) },
		longDistance: { name: Profile.translingual("InterCity" as LocalizedString) },
		regionalExpress: {
			name: {
				de: "sonst. Fernzug" as LocalizedString,
				en: "other Long-Distance Train" as LocalizedString,
			},
		},
		regional: {
			name: {
				de: "Regionalexpress/-bahn" as LocalizedString,
				en: "Regional Train" as LocalizedString,
			},
		},
		suburban: { name: { de: "S-Bahn" as LocalizedString, en: "S-Bahn" as LocalizedString } },
		subway: {
			name: { de: "U-Bahn" as LocalizedString, en: "Underground Railway" as LocalizedString },
		},
		tram: { name: { de: "Straßenbahn" as LocalizedString, en: "Tram" as LocalizedString } },
		bus: { name: { de: "Bus" as LocalizedString, en: "Bus" as LocalizedString } },
		taxi: {
			name: { de: "Ruftaxi" as LocalizedString, en: "On-Demand Service" as LocalizedString },
		},
		ferry: { name: { de: "Schiff" as LocalizedString, en: "Ferry" as LocalizedString } },
	};
	protected override readonly options = {
		bike: {},
		accessible: {},
		maxTransfers: {},
		minTransferTime: {},
	};

	protected override readonly journeyDataService = new FptfDataService({
		// eslint-disable-next-line @typescript-eslint/no-unsafe-call
		client: createClient(profile, this.userAgent) as HafasClient,
		productMapping: {
			longDistanceExpress: "nationalExpress",
			longDistance: "national",
			regionalExpress: "regionalExpress",
			regional: "regional",
			suburban: "suburban",
			subway: "subway",
			tram: "tram",
			bus: "bus",
			ferry: "ferry",
			taxi: "taxi",
		},
		lineShapeParser: new DbnavLineShapeParser(),
		ticketUrlParser: new DbnavTicketUrlParser(),
		quota: {
			threshold: 40,
			interval: 60,
		},
	});
}
