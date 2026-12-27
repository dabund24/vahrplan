<script lang="ts">
	import type { KeyedItem, ParsedLocation } from "#lib/types.ts";
	import { DIAGRAM_MAX_COLUMNS } from "#lib/constants.ts";
	import { toast } from "#lib/state/toastStore.ts";
	import StationInput from "./StationInput.svelte";
	import StopActions from "./StopActions.svelte";
	import IconPlus from "#lib/components/icons/IconPlus.svelte";
	import { flip } from "svelte/animate";
	import { scale } from "svelte/transition";
	import { m } from "#lib/paraglide/messages.js";

	type Props = {
		stops: KeyedItem<ParsedLocation | undefined, number>[];
	};

	let { stops = $bindable() }: Props = $props();

	const isFirstStationDefined = $derived(stops[0]?.value !== undefined);
	const isLastStationDefined = $derived(stops.at(-1)?.value !== undefined);

	function removeVia(index: number): void {
		stops = [...stops.slice(0, index), ...stops.slice(index + 1, stops.length)];
	}
	function addVia(index: number): void {
		if (stops.length > DIAGRAM_MAX_COLUMNS) {
			toast(m.max_via_warning(), "red");
			return;
		}
		stops = [
			...stops.slice(0, index),
			{ value: undefined, key: Math.random() },
			...stops.slice(index, stops.length),
		];
	}
	function reverseStops(): void {
		stops = stops.reverse();
	}
</script>

<div class="location-inputs--outer flex-row">
	<ol
		class="location-inputs"
		class:first-station-defined={isFirstStationDefined}
		class:last-station-defined={isLastStationDefined}
	>
		{#each stops as stop, i (stop.key)}
			<li
				class="flex-row input-container"
				transition:scale
				onintrostart={(e) =>
					void (
						e.target instanceof Element &&
						e.target.classList.add("input-container--transitioning")
					)}
				onintroend={(e) =>
					void (
						e.target instanceof Element &&
						e.target.classList.remove("input-container--transitioning")
					)}
				onoutrostart={(e) =>
					void (
						e.target instanceof Element &&
						e.target.classList.add("input-container--transitioning")
					)}
				animate:flip={{ duration: 400 }}
			>
				<button
					class="add-button add-button--before hoverable hoverable--visible"
					type="button"
					onclick={() => void addVia(i)}
					title={m.add_stop()}
					tabindex={stop.value === undefined ? -1 : 0}
				>
					<IconPlus />
				</button>
				<StationInput
					bind:selectedLocation={stop.value}
					inputPlaceholder={i === 0
						? m.start_location()
						: i < stops.length - 1
							? m.via()
							: m.destination()}
					stationInputId={i}
				/>
				<StopActions
					stopNumber={i + 1}
					location={stop.value}
					isRemoveShown={i > 0 && i < stops.length - 1}
					isSwapShown={i === stops.length - 1}
					isAddShown={!(i === stops.length - 1 && stop.value === undefined)}
					onRemove={() => void removeVia(i)}
					onSwap={reverseStops}
					onAdd={() => void addVia(i + 1)}
				/>
			</li>
		{/each}
	</ol>
</div>

<style>
	.location-inputs--outer {
		--input-container-height: calc(2 * var(--line-width) + 1rem + 1lh);
		width: 30rem;
		max-width: 100%;
		align-items: center;
	}

	.location-inputs {
		width: 100%;
		margin: calc(var(--input-container-height) / 2 - var(--line-width)) 0;
	}

	.input-container {
		height: calc(2 * var(--line-width) + 1rem + 1lh);
		padding: calc(var(--line-width) / 2) 0 calc(var(--line-width) / 2)
			calc(2rem + 3 * var(--line-width));
		gap: var(--line-width);
		position: relative;
	}

	.add-button--before,
	.input-container :global(.add-button--after) {
		position: absolute;
		left: 0;
		top: 50%;
		z-index: 5;
		transition: scale 0.4s var(--cubic-bezier--regular);
	}

	.input-container:first-child :global(.remove-button) {
		visibility: hidden;
	}

	.input-container:not(:first-child) .add-button--before,
	.input-container:last-child :global(.remove-button),
	.input-container:not(:last-child) :global(.switch-button) {
		display: none;
	}

	.add-button--before,
	.input-container:last-child:nth-child(2) :global(.switch-button) {
		translate: 0 calc((var(--input-container-height) + var(--line-width)) / -2 - 50%);
	}
	.input-container :global(.add-button--after) {
		translate: 0 calc((var(--input-container-height) + var(--line-width)) / 2 - 50%);
	}

	.input-container:last-child:nth-child(2) :global(.switch-button) {
		translate: 0 calc((var(--input-container-height) + var(--line-width)) / -2);
	}

	.input-container :global(:is(.switch-button, .remove-button)) {
		align-self: center;
		transition: translate 0.4s var(--cubic-bezier--regular);
	}

	.location-inputs:not(.first-station-defined) .input-container:first-child .add-button--before {
		scale: 0;
	}

	.location-inputs:not(.last-station-defined)
		.input-container:last-child
		:global(.add-button--after) {
		scale: 0;
	}
</style>
