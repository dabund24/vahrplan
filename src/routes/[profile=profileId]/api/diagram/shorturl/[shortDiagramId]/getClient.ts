import type { GetDiagramApiClient } from "../../getClient";
import type { RequestEvent } from "./$types";
import { PathParamSettable } from "#lib/api-client/PathParamSettableApiClient.ts";
import { ApiClient, type MinimalRequestEvent } from "#lib/api-client/ApiClient.ts";
import { YEAR_IN_SECONDS } from "#lib/constants.ts";
import { NonApiUsable } from "#lib/api-client/NonApiUsableApiClient.ts";
import { browser } from "$app/env";
import type { Ctx } from "#lib/types.ts";

type ResType =
	GetDiagramApiClient extends ApiClient<infer ReqT, infer _A, infer _B, infer _C> ? ReqT : never;

export class GetDiagramShortUrlApiClient extends PathParamSettable<string, ResType, RequestEvent>()(
	NonApiUsable<string, ResType, RequestEvent>()(ApiClient<string, ResType, "GET", RequestEvent>),
) {
	protected override readonly methodType = "GET";
	protected override readonly route = "diagram/shorturl/[shortDiagramId]";
	protected override readonly isLoadingAnimated = true;
	protected override readonly cacheMaxAge = YEAR_IN_SECONDS;

	protected override formatUrlPath = (
		content: string,
		{ apiPathBase }: Pick<Ctx, "apiPathBase" | "profileConfig">,
	): `${Ctx["apiPathBase"]}${string}` => `${apiPathBase}diagram/shorturl/${content}`;

	protected override parseRequestContent = (
		reqEvent: MinimalRequestEvent<"GET", RequestEvent>,
	): string => reqEvent.params.shortDiagramId;

	protected override formatNonApiUrlSuffix = (
		content: string,
		ctx: Pick<Ctx, "profileConfig" | "pathBase">,
	): URL => {
		const { pathBase } = ctx;
		const pathname = `${pathBase}diagram/shorturl/${content}`;
		return new URL(pathname, browser ? location.origin : "http://localhost");
	};

	protected override requestEventFromUrl = (
		url: URL,
		{ profileConfig }: Pick<Ctx, "profileConfig">,
	): MinimalRequestEvent<"GET", RequestEvent> => ({
		url,
		params: {
			profile: profileConfig.id,
			shortDiagramId: url.pathname.substring(url.pathname.lastIndexOf("/") + 1),
		},
	});
}
