import type { Ctx, SubJourney } from "#lib/types.ts";
import type { RequestEvent } from "./$types";
import { QueryParamSettable } from "#lib/api-client/QueryParamSettableApiClient.ts";
import { NonApiUsable } from "#lib/api-client/NonApiUsableApiClient.ts";
import { ApiClient, type MinimalRequestEvent } from "#lib/api-client/ApiClient.ts";
import type { LocationEquivalenceSystem } from "../diagram/locationRepresentativesUtils";
import type { SvgData } from "#lib/server/svgData/svgData.server.ts";
import {
	type PlausibleProp,
	PlausiblePropSettable,
} from "#lib/api-client/PlausiblePropSettableApiClient.ts";

type ResType = {
	subJourneys: SubJourney[];
	transferLocations: LocationEquivalenceSystem;
	svgData: SvgData;
};

export class GetJourneyApiClient extends NonApiUsable<string[], ResType, RequestEvent>()(
	QueryParamSettable<string[], ResType, RequestEvent>()(
		PlausiblePropSettable<string[], ResType, RequestEvent>()(
			ApiClient<string[], ResType, "GET", RequestEvent>,
		),
	),
) {
	protected override readonly methodType = "GET";
	protected override readonly route = "journey";
	protected override readonly isLoadingAnimated = true;
	protected override readonly cacheMaxAge = 30;
	protected override readonly queryParamNames = {
		tokens: "tokens",
	} as const;

	protected override formatQueryParams = (content: string[]): URLSearchParams => {
		const queryParams = new URLSearchParams();
		this.writeArrayQueryParameter(queryParams, this.queryParamNames.tokens, content);
		return queryParams;
	};

	protected override parseRequestContent = (
		reqEvent: MinimalRequestEvent<"GET", RequestEvent>,
	): string[] =>
		this.readArrayQueryParameter(reqEvent.url.searchParams, this.queryParamNames.tokens);
	protected override estimateUpstreamCalls = (reqContent: string[]): number =>
		reqContent.length - 1;

	protected override formatNonApiPath = (
		content: string[],
		{ pathBase }: Pick<Ctx, "profileConfig" | "pathBase">,
	): { path: string; query: URLSearchParams } => ({
		path: `${pathBase}journey`,
		query: this.formatQueryParams(content),
	});

	protected override requestEventFromUrl = (
		url: URL,
		ctx: Pick<Ctx, "profileConfig">,
	): MinimalRequestEvent<"GET", RequestEvent> => ({
		url,
		params: { profile: ctx.profileConfig.id },
	});

	protected override formatProps = (
		content: string[],
	): Record<PlausibleProp, string | number> => ({
		viaCount: content.length - 1,
	});
}
