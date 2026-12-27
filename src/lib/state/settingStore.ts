import { writable } from "svelte/store";
import { browser } from "$app/env";
import type { JourneysFilters, Product } from "#lib/types.ts";
import type { Profile } from "../server/profiles/profile";

export type Settings = {
	options: JourneysFilters["options"];
	products: JourneysFilters["products"];
	appearance: {
		colorScheme: "system" | "light" | "dark" | "midnight";
		color: "red" | "yellow" | "green" | "blue" | "purple";
		realtimeColors: "greenRed" | "blueRed";
	};
	map: {
		isGeolocation: boolean;
		isAlwaysLight: boolean;
	};
	storage: Record<Exclude<keyof Settings, "storage">, boolean>;
};

const defaultProducts: Record<Product, true> = {
	longDistanceExpress: true,
	longDistance: true,
	regionalExpress: true,
	regional: true,
	suburban: true,
	subway: true,
	tram: true,
	coach: true,
	bus: true,
	taxi: true,
	ferry: true,
};

const defaultOptions: {
	[
		K in keyof typeof Profile.availableOptions
	]: (typeof Profile.availableOptions)[K]["defaultValue"];
} = {
	bike: false,
	accessible: false,
	noReservation: false,
	maxTransfers: -1,
	minTransferTime: 0,
};

export const defaultJourneysFilters: JourneysFilters = {
	products: defaultProducts,
	options: defaultOptions,
};

export const settings = writable<Settings>({
	appearance: {
		colorScheme: "system",
		color: "green",
		realtimeColors: "greenRed",
	},
	map: {
		isGeolocation: false,
		isAlwaysLight: false,
	},
	...defaultJourneysFilters,
	storage: {
		appearance: false,
		map: false,
		options: false,
		products: false,
	},
});

if (browser) {
	settings.update((settings) => {
		let key: keyof Settings;
		for (key in settings) {
			if (key === "storage") {
				continue;
			}
			settings = applyLocalStorageSettingGroupToAppSettings(key, settings);
		}
		document.documentElement.setAttribute("data-theme", settings.appearance.colorScheme);
		document.documentElement.setAttribute("data-color", settings.appearance.color);
		return settings;
	});

	settings.subscribe((settings) => {
		let k: keyof Settings;
		for (k in settings) {
			if (k === "storage") continue;
			if (settings.storage[k]) {
				window.localStorage.setItem(k, JSON.stringify(settings[k]));
			} else {
				window.localStorage.removeItem(k);
			}
		}
		document.documentElement.setAttribute("data-theme", settings.appearance.colorScheme);
		document.documentElement.setAttribute("data-color", settings.appearance.color);
		document.documentElement.setAttribute(
			"data-realtime-colors",
			settings.appearance.realtimeColors,
		);

		const themeColorElement = document.getElementById("theme-color")!;
		themeColorElement.setAttribute(
			"content",
			themeColorFromColorScheme(settings.appearance.colorScheme, settings.appearance.color),
		);

		return settings;
	});
}

/**
 * find settings of setting group stored in local storage of user and apply them safely to passed app settings
 * @param type the group of settings to be updated
 * @param settings all app settings
 * @returns the updated settings. The object reference remains unchanged
 */
function applyLocalStorageSettingGroupToAppSettings<K extends Exclude<keyof Settings, "storage">>(
	type: K,
	settings: Settings,
): Settings {
	const storageSettingsStringified = window.localStorage.getItem(type);
	if (storageSettingsStringified === null) {
		// the setting group does not exist in local storage of user => keep default settings
		return settings;
	}
	settings.storage[type] = true; // the group is in fact stored
	const storageSettings = JSON.parse(storageSettingsStringified) as Partial<Settings[K]>; // assume that some settings could be not existing in storage settings

	let key: keyof Settings[K];
	for (key in settings[type]) {
		// loop through all settings in setting group and apply settings from local storage
		const storedSetting = storageSettings[key];
		if (storedSetting !== undefined) {
			// the setting is set in local storage
			settings[type][key] = storedSetting;
		}
	}
	return settings;
}

function themeColorFromColorScheme(
	colorScheme: Settings["appearance"]["colorScheme"],
	accentColor: Settings["appearance"]["color"],
): string {
	if (colorScheme === "midnight") {
		return "#000";
	}

	let isDarkTheme: boolean;
	if (colorScheme === "system") {
		isDarkTheme = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
	} else {
		isDarkTheme = colorScheme === "dark";
	}

	let colorHue: number;
	switch (accentColor) {
		case "red":
			colorHue = 25;
			break;
		case "yellow":
			colorHue = 70;
			break;
		case "green":
			colorHue = 170;
			break;
		case "blue":
			colorHue = 252;
			break;
		case "purple":
			colorHue = 300;
	}

	if (isDarkTheme) {
		return `oklch(0.15 0.015 ${colorHue})`;
	} else {
		return `oklch(0.99 0.002 ${colorHue})`;
	}
}
