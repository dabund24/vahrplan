// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces

import type { DisplayedFormData, DiagramData } from "#lib/state/diagramSession.svelte.ts";
import { type VahrplanError } from "#lib/VahrplanError.ts";
import type { ProfileConfig } from "#lib/server/profiles/profile.ts";
import type { Locale } from "#lib/paraglide/runtime.js";
import type { SubJourneySelection } from "#lib/diagramSelection.ts";

/**
 * can be used for modals showing trip info. suffix is id of block
 */
type TripInfoModalKeys = Record<`${"showTripInfoModal"}${string}`, boolean | undefined>;

type ServerNewsModalKeys = Record<`${"serverNewsModal"}${string}`, boolean | undefined>;

declare global {
	namespace App {
		// eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/consistent-type-definitions
		interface Error extends VahrplanError {}
		// interface Locals {}
		// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
		interface PageData {
			allProfileConfigs: ProfileConfig[];
			profileConfig: ProfileConfig;
			lang: Locale;
			formData?: DisplayedFormData | undefined;
			diagramData?: DiagramData;
		}
		// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
		interface PageState extends TripInfoModalKeys, ServerNewsModalKeys {
			showAppearanceModal?: boolean;
			showProfileModal?: boolean;
			showFilterModal?: boolean;
			showLegModal?: boolean;
			showRecommendationModal?: boolean;
			showShareDiagramModal?: boolean;
			showShareJourneyModal?: boolean;
			showSaveJourneyToCalendarModal?: boolean;
			showTicketModal?: boolean;
			showPrivacyStoreModal?: boolean;
			showDiagramTab?: number;
			showJourneyTab?: number;
			diagramSelections?: SubJourneySelection[];
		}
		// interface Platform {}
	}
}

export {};
