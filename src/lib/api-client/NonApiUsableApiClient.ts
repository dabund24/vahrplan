import {
	type AbstractConstructor,
	ApiClient,
	type ApiClientRequestEvent,
	type MinimalRequestEvent,
	type NonBodyfulHttpMethod,
} from "#lib/api-client/ApiClient.ts";
import type { Ctx } from "#lib/types.ts";

/**
 * @mixin NonApiUsable Provides methods in {@linkcode ApiClient}s for parsing and formatting urls in non-api context
 */
// eslint-disable-next-line @typescript-eslint/naming-convention,
export function NonApiUsable<ReqT, ResT, RequestEventT extends ApiClientRequestEvent>() {
	// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
	return function <
		MethodT extends NonBodyfulHttpMethod,
		BaseT extends AbstractConstructor<ApiClient<ReqT, ResT, MethodT, RequestEventT>>,
	>(base: BaseT) {
		abstract class NonApiUsable extends base {
			/**
			 * format the path (prefixed with `ctx.pathBase`) and query of a url for non-api purposes
			 * @param content
			 * @param ctx
			 */
			protected abstract formatNonApiPath: (
				content: ReqT,
				ctx: Pick<Ctx, "profileConfig" | "pathBase">,
			) => { path: string; query?: URLSearchParams };

			/**
			 * format a root-relative href (path and query, without origin) for non-api purposes
			 *
			 * must not be overridden by api client implementations. override `formatNonApiPath` instead
			 * @param content
			 * @param ctx
			 * @sealed
			 */
			public formatNonApiHref = (content: ReqT, ctx: Pick<Ctx, "profileConfig">): string => {
				const { lang, id } = ctx.profileConfig;
				const pathBase: Ctx["pathBase"] = `/${lang}/${id}/`;
				const { path, query } = this.formatNonApiPath(content, { ...ctx, pathBase });
				return query !== undefined && query.size > 0 ? `${path}?${query.toString()}` : path;
			};

			/**
			 * format an absolute url for non-api purposes
			 *
			 * must not be overridden by api client implementations. override `formatNonApiPath` instead
			 * @param content
			 * @param ctx `origin` is the origin of the resulting url, e.g. `location.origin` or `event.url.origin`
			 * @sealed
			 */
			public formatNonApiUrl = (
				content: ReqT,
				ctx: Pick<Ctx, "profileConfig"> & { origin: string },
			): URL => new URL(this.formatNonApiHref(content, ctx), ctx.origin);

			/**
			 * mock a request event from a url. The request event should be passable to the `parseRequest()` method
			 * @param url the url the request event is formatted from
			 * @param ctx
			 * @protected
			 */
			protected abstract requestEventFromUrl: (
				url: URL,
				ctx: Pick<Ctx, "profileConfig">,
			) => MinimalRequestEvent<MethodT, RequestEventT>;

			/**
			 * parse a url for non-api purposes
			 * @sealed
			 * @param url the url to parse
			 * @param ctx
			 */
			public parseNonApiUrl = (
				url: URL,
				ctx: Pick<Ctx, "profileConfig">,
			): ReturnType<typeof this.parseRequest> => {
				const reqEvent = this.requestEventFromUrl(url, ctx);
				return this.parseRequest(reqEvent);
			};
		}
		return NonApiUsable;
	};
}
