<script lang="ts">
	import JourneyDiagram from "./JourneyDiagram.svelte";
	import MainForm from "../MainForm.svelte";
	import SplitPane from "#lib/components/splitPane/SplitPane.svelte";
	import JourneyDiagramSkeleton from "./JourneyDiagramSkeleton.svelte";
	import JourneySummary from "./JourneySummary.svelte";
	import Journeys from "#lib/components/journeys/Journeys.svelte";
	import { page } from "$app/state";
	import { browser } from "$app/env";
	import { type ComponentProps, type Snippet } from "svelte";
	import MiniTabs from "#lib/components/MiniTabs.svelte";
	import IconMap from "#lib/components/icons/IconMap.svelte";
	import IconJourneyInfo from "#lib/components/icons/IconJourneyInfo.svelte";
	import { dateToString } from "#lib/util.ts";
	import { timeToString } from "#lib/util.js";
	import { settings } from "#lib/state/settingStore.ts";
	import JourneyOptions from "../journey/JourneyOptions.svelte";
	import TicketModal from "#lib/components/TicketModal.svelte";
	import {
		getDisplayedFormData,
		searchDiagram,
		type DisplayedFormData,
	} from "#lib/state/displayedFormData.svelte.js";
	import { getDiagramData } from "#lib/state/diagramData.svelte.js";
	import { getDisplayedJourney } from "#lib/state/displayedJourney.svelte.js";
	import ScrollButton from "./ScrollButton.svelte";
	import SvgDiagram from "./SvgDiagram.svelte";
	import IconTimeAxes from "#lib/components/icons/IconTimeAxes.svelte";
	import IconHome from "#lib/components/icons/IconHome.svelte";
	import SvgDiagramSkeleton from "./SvgDiagramSkeleton.svelte";
	import ProfileChips from "#lib/components/profiles/ProfileChips.svelte";
	import { getSelectedData } from "#lib/state/selectedData.svelte.js";
	import type { JourneyNodesWithRefs } from "#lib/server/journey-data/JourneyDataService.ts";
	import JourneyDiagramDateIndicator from "./JourneyDiagramDateIndicator.svelte";
	import { m } from "#lib/paraglide/messages.js";

	let displayedFormData = $derived(page.data.formData ?? getDisplayedFormData());
	const displayedJourney = $derived(getDisplayedJourney());
	const selectedData = $derived(getSelectedData());
	const diagramData = $derived(getDiagramData());

	let { pageTitle, pageDescription } = $derived.by(() => {
		const { departure, locations } = displayedJourney;
		if (locations.length === 0) {
			return {
				pageTitle: m.diagram(),
				pageDescription: m.diagram_subtitle(),
			};
		}
		const viaString =
			locations.length <= 2
				? ""
				: ` ${m.diagram_via()} ${locations
						.slice(1, -1)
						.map((location) => location.value.name)
						.reduce(
							(acc, name, i, array) =>
								`${acc}${i === array.length - 1 ? ` ${m.diagram_and()}` : ","} ${name}`,
						)}`;
		return {
			pageTitle:
				`${m.diagram()}: ` +
				locations
					.map((location) => location.value.name)
					.reduce((acc, name) => `${acc} – ${name}`),
			pageDescription: m.diagram_subtitle_long({
				startLocation: locations[0]?.value.name ?? "",
				vias: viaString,
				destination: locations.at(-1)?.value.name ?? "",
				departure: dateToString(departure, page.data.lang),
				date: timeToString(departure),
			}),
		};
	});

	let windowWidth: number = $state(0);

	let isShowSplitPane = $derived(windowWidth >= 1000);

	$effect.pre(() => resetDiagram(page.data.formData));

	function resetDiagram(initialFormData: DisplayedFormData | undefined): void {
		if (browser && initialFormData !== undefined) {
			const pageData = page.data;
			pageData.formData = undefined;
			// initialize the diagram
			void searchDiagram(initialFormData);
		}
	}

	function computeFirstDepartureDifferentDate(
		columns: JourneyNodesWithRefs[],
	): string | undefined {
		const firstDepartureDate = columns[0]?.journeys[0]?.departureTime?.time;
		const formDataDate = displayedFormData?.timeData?.time;
		if (
			firstDepartureDate !== undefined &&
			formDataDate !== undefined &&
			new Date(firstDepartureDate).getDate() !== new Date(formDataDate).getDate()
		) {
			return firstDepartureDate;
		}
		return undefined;
	}

	const diagramTabData: ComponentProps<typeof MiniTabs>["tabs"] = [
		{
			title: m.diagram_standard_view(),
			icon: schematicIcon,
			content: schematicTabContent,
		},

		{
			title: m.diagram_coordinate_system_view(),
			icon: timeSpaceIcon,
			content: timeSpaceTabContent,
		},
	];
</script>

{#snippet schematicIcon()}
	<IconHome />
{/snippet}

{#snippet schematicTabContent()}
	{#await diagramData}
		<ScrollButton isClickable={false} scrollDirection="earlier" />
		<JourneyDiagramSkeleton depth={(displayedFormData?.locations.length ?? 1) - 1} />
		<ScrollButton isClickable={false} scrollDirection="later" />
	{:then { tree, columns, isNew }}
		<ScrollButton
			isClickable={(columns[0]?.earlierRef ?? "") !== ""}
			scrollDirection="earlier"
		/>
		{@const firstDepartureDifferentDate = computeFirstDepartureDifferentDate(columns)}
		{#if firstDepartureDifferentDate !== undefined}
			<JourneyDiagramDateIndicator time={firstDepartureDifferentDate} />
		{/if}

		<JourneyDiagram nodes={tree} {columns} {isNew} />

		<ScrollButton isClickable={(columns[0]?.laterRef ?? "") !== ""} scrollDirection="later" />
	{:catch err}
		{err}
	{/await}
{/snippet}

{#snippet timeSpaceIcon()}
	<IconTimeAxes />
{/snippet}

{#snippet timeSpaceTabContent()}
	{#await diagramData}
		<ScrollButton isClickable={false} isTextHidden={true} scrollDirection="earlier" />
		<SvgDiagramSkeleton columnCount={(displayedFormData?.locations.length ?? 2) - 1} />
		<ScrollButton isClickable={false} isTextHidden={true} scrollDirection="later" />
	{:then { columns, svgData, isNew }}
		<ScrollButton
			isClickable={(columns[0]?.earlierRef ?? "") !== ""}
			isTextHidden={true}
			scrollDirection="earlier"
		/>

		<SvgDiagram {svgData} {isNew} formDate={displayedFormData?.timeData.time} />

		<ScrollButton
			isClickable={(columns[0]?.laterRef ?? "") !== ""}
			isTextHidden={true}
			scrollDirection="later"
		/>
	{/await}
{/snippet}

<svelte:head>
	<title>Vahrplan - {pageTitle}</title>
	<meta name="title" content="Vahrplan - {pageTitle}" />
	<meta name="description" content={pageDescription} />
</svelte:head>

<h1 class="visually-hidden">{m.diagram()}</h1>

<div class="split-container" bind:clientWidth={windowWidth}>
	<SplitPane
		min="360px"
		max={isShowSplitPane ? "-360px" : "100%"}
		pos={isShowSplitPane ? "-30rem" : "100%"}
		isDisabled={!isShowSplitPane}
	>
		{#snippet leftPane()}
			<div
				class="main-application flex-column"
				style:--connection-count={(displayedFormData?.locations.length ?? 1) - 1}
			>
				<section class="form">
					<ProfileChips />
					<MainForm initialFormData={displayedFormData} />
				</section>
				<section class="diagram">
					{#if displayedFormData !== undefined}
						<MiniTabs tabs={diagramTabData}>
							{#snippet tabEnvironment(
								miniTabs: Snippet,
								tabContent: Snippet,
								activeTab?: number,
							)}
								<JourneySummary
									miniTabsSnippet={miniTabs}
									activeSummaryTab={activeTab}
								/>
								{@render tabContent()}
							{/snippet}
						</MiniTabs>
					{/if}
				</section>
			</div>
		{/snippet}
		{#snippet rightPane()}
			<div class="journey-preview">
				{#if isShowSplitPane}
					{#snippet detailsIcon()}
						<IconJourneyInfo />
					{/snippet}
					{#snippet journeyOverview()}
						<Journeys {displayedJourney} {selectedData} />
					{/snippet}
					{#snippet mapIcon()}
						<IconMap />
					{/snippet}
					{#snippet map()}
						{#await import("#lib/components/leaflet/Leaflet.svelte") then { default: Leaflet }}
							<Leaflet {displayedFormData} {displayedJourney} {selectedData} />
						{/await}
					{/snippet}
					<MiniTabs
						tabs={[
							{
								title: m.journey_classic_view(),
								icon: detailsIcon,
								content: journeyOverview,
							},
							{ title: m.journey_map_view(), icon: mapIcon, content: map },
						]}
						startingTab={$settings.general.journeyDetailsStandardView === "classic"
							? 0
							: 1}
					>
						{#snippet tabEnvironment(miniTabSelector: Snippet, tabContent: Snippet)}
							<div class="flex-row journey-actions actions--desktop">
								{@render miniTabSelector()}
								<JourneyOptions />
								<TicketModal />
							</div>
							{@render tabContent()}
						{/snippet}
					</MiniTabs>
				{/if}
			</div>
		{/snippet}
	</SplitPane>
</div>

<style>
	.form {
		position: sticky;
		left: 0.75rem;
		z-index: 600;
		max-width: calc(100vw - 1.5rem);
	}
	.diagram {
		margin: 0 auto;
		/* vertical lines separating sub-journeys */
		background-image: linear-gradient(
			to right,
			var(--foreground-color--very-transparent) 1px,
			var(--background-color) 1px calc(100% - 1px),
			var(--foreground-color--very-transparent) calc(100% - 1px)
		);
		background-size: calc(var(--diagram-width) / var(--connection-count)) 100%;
		background-repeat: repeat;
		&:has(:global(#journey-summary.has-svg-diagram)) {
			background-position-x: var(--diagram--beginning-end-offset);
		}

		/* cover vertical lines at very right and at very left */
		outline: var(--background-color) solid 4px;
		outline-offset: -3px;
	}
	.split-container {
		height: 100%;
	}

	section {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}

	.journey-preview {
		position: relative;
		padding: 0 1rem 1rem;
	}

	/*
		TODO automatic font sizing: font-size: min(1rem, .09 * var(--display-width) / var(--connection-count));
	*/

	.main-application {
		padding: 0 0.5rem 0.5rem;
		overscroll-behavior-x: chain;
		box-sizing: border-box;
		--diagram--beginning-end-offset: calc(var(--line-width) / 2 + 0.5rem + 2.2ch);
		--connection-width--min-threshold: 11em;
		--connection-width--max-threshold: 40em;
		--display-width: calc(100vw - 2rem - 8px);
		--connection-width: clamp(
			var(--connection-width--min-threshold),
			calc(var(--display-width) / var(--connection-count)),
			var(--connection-width--max-threshold)
		);
		--diagram-width: calc(var(--connection-width) * var(--connection-count));
		&:has(:global(#journey-summary.has-svg-diagram)) {
			/* first and last columns of svg diagram are slightly wider, so make them smaller here */
			--diagram-width: calc(
				var(--connection-width) * var(--connection-count) - 2 *
					var(--diagram--beginning-end-offset)
			);
			--diagram--beginning-end-offset: calc(4.4ch * 0.8 + var(--line-width));
		}
		min-width: fit-content;
		margin: auto;
	}

	.journey-actions {
		justify-content: space-between;
	}

	@media screen and (min-width: 1000px) {
		.form {
			left: 0;
		}
		.main-application {
			padding: 0 0.5rem calc(env(safe-area-inset-bottom) + 1rem);
			container-type: inline-size;
			--display-width: calc(100cqw - 1.5rem);
			width: auto;
			min-width: 0;
		}
		.journey-preview {
			padding-bottom: calc(env(safe-area-inset-bottom) + 1rem);
		}
	}
</style>
