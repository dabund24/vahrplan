import { Profile } from "../../profile";
import {
	FptfDataService,
	type FptfOptionId,
} from "#lib/server/journey-data/fptf-clients/FptfDataService.ts";
import { createClient } from "hafas-client";
import { profile } from "hafas-client/p/bvg";
import { BvgLineShapeParser } from "#lib/server/profiles/profile-implementations/bvg/BvgLineShapeParser.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

/**
 * uses https://github.com/public-transport/hafas-client/tree/main/p/bvg
 */
export class BvgProfile extends Profile<
	"bvg",
	"suburban" | "subway" | "tram" | "bus" | "ferry" | "longDistanceExpress" | "regional",
	FptfOptionId
> {
	protected override readonly id = "bvg";
	protected override readonly name = {
		de: "Berlin" as LocalizedString,
		en: "Berlin" as LocalizedString,
	};
	protected override readonly supportedLanguages = ["de", "en"] as const satisfies string[];
	protected override readonly fallbackLanguage = "en";
	protected override readonly products = {
		longDistanceExpress: { name: Profile.translatedMessage("product_long_distance_train") },
		regional: { name: Profile.translatedMessage("product_regional_train") },
		suburban: { name: Profile.translingual("S-Bahn" as LocalizedString) },
		subway: { name: Profile.translingual("U-Bahn" as LocalizedString) },
		tram: { name: Profile.translatedMessage("product_tram") },
		bus: { name: Profile.translatedMessage("product_bus") },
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
			longDistanceExpress: "express",
			regional: "regional",
			suburban: "suburban",
			subway: "subway",
			tram: "tram",
			bus: "bus",
			ferry: "ferry",
		},
		lineShapeParser: new BvgLineShapeParser(),
	});
}
