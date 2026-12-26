import type { ProfileConfig } from "./server/profiles/profile";
import type { Locale } from "#lib/paraglide/runtime.js";
import type { ProfileId } from "../params.ts";
import type { LocalizedString } from "@inlang/paraglide-js";

export const YEAR_IN_SECONDS = 31_536_000;
export const DAY_IN_SECONDS = 86400;
export const HOUR_IN_MINUTES = 60;
export const MINUTE_IN_SECONDS = 60;
export const MINUTE_IN_MS = 60_000;
export const MAX_DATE = 8_640_000_000_000_000;

export const DIAGRAM_COLUMN_MAX_REQUESTS = 3;
export const DIAGRAM_MIN_COLUMNS = 1;
export const DIAGRAM_MAX_COLUMNS = 5;

export const EMPTY_PROFILE: ProfileConfig = {
	name: "" as LocalizedString,
	id: "empty",
	supportedLanguages: ["de"],
	lang: "de",
	products: {},
	options: {},
};

export const DEFAULT_LOCALE = "en" satisfies Locale;
export const DEFAULT_PROFILE = "transitous" satisfies ProfileId;
