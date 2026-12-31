import { type VahrplanResult, VahrplanSuccess } from "#lib/VahrplanResult.ts";
import { startLoading, stopLoading } from "#lib/state/loadingStore.ts";
import { VahrplanError } from "#lib/VahrplanError.ts";
import { toast } from "#lib/state/toastStore.ts";
import { type RequestEvent, type RouteDefinition } from "@sveltejs/kit";
import { browser } from "$app/env";
import { untrack } from "svelte";
import type { PlausibleProp } from "#lib/api-client/PlausiblePropSettableApiClient.ts";
import type { ProfileId } from "../../params.ts";
import type { ProfileConfig } from "../server/profiles/profile";
import { DEFAULT_LOCALE, EMPTY_PROFILE } from "#lib/constants.ts";
import type { Ctx } from "#lib/types.ts";
import type { RouteId } from "$app/types";
import { extractLocaleFromUrl, type Locale } from "#lib/paraglide/runtime.js";
import { m } from "#lib/paraglide/messages.js";

export type RequestData = {
	url: URL;
	requestInit: RequestInit;
	plausibleProps: Partial<Record<PlausibleProp, string | number>>;
} & Pick<Ctx, "apiPathBase" | "profileConfig">;

export type HttpMethod = Exclude<RouteDefinition["api"]["methods"][number], "*">;
export type BodyfulHttpMethod = Extract<HttpMethod, "POST" | "PUT">;
export type NonBodyfulHttpMethod = Exclude<HttpMethod, BodyfulHttpMethod>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AbstractConstructor<T = object> = abstract new (...args: any[]) => T;

type ParsedRequest<MethodT extends HttpMethod, ReqT> = {
	reqContent: MethodT extends BodyfulHttpMethod ? Promise<ReqT> : ReqT;
	lang: Locale;
	profile: ProfileId;
};

/**
 * this is the minimal constraint a generated RequestEvent type needs to satisfy in api client implementations
 */
export type ApiClientRequestEvent = RequestEvent<
	{ profile: ProfileId },
	Extract<RouteId, `/[profile=profileId]/api/${string}`>
>;

export type MinimalRequestEvent<
	MethodT extends HttpMethod,
	RequestEventT extends ApiClientRequestEvent,
> = Pick<RequestEventT, "url" | "params" | (MethodT extends BodyfulHttpMethod ? "request" : never)>;

export type ServerRequestData = {
	fetchFn?: typeof fetch;
	lang: Locale;
	profileConfig: ProfileConfig;
};

/**
 * An abstract utility class simplifying the process of making fetch requests in Vahrplan.
 *
 * Can be extended with mixins
 */
export abstract class ApiClient<
	ReqT,
	ResT,
	MethodT extends HttpMethod,
	RequestEventT extends ApiClientRequestEvent,
> {
	protected abstract readonly methodType: MethodT;
	protected abstract readonly route: RequestEventT["route"]["id"] extends `/[profile=profileId]/api/${infer RouteT}`
		? RouteT
		: never;
	protected abstract readonly cacheMaxAge: number;
	protected abstract readonly isLoadingAnimated: boolean;

	/**
	 * perform a request with a client implementation
	 *
	 * must not be overridden! must not be called by a mixin
	 * @sealed
	 * @param content
	 * @param serverRequestData needs to be set if the method is called from the server
	 * @param options use a fresh browser response or handle errors in the caller
	 */
	public async request(
		content: ReqT,
		serverRequestData?: ServerRequestData,
		options: { cache?: RequestCache; silent?: boolean } = {},
	): Promise<VahrplanResult<ResT>> {
		serverRequestData ??= (await import("$app/state").then(({ page }) => ({
			lang: page.data.lang,
			profileConfig: page.data.profileConfig ?? EMPTY_PROFILE,
		}))) as ServerRequestData;
		const { fetchFn, lang, profileConfig } = serverRequestData;
		const apiPathBase: `/${Locale}/${ProfileId}/api/` = `/${lang}/${profileConfig.id}/api/`;
		let urlBase: string;
		if (browser) {
			urlBase = location.origin;
		}
		urlBase ??= "http://localhost"; // TODO this will never be used for server requests. Design something better
		const requestData: RequestData = {
			url: new URL(`${apiPathBase}${this.route}`, urlBase),
			profileConfig,
			apiPathBase,
			requestInit: { cache: options.cache },
			plausibleProps: {},
		};
		const result = await this.requestInternal(content, requestData, fetchFn);
		if (browser && result.isError && !options.silent) {
			toast(result.message, "red");
		}
		return result;
	}

	/**
	 * answer with a VahrplanResult
	 * @sealed
	 * @param content response payload
	 */
	public formatResponse = (content: VahrplanResult<ResT>): Response => {
		content.throwIfError();
		const response = Response.json(content, { status: 200 });
		response.headers.set("Cache-Control", `max-age=${this.cacheMaxAge}`);
		return response;
	};

	/**
	 * ***must not be used or overridden by a client implementation!!!***
	 *
	 * can be overridden and then called by a mixin to extend the client
	 * @param _content
	 * @param url
	 * @param requestInit
	 * @param fetchFn
	 * @param fetch
	 */
	protected async requestInternal(
		_content: ReqT,
		{ url, requestInit, plausibleProps }: RequestData,
		fetchFn?: typeof fetch,
	): Promise<VahrplanResult<ResT>> {
		const estimatedUpstreamCalls = this.estimateUpstreamCalls(_content);
		let loadingId: number | undefined = undefined;
		if (browser && this.isLoadingAnimated) {
			loadingId = untrack(() => startLoading(estimatedUpstreamCalls));
		}

		// @ts-expect-error plausible
		if (browser && plausible) {
			void import("$app/state").then(
				({ page }) =>
					// @ts-expect-error plausible
					// eslint-disable-next-line @typescript-eslint/no-unsafe-call
					void plausible(`${this.methodType} /api/${this.route}`, {
						props: plausibleProps,
						u: `${location.origin}${page.route.id}`,
					}),
			);
		}

		requestInit.method = this.methodType;
		const lang = extractLocaleFromUrl(url);

		const result = await (
			fetchFn?.(`${url.pathname}?${url.searchParams.toString()}`) ??
			fetch(new Request(url, requestInit))
		)
			.then(async (res: Response) => {
				const vahrplanResult = (await res.json()) as VahrplanResult<ResT>;

				// ensure result is object of VahrplanResult class
				if (vahrplanResult.isError) {
					return VahrplanError.withMessage(vahrplanResult.type, vahrplanResult.message);
				}
				return new VahrplanSuccess(vahrplanResult.content);
			})
			.catch(() =>
				VahrplanError.withMessage(
					"ERROR",
					m.error_connection_to_server_failed({}, { locale: lang }),
				),
			);

		if (browser && loadingId !== undefined) {
			stopLoading(loadingId, result.isError);
		}
		return result;
	}

	/**
	 * estimate how many upstream requests have to be made for the passed content.
	 *
	 * Override in client implementation if this is not trivially one
	 * @param _reqContent
	 * @protected
	 */
	protected estimateUpstreamCalls = (_reqContent: ReqT): number => 1;

	/**
	 * parse request content from reqEvent
	 *
	 * override in client implementation
	 * @param reqEvent
	 * @protected
	 */
	protected abstract parseRequestContent: (
		reqEvent: MinimalRequestEvent<MethodT, RequestEventT>,
	) => MethodT extends BodyfulHttpMethod ? Promise<ReqT> : ReqT;

	/**
	 * parse a request on the server
	 * must not be overridden by a client implementation; override `parseRequestContent` instead!
	 * @sealed
	 * @param reqEvent
	 */
	public parseRequest = (
		reqEvent: MinimalRequestEvent<MethodT, RequestEventT>,
	): ParsedRequest<MethodT, ReqT> => ({
		reqContent: this.parseRequestContent(reqEvent),
		lang: extractLocaleFromUrl(reqEvent.url) ?? DEFAULT_LOCALE,
		profile: reqEvent.params.profile,
	});
}
