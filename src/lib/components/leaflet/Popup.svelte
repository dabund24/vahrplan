<script lang="ts">
	import L from "leaflet";
	import { getContext, onDestroy, onMount, type Snippet } from "svelte";
	import type { PopupData } from "#lib/types.ts";
	import Time from "#lib/components/Time.svelte";
	import NameDelayPlatform from "#lib/components/journeys/NameDelayPlatform.svelte";
	import "./popup.css";
	import IconFiller from "#lib/components/icons/IconFiller.svelte";
	import Duration from "#lib/components/Duration.svelte";
	import LineNameDirection from "#lib/components/LineNameDirection.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import { capFirstLetter } from "#lib/util.ts";

	type Props = {
		popupData: PopupData;
		// the icon to be displayed in the popup
		children?: Snippet;
	};

	let { popupData, children }: Props = $props();
	let popup: L.Popup | undefined;
	let popupElement: HTMLElement;

	const { getLayer }: { getLayer: () => L.Layer | undefined } = getContext("layer");
	const layer = getLayer();

	onMount(() => {
		popup = L.popup({ className: "map__popup", closeButton: false }).setContent(popupElement);

		if (layer !== undefined) {
			layer.bindPopup(popup);
		}
	});

	$effect(() => void popup?.setContent(popupElement));

	onDestroy(() => {
		layer?.unbindPopup();
		popup?.remove();
		popup = undefined;
	});
</script>

<div bind:this={popupElement} class="flex-row popup__content">
	{#if popupData.type === "line"}
		<Duration duration={popupData.duration} />
		<div class="product--{popupData.product} line--vertical line--product"></div>
		<span>
			<LineNameDirection
				lineName={popupData.name}
				productName={popupData.productName}
				product={popupData.product}
				direction={popupData.direction}
				lineShape={popupData.lineShape}
			/>
		</span>
	{:else if popupData.type === "walk"}
		<Duration duration={popupData.duration} />
		<div class="filler-icon">
			<IconFiller type="walk" isSmallIcon={true} />
		</div>
		<span>
			{#if popupData.distance !== undefined && popupData.walkingTime !== undefined}
				{popupData.distance}m {m.journey_by_foot()} ({m.journey_approx()}
				<i>{popupData.walkingTime}min</i>)
			{:else}
				{capFirstLetter(m.journey_by_foot())}
			{/if}
		</span>
	{:else if popupData.type === "onward-journey"}
		<Duration duration={popupData.duration} />
		<div class="filler-icon">
			<IconFiller type="onward-journey" isSmallIcon={true} />
		</div>
		<span>
			{m.journey_to_next_station()}{#if popupData.recommendedAction !== undefined},
				{popupData.recommendedAction}
			{/if}
			({(popupData.distance - (popupData.distance % 100)) / 1000}km, {m.journey_approx()}
			<i>{popupData.travelTime}min</i>)
		</span>
	{:else}
		{#if popupData.transitData.time.arrival !== undefined || popupData.transitData.time.departure !== undefined}
			<Time time={popupData.transitData.time} />
		{/if}
		<div class="flex-column middle">
			<div class="line--vertical product--{popupData.product1} line--product"></div>
			<div class="icon product--{popupData.product1 ?? popupData.product2}">
				{@render children?.()}
			</div>
			<div class="line--vertical product--{popupData.product2} line--product"></div>
		</div>
		<NameDelayPlatform transitData={popupData.transitData} />
	{/if}
</div>

<style>
	.flex-row {
		gap: calc(1rem - 4px);
		align-items: center;
	}
	.icon {
		margin: -16px 0;
		display: flex;
		position: relative;
	}
	.middle {
		display: flex;
		width: 16px;
		justify-content: center;
		align-items: center;
		flex-shrink: 0;
		& > * {
			flex-shrink: 0;
			width: 16px;
		}
	}
	.filler-icon {
		display: flex;
		margin: auto -6px;
		flex-shrink: 0;
	}
	.line--vertical {
		margin: 0 auto;
		min-height: calc(var(--line-length--vertical));
		flex-shrink: 0;
	}
</style>
