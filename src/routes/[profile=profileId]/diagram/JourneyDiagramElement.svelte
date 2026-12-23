<script lang="ts">
	import type { SubJourney } from "#lib/types.ts";
	import Time from "#lib/components/Time.svelte";
	import { isSameLocalDay } from "#lib/util.ts";
	import { getSelectedData, toggleJourneySelection } from "#lib/state/diagramSession.svelte.ts";
	import JourneyDiagramDateIndicator from "./JourneyDiagramDateIndicator.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import IconPedestrian from "#lib/components/icons/IconPedestrian.svelte";
	import IconRightArrow from "#lib/components/icons/IconRightArrow.svelte";

	type Props = {
		subJourney: SubJourney;
		nextJourney?: SubJourney;
		isNew: boolean;
		columnIndex: number;
		rowIndex: number;
	};

	let { subJourney, nextJourney, isNew, columnIndex, rowIndex }: Props = $props();

	const selectedData = $derived(getSelectedData());

	let displayedBlocks = $derived(subJourney.blocks.filter((block) => block.type === "leg"));

	let isSelected = $derived(rowIndex === selectedData.selectedJourneys[columnIndex]);

	function handleDiagramElementClick(): void {
		toggleJourneySelection(columnIndex, rowIndex);
	}

	function getLegWidth(duration: number): number {
		return Math.log2(duration + 2);
	}

	function computeNextJourneyDifferentDateDeparture(): string | undefined {
		const departure = subJourney.departureTime?.time;
		const nextJourneyDeparture = nextJourney?.departureTime?.time;
		if (
			departure === undefined ||
			nextJourneyDeparture === undefined ||
			isSameLocalDay(departure, nextJourneyDeparture)
		) {
			return undefined;
		}

		return nextJourneyDeparture;
	}

	const nextJourneyDifferentDepartureDate = $derived(computeNextJourneyDifferentDateDeparture());
</script>

<div class="flex-column diagram-element-wrapper">
	<button
		type="button"
		class="flex-row diagram-element hoverable"
		class:is-new={isNew}
		aria-current={isSelected}
		onclick={handleDiagramElementClick}
		title={m.diagram_toggle_connection_selection()}
	>
		<span class="time">
			<Time time={{ departure: subJourney.departureTime }} />
		</span>
		<span class="flex-row legs">
			{#if subJourney.blocks.at(0)?.type === "location"}
				{@const secondBlockType = subJourney.blocks.at(1)?.type}
				{#if secondBlockType === "walk"}
					<IconPedestrian />
				{:else if secondBlockType === "onward-journey"}
					<IconRightArrow />
				{/if}
			{/if}
			{#each displayedBlocks as block (block.blockKey)}
				<svelte:element
					this={block.attribute === "cancelled" ? "s" : "span"}
					class="leg product--{block.product}"
					class:cancelled={block.attribute === "cancelled"}
					style="--duration: {getLegWidth(block.duration)}"
				>
					<span class="leg__name--long">{block.name}</span>
					<span class="leg__name--short">{block.productName}</span>
				</svelte:element>
			{/each}
			{#if subJourney.blocks.at(-1)?.type === "location"}
				{@const secondToLastBlockType = subJourney.blocks.at(-2)?.type}
				{#if secondToLastBlockType === "walk"}
					<IconPedestrian />
				{:else if secondToLastBlockType === "onward-journey"}
					<IconRightArrow />
				{/if}
			{/if}
		</span>
		<span class="time">
			<Time time={{ arrival: subJourney.arrivalTime }} />
		</span>
	</button>
	{#if nextJourneyDifferentDepartureDate !== undefined}
		<JourneyDiagramDateIndicator time={nextJourneyDifferentDepartureDate} />
	{/if}
</div>

<style>
	.time {
		border-width: 1px calc(var(--line-width) / 2);
		border-color: transparent;
		border-style: solid;
		padding: 0 8px;
		&:first-child {
			grid-area: left;
		}
		&:last-child {
			grid-area: right;
		}
	}

	.diagram-element {
		container-type: inline-size;
		container-name: diagram-element;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-rows: auto auto;
		grid-template-areas:
			"left center right"
			"bottom bottom bottom";
		width: calc(var(--connection-width) + 2 * var(--line-width));
		margin: 0 calc(-1 * var(--line-width));
		position: relative;
		height: fit-content;
		border-radius: 50vh;
		padding: var(--line-width) 0;
		text-align: center;
		align-items: stretch;
		transition: border-radius 0.4s;
		&[aria-current="true"] {
			border-color: var(--accent-color);
		}
		&.is-new {
			animation: 10s highlight-new-journey;
		}
	}

	@keyframes highlight-new-journey {
		0% {
			background-color: var(--foreground-color--transparent);
		}
		60% {
			background-color: var(--foreground-color--transparent);
		}
		100% {
			background-color: transparent;
		}
	}

	:global(
			.diagram-box:has(
				> .diagram-column
					> :first-child
					> .diagram-element-wrapper
					> .diagram-element[aria-current="true"]
			)
		)
		> .diagram-element-wrapper
		> .diagram-element[aria-current="true"] {
		border-top-right-radius: 0;
		border-bottom-right-radius: 0;
		border-right-color: transparent;
	}

	:global(
			.diagram-box:has(> .diagram-element-wrapper > .diagram-element[aria-current="true"])
				> .diagram-column
				> :first-child
		)
		> .diagram-element-wrapper
		> .diagram-element[aria-current="true"] {
		border-top-left-radius: 0;
		border-bottom-left-radius: 0;
		border-left-color: transparent;
	}

	.legs {
		width: 100%;
		gap: var(--line-width);
		margin: 0;
		grid-area: center;
		align-items: center;
		box-sizing: border-box;
	}

	.leg {
		width: 100%;
		flex: var(--duration);
		text-align: center;
		align-self: stretch;
		background-color: var(--product-color--alt);
		display: -webkit-box;
		-webkit-line-clamp: 1;
		line-clamp: 1;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-overflow: ellipsis;
		--border-color: var(--product-color);
		border: var(--border-color) solid 1px;
		&:first-child {
			border-top-left-radius: 50vh;
			border-bottom-left-radius: 50vh;
		}
		&:last-child {
			border-top-right-radius: 50vh;
			border-bottom-right-radius: 50vh;
		}
		&.cancelled {
			color: var(--accent--red);
			border-style: dashed;
			background-color: var(--background-color);
		}
	}

	.leg__name--short {
		display: none;
	}

	@container diagram-element (width < 20em) {
		.legs {
			grid-area: bottom;
			padding: 0 calc(var(--line-width) / 2 + 8px);
		}
	}

	:global(:root[data-theme="dark"]),
	:global(:root[data-theme="midnight"]) {
		.time {
			border-width: calc(var(--line-width) / 2);
		}
		.leg {
			background-color: var(--background-color);
			border-width: calc(var(--line-width) / 2);
		}
	}

	@media (prefers-color-scheme: dark) {
		:global(:root[data-theme="system"]) {
			.time {
				border-width: calc(var(--line-width) / 2);
			}
			.leg {
				background-color: var(--background-color);
				border-width: calc(var(--line-width) / 2);
			}
		}
	}
</style>
