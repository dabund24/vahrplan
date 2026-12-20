/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

const sw = /** @type { ServiceWorkerGlobalScope } */ self;

import { version } from "$app/env";
import { asset } from "$app/paths";
import { immutable, assets } from "$app/manifest";

// Create a unique cache name for this deployment
const CACHE = `cache-${version}`;

const ASSETS = [
	...immutable.map((entry) => entry.path), // the app itself
	...assets.map((entry) => asset(entry.path)), // everything in `static`
];

sw.addEventListener("message", (event) => {
	if (event.data === "skipWaiting") return sw.skipWaiting();
});

sw.addEventListener("install", (event) => {
	// Create a new cache and add all files to it
	async function addFilesToCache() {
		const cache = await caches.open(CACHE);
		await cache.addAll(ASSETS);
	}

	event.waitUntil(addFilesToCache());
});

sw.addEventListener("activate", (event) => {
	// Remove previous cached data from disk
	async function deleteOldCaches() {
		for (const key of await caches.keys()) {
			if (key !== CACHE) await caches.delete(key);
		}
	}

	event.waitUntil(deleteOldCaches());
});

sw.addEventListener("fetch", (event) => {
	// ignore api calls and POST requests etc
	if (!urlIsCachedByServiceWorker(event.request.url)) return;

	async function respond() {
		const url = new URL(event.request.url);
		const cache = await caches.open(CACHE);

		// `build`/`files` can always be served from the cache
		if (ASSETS.includes(url.pathname)) {
			const response = await cache.match(url.pathname);

			if (response !== undefined) {
				return response;
			}
		}

		// check if resource is in cache
		const cachedResponse = await cache.match(event.request, { ignoreSearch: true });
		if (cachedResponse) {
			// resource was found in cache, don't consult server
			return cachedResponse;
		}

		// make request
		const response = await fetch(event.request);

		if (!(response instanceof Response)) {
			throw new Error("invalid response from fetch");
		}

		if (response.status === 200 && !(await responseIsParaglideRedirect(response))) {
			void cache.put(event.request, response.clone());
		}

		return response;
	}

	event.respondWith(respond());
});

/**
 * Decides whether the content of a url should be cached by the service worker or the browser.
 * Here, the service worker stores just stuff related to the app shell.
 * Caching of dynamic content is handled separately in the corresponding {@linkcode ApiClient} implementation
 * @param {string} url
 * @returns {boolean} `true` if caching is preferred to be handled by the service worker, `false` if the node server decides on caching
 */
function urlIsCachedByServiceWorker(url) {
	return (
		url.includes("/__data.json") || // paraglide
		url.includes("/api/profile") || // profile api results are constant for a version
		!(
			url.includes("/api/") || // api requests are always handled by the server
			url.includes("/diagram?") || // loading diagrams with data includes api requests, so they are handled by the server
			url.includes("/journey?") || // loading a specific journey includes an api request, so it's handled by the server
			url.includes("/trip/") // loading a specific trip includes an api request, so it's handled by the server
		)
	);
}

/**
 * Checks if the `response` comes from paraglide and encodes a redirect.
 * In this case, we don't want to cache it, preventing incorrect navigations
 * @param {Response} response
 */
async function responseIsParaglideRedirect(response) {
	if (!response.url.includes("/__data.json")) {
		return false;
	}
	const data = await response
		.clone()
		.json()
		.catch(() => undefined);
	return data?.type === "redirect";
}
