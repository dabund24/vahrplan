<script lang="ts">
	import type { LegBlock } from "#lib/types.ts";
	import Modal from "#lib/components/Modal.svelte";
	import Warning from "#lib/components/Warning.svelte";
	import IconInfo from "#lib/components/icons/IconInfo.svelte";
	import LineNameDirection from "#lib/components/LineNameDirection.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import ModalToggle from "#lib/components/ModalToggle.svelte";
	import IconBicycle from "#lib/components/icons/IconBicycle.svelte";
	import IconWheelchair from "#lib/components/icons/IconWheelchair.svelte";
	import IconReservation from "#lib/components/icons/IconReservation.svelte";

	type Props = {
		block: LegBlock;
	};

	let { block }: Props = $props();

	const { blockKey, lineShape, product, name, productName } = $derived(block);

	function loadFactorToString(loadFactor: NonNullable<LegBlock["loadFactor"]>): string {
		return `${m.journey_occupancy()}: ${
			{
				low: m.journey_occupancy_low(),
				medium: m.journey_occupancy_medium(),
				high: m.journey_occupancy_high(),
				"very-high": m.journey_occupancy_very_high(),
			}[loadFactor]
		}`;
	}

	function operatorToString(operator: NonNullable<LegBlock["operator"]>): string {
		return `${m.journey_operator()}: ${operator}`;
	}

	function cycleToString(cycle: NonNullable<LegBlock["cycle"]>): string {
		if (cycle.min === cycle.max) {
			return m.journey_cycle_single({ n: cycle.max });
		}
		return m.journey_cycle_range({ m: cycle.min, n: cycle.max });
	}

	function tripNumberToString(tripNumber: NonNullable<LegBlock["tripNumber"]>): string {
		return `${m.journey_trip_number()}: ${tripNumber}`;
	}

	const info = $derived.by(() => {
		const info: LegBlock["info"] = block.info;
		if (block.loadFactor !== undefined) {
			info.hints.push(loadFactorToString(block.loadFactor));
		}
		if (block.operator !== undefined) {
			info.hints.push(operatorToString(block.operator));
		}
		if (block.cycle !== undefined) {
			info.hints.push(cycleToString(block.cycle));
		}
		if (block.tripNumber !== undefined) {
			info.hints.push(tripNumberToString(block.tripNumber));
		}
		return info;
	});
</script>

{#if info.statuses.length > 0 || info.hints.length > 0}
	{@const isNoStatuses = info.statuses.length === 0}
	<ModalToggle showModalKey="showTripInfoModal{blockKey}">
		<span class="padded-top-bottom flex-row">
			{#if !isNoStatuses}
				<IconInfo color="red" />
			{/if}
			{#if info.isBikeAllowed}
				<IconBicycle />
			{/if}
			{#if info.isWheelchairAccessible}
				<IconWheelchair />
			{/if}
			{#if info.isReservationRequired}
				<IconReservation />
			{/if}
			{#if isNoStatuses}
				<IconInfo />
			{/if}
		</span>
	</ModalToggle>
{/if}

<Modal showModalKey={`showTripInfoModal${blockKey}`}>
	{#snippet title()}
		<LineNameDirection lineName={name} {productName} {product} {lineShape} />
	{/snippet}

	<ul class="padded-top-bottom">
		{#each info.statuses as warningText, i (i)}
			<li>
				<Warning color="red">
					{warningText}
				</Warning>
			</li>
		{/each}
		{#if info.isBikeAllowed}
			<Warning>
				{#snippet icon()}
					<IconBicycle />
				{/snippet}
				{m.journey_trip_info_bicycle()}
			</Warning>
		{/if}
		{#if info.isWheelchairAccessible}
			<Warning>
				{#snippet icon()}
					<IconWheelchair />
				{/snippet}
				{m.journey_trip_info_wheelchair()}
		 	</Warning>
		{/if}
		{#if info.isReservationRequired}
			<Warning>
				{#snippet icon()}
					<IconReservation />
				{/snippet}
				{m.journey_trip_info_reservation()}
			</Warning>
		{/if}
		{#each info.hints as warningText, i (i)}
			<li>
				<Warning>
					{warningText}
				</Warning>
			</li>
		{/each}
	</ul>
</Modal>

<style>
	.flex-row {
		gap: 0.5rem;
	}
</style>
