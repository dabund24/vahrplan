<script lang="ts">
	import { page } from "$app/state";
	import Warning from "#lib/components/Warning.svelte";
	import { dateToString, timeToString } from "#lib/util.js";
	import {
		getDisplayedFormData,
		getDisplayedJourney,
		getSelectedData,
		getSelectionKeys,
		provideJourney,
		showJourney,
	} from "#lib/state/diagramSession.svelte.ts";
	import { untrack } from "svelte";
	import { browser } from "$app/env";
	import IconLeftArrow from "#lib/components/icons/IconLeftArrow.svelte";
	import { apiClient } from "#lib/api-client/apiClientFactory.ts";
	import JourneyDetailsWithMap from "#lib/components/JourneyDetailsWithMap.svelte";
	import JourneyOptions from "./JourneyOptions.svelte";
	import { m } from "#lib/paraglide/messages.js";

	const diagramApiClient = apiClient("GET", "diagram");

	if (page.data.formData !== undefined && page.data.diagramData !== undefined) {
		// lets the server render the loaded journey (no-op in the browser)
		provideJourney(page.data.formData, page.data.diagramData);
	}

	const displayedFormData = $derived(getDisplayedFormData());
	const displayedJourney = $derived(getDisplayedJourney());
	const selectedData = $derived(getSelectedData());
	const selectionKeys = $derived(getSelectionKeys());

	$effect.pre(() => {
		const { formData, diagramData } = page.data;
		if (browser && formData !== undefined && diagramData !== undefined) {
			// the url points to a journey that is not displayed yet => display it
			untrack(() => showJourney(formData, diagramData));
		}
	});

	const titleFormData = $derived(
		selectedData.isFullJourneySelected ? displayedFormData : undefined,
	);

	let { pageTitle, pageDescription } = $derived.by(() => {
		if (titleFormData === undefined) {
			return {
				pageTitle: "",
				pageDescription: m.journey_subtitle(),
			};
		}
		return {
			pageTitle: `${titleFormData.locations[0].value.name} — ${titleFormData.locations.at(-1)?.value.name}`,
			pageDescription: m.journey_subtitle_long({
				startLocation: titleFormData.locations[0]?.value.name ?? "",
				destination: titleFormData.locations.at(-1)?.value.name ?? "",
				date: dateToString(titleFormData.timeData.time, page.data.lang),
				departure: timeToString(titleFormData.timeData.time),
			}),
		};
	});

	const diagramUrl = $derived.by(() => {
		if (displayedFormData === undefined) {
			return "/";
		}

		return diagramApiClient.formatNonApiHref(
			diagramApiClient.formDataToRequestData(displayedFormData, selectionKeys),
			{ profileConfig: page.data.profileConfig },
		);
	});
</script>

<svelte:head>
	<title>Vahrplan - {m.journey()}{pageTitle.length > 0 ? ": " : ""}{pageTitle}</title>
	<meta
		name="title"
		content="Vahrplan - {m.journey()}{pageTitle.length > 0 ? ': ' : ''}{pageTitle}"
	/>
	<meta
		name="description"
		content={pageDescription.length > 0 ? m.journey_subtitle() : pageDescription}
	/>
</svelte:head>

<JourneyDetailsWithMap {displayedFormData} {displayedJourney} {selectedData}>
	{#snippet header()}
		<h1>{m.journey()}</h1>
		{#if page.data.formData === undefined && displayedFormData === undefined}
			<Warning>
				{m.journey_none_selected_journey_view()}
			</Warning>
		{/if}
	{/snippet}
	{#snippet backButton()}
		<a href={diagramUrl} class="hoverable hoverable--visible">
			<IconLeftArrow />
			{m.diagram()}
		</a>
	{/snippet}
	{#snippet options()}
		<JourneyOptions />
	{/snippet}
</JourneyDetailsWithMap>
