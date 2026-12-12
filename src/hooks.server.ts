import { json } from "@sveltejs/kit";
import { extractLocaleFromUrl, getTextDirection } from "#lib/paraglide/runtime.js";
import { paraglideMiddleware } from "#lib/paraglide/server.js";
import { sequence, type Handle } from "@sveltejs/kit/hooks";
import { RateLimiter } from "#lib/server/RateLimiter.ts";
import { building } from "$app/env";
import { DEFAULT_LOCALE } from "#lib/constants.ts";

const userRateLimiter = new RateLimiter({ interval: 60, threshold: 40 });

/**
 * limits api access for each user
 */
const userRateLimiting: Handle = function ({ event, resolve }) {
	if (!event.url.pathname.includes("/api/") || building) {
		return resolve(event);
	}
	const lang = extractLocaleFromUrl(event.url) ?? DEFAULT_LOCALE;
	const result = userRateLimiter.accessResource(
		event.getClientAddress(),
		() => resolve(event),
		lang,
	);
	if (result.isError) {
		return Response.json(result, { status: result.code });
	}
	return result.content;
};

const handleParaglide: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request, locale }) => {
		return resolve(
			{ ...event, request },
			{
				transformPageChunk: ({ html }) =>
					html
						.replace("%paraglide.lang%", locale)
						.replace("%paraglide.dir%", getTextDirection(locale)),
			},
		);
	});

export const handle = sequence(userRateLimiting, handleParaglide);
