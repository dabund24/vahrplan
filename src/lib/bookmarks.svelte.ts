import type { Ctx, ParsedLocation, RelativeTimeType } from "#lib/types.ts";
import type {
	DisplayedFormData,
	DisplayedJourney,
	DiagramData,
} from "#lib/state/diagramSession.svelte.ts";
import { toast } from "#lib/state/toastStore.ts";
import { apiClient } from "#lib/api-client/apiClientFactory.ts";
import { browser } from "$app/env";
import type { ProfileId } from "../params.ts";
import type { ProfileConfig } from "#lib/server/profiles/profile.ts";
import { m } from "./paraglide/messages.js";
import { deLocalizeUrl } from "#lib/paraglide/runtime.js";
import type { LocalizedString } from "@inlang/paraglide-js";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { type VahrplanResult, VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { SvelteMap } from "svelte/reactivity";

export type BookmarkType = "diagram" | "journey" | "location" | "profile";

export type Bookmarks = {
	diagram: DiagramBookmark[];
	journey: JourneyBookmark[];
	location: (ParsedLocation & { profile: ProfileId })[];
	profile: { name: string; id: ProfileId }[];
};

type DiagramBookmark = {
	/** the link of the bookmark */
	id: string;
	profile: ProfileId;
	stops: Pick<ParsedLocation, "name" | "type">[];
	scrollDirection: RelativeTimeType;
	/** time entered by user */
	time: string;
	/** same as time if user has defined departure time, otherwise estimated departure time; TODO turn into mandatory property */
	departure?: string;
	/** same as time if user has defined arrival time, otherwise estimated arrival time; TODO turn into mandatory property */
	arrival?: string;
	type: "absolute";
	/** @deprecated use id instead */
	link?: string;
};

type JourneyBookmark = {
	id: string;
	profile: ProfileId;
	start: Pick<ParsedLocation, "name" | "type">;
	destination: Pick<ParsedLocation, "name" | "type">;
	arrival: string;
	departure: string;
};

export type BookmarkData<T extends BookmarkType> = T extends "diagram"
	? { formData: DisplayedFormData; diagramData: DiagramData }
	: T extends "journey"
		? DisplayedJourney
		: T extends "location"
			? ParsedLocation
			: T extends "profile"
				? ProfileConfig
				: never;

const bookmarks: Bookmarks = $state({
	location: [],
	diagram: [],
	journey: [],
	profile: [],
});

if (browser) {
	let bookmarkType: BookmarkType;
	for (bookmarkType in bookmarks) {
		initBookmarks(bookmarkType);
	}
}

export function initBookmarks<T extends BookmarkType>(type: T): void {
	const stringifiedBookmarks = localStorage.getItem(`${type}Bookmarks`);
	if (stringifiedBookmarks === null) {
		bookmarks[type] = [];
		return;
	}
	bookmarks[type] = JSON.parse(stringifiedBookmarks) as Bookmarks[T];
}

const sortBookmarks: { [K in BookmarkType]: (b: Bookmarks[K]) => Bookmarks[K] } = {
	diagram: (b) => b.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()),
	journey: (b) =>
		b.sort((a, b) => new Date(a.departure).getTime() - new Date(b.departure).getTime()),
	location: (b) => b.sort((a, b) => a.name.localeCompare(b.name)),
	profile: (b) => b,
};

const formatBookmarkId: {
	[K in BookmarkType]: (bookmarkData: BookmarkData<K>, ctx: Pick<Ctx, "profileConfig">) => string;
} = {
	diagram: ({ formData }, ctx) => {
		const diagramApiClient = apiClient("GET", "diagram");
		const url = diagramApiClient.formatNonApiUrl(
			diagramApiClient.formDataToRequestData(formData),
			{ ...ctx, origin: location.origin },
		);
		return deLocalizeUrl(url).href;
	},
	journey: (bookmarkData, ctx) => {
		const tokens = bookmarkData.selectedSubJourneys.map((j) => j?.refreshToken ?? "");
		const url = apiClient("GET", "journey").formatNonApiUrl(tokens, {
			...ctx,
			origin: location.origin,
		});
		return deLocalizeUrl(url).href;
	},
	location: (bookmarkData) => bookmarkData.id,
	profile: (bookmarkData) => bookmarkData.id,
};

const addBookmark: {
	[K in BookmarkType]: (
		id: string,
		bookmarkData: BookmarkData<K>,
		ctx: Pick<Ctx, "profileConfig">,
	) => void;
} = {
	diagram: (id, { formData, diagramData }, { profileConfig }) => {
		const time = formData.timeData.time;
		const scrollDirection = formData.timeData.scrollDirection;
		const departure =
			scrollDirection === "later"
				? time
				: new Date(
						diagramData.columns[0].journeys[0].departureTime?.time ?? 0,
					).toISOString();
		const arrival =
			scrollDirection === "earlier"
				? time
				: new Date(
						diagramData.columns.at(-1)?.journeys.at(-1)?.arrivalTime?.time ?? 0,
					).toISOString();

		bookmarks.diagram.push({
			id,
			profile: profileConfig.id,
			stops: formData.locations.map((location) => {
				return {
					type: location.value.type,
					name: location.value.name,
				};
			}),
			time,
			departure,
			arrival,
			scrollDirection,
			type: "absolute",
		});
	},
	journey: (id, bookmarkData, { profileConfig }) =>
		void bookmarks.journey.push({
			id,
			profile: profileConfig.id,
			start: {
				type: bookmarkData.locations.at(0)?.value.type ?? "station",
				name: bookmarkData.locations.at(0)?.value.name ?? "",
			},
			destination: {
				type: bookmarkData.locations.at(-1)?.value.type ?? "station",
				name: bookmarkData.locations.at(-1)?.value.name ?? "",
			},
			departure: bookmarkData.scheduledDepartureTime ?? new Date(0).toISOString(),
			arrival: bookmarkData.scheduledArrivalTime ?? new Date(0).toISOString(),
		}),
	location: (_id, bookmarkData, { profileConfig }) =>
		void bookmarks.location.push({ ...bookmarkData, profile: profileConfig.id }),
	profile: (_id, bookmarkData, _ctx) =>
		void bookmarks.profile.push({ id: bookmarkData.id, name: bookmarkData.name }),
};

function syncLocalStorage(type: BookmarkType): void {
	if (bookmarks[type].length === 0) {
		localStorage.removeItem(`${type}Bookmarks`);
		return;
	}
	localStorage.setItem(`${type}Bookmarks`, JSON.stringify(bookmarks[type]));
}

/**
 * turns passed bookmark data into bookmark and adds it if the bookmark does not yet exist. otherwise, removes the bookmark
 * @param type bookmark type
 * @param bookmarkData
 * @param ctx contains the current profile config
 */
export function toggleBookmark<T extends BookmarkType>(
	type: T,
	bookmarkData: BookmarkData<T>,
	ctx: Pick<Ctx, "profileConfig">,
): void {
	const id = formatBookmarkId[type](bookmarkData, ctx);
	const indexInOldData = bookmarks[type].findIndex((bookmark) => bookmark.id === id);
	if (indexInOldData !== -1) {
		// remove bookmark
		bookmarks[type].splice(indexInOldData, 1);
		toast(m.removed_some_bookmark({ bookmark: bookmarkToString[type](bookmarkData) }), "green");
	} else {
		addBookmark[type](id, bookmarkData, ctx);
		bookmarks[type] = sortBookmarks[type](bookmarks[type]);
		toast(m.added_some_bookmark({ bookmark: bookmarkToString[type](bookmarkData) }), "green");
	}

	syncLocalStorage(type);
}

/**
 * check if something is bookmarked
 * @param type bookmark type
 * @param bookmarkData
 * @param ctx contains the current profile config
 */
export function getIsBookmarked<T extends BookmarkType>(
	type: T,
	bookmarkData: BookmarkData<T>,
	ctx: Pick<Ctx, "profileConfig">,
): boolean {
	if (bookmarks[type].length === 0) {
		return false;
	}
	const bookmarkId = formatBookmarkId[type](bookmarkData, ctx);
	return bookmarks[type].some(
		(bookmark) =>
			(!("profile" in bookmark) || bookmark.profile == ctx.profileConfig.id) &&
			bookmark.id === bookmarkId,
	);
}

export const bookmarkToString: {
	[T in BookmarkType]: (bookmarkData: BookmarkData<T>) => LocalizedString;
} = {
	diagram: (_) => m.bookmarks_search_query(),
	journey: (_) => m.bookmarks_journey(),
	location: (bookmarkData) => bookmarkData.name as LocalizedString,
	profile: (bookmarkData) => bookmarkData.name,
};

/**
 * get all bookmarks of a type
 * @param type
 */
export function getBookmarks<T extends BookmarkType>(type: T): Bookmarks[T] {
	return bookmarks[type];
}

/**
 * Transitous stop IDs can change when a feed is updated. Only look for a replacement
 * if the ID itself is gone, and bypass the year-long cache on both location endpoints.
 */
export async function findStationReplacements({
	locations,
	profileConfig,
}: DisplayedFormData): Promise<VahrplanResult<Map<string, ParsedLocation>>> {
	const replacements = new SvelteMap<string, ParsedLocation>();
	const stops = bookmarks.location.filter(
		(bookmark) =>
			bookmark.profile === profileConfig.id &&
			bookmark.type === "station" &&
			bookmark.position &&
			locations.some(({ value }) => value.type === "station" && value.id === bookmark.id),
	);
	const ctx = { profileConfig, lang: profileConfig.lang };
	const options = { cache: "reload", silent: true } as const;
	const locationClient = apiClient("GET", "location/[locationId]");
	const suggestionsClient = apiClient("GET", "locations/[name]");
	const lookups = await Promise.all(
		stops.map((stop) => locationClient.request(stop.id, ctx, options)),
	);
	for (const [index, current] of lookups.entries()) {
		if (!current.isError) {
			continue;
		}
		if (current.type !== "HAFAS_NOT_FOUND") {
			return current;
		}

		const stop = stops[index];
		const suggestions = await suggestionsClient.request(stop.name, ctx, options);
		if (suggestions.isError) {
			return suggestions;
		}
		const matches = suggestions.content.filter(
			(candidate) =>
				candidate.type === "station" &&
				candidate.name === stop.name &&
				candidate.position.lat === stop.position.lat &&
				candidate.position.lng === stop.position.lng,
		);
		if (matches.length !== 1 || matches[0].id === stop.id) {
			return VahrplanError.withMessage(
				"NOT_FOUND",
				m.error_bookmarked_station_unavailable({ stop: stop.name }),
			);
		}
		replacements.set(stop.id, matches[0]);
	}
	return new VahrplanSuccess(replacements);
}

/** Commit only replacements that worked, respecting bookmarks removed during the search. */
export function replaceStationBookmarks(
	profile: ProfileId,
	replacements: ReadonlyMap<string, ParsedLocation>,
): void {
	// Another tab may have edited the bookmarks while the request was in flight.
	initBookmarks("location");
	for (const [oldId, station] of replacements) {
		const index = bookmarks.location.findIndex(
			(b) => b.profile === profile && b.type === "station" && b.id === oldId,
		);
		if (index === -1) {
			continue;
		}
		if (bookmarks.location.some((b) => b.profile === profile && b.id === station.id)) {
			bookmarks.location.splice(index, 1);
		} else {
			bookmarks.location[index] = { ...station, profile };
		}
	}
	syncLocalStorage("location");
}

/**
 * remove a bookmark
 * @param type
 * @param id id of the bookmark to be removed
 */
export function removeBookmark<T extends BookmarkType>(type: T, id: string): void {
	bookmarks[type] = remove[type](id);
	toast(m.removed_bookmark(), "green");
	syncLocalStorage(type);
}

const remove: { [T in BookmarkType]: (id: string) => Bookmarks[T] } = {
	diagram: (id) => bookmarks.diagram.filter((b) => b.id !== id),
	journey: (id) => bookmarks.journey.filter((b) => b.id !== id),
	location: (id) => bookmarks.location.filter((b) => b.id !== id),
	profile: (id) => bookmarks.profile.filter((b) => b.id !== id),
};
