<script lang="ts">
	import { settings } from "#lib/state/settingStore.ts";
	import type { LineShape } from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";
	import type { Product } from "#lib/types.ts";

	type Props = {
		lineName?: string;
		productName?: string;
		product?: Product;
		direction?: string;
		lineShape?: LineShape;
		isAlert?: boolean;
	};

	const {
		lineName,
		productName,
		product,
		direction,
		lineShape,
		isAlert = false,
	}: Props = $props();

	function lineColorToCssColor(lineColor: LineShape["background"]): string | undefined {
		if (lineColor === undefined) {
			return undefined;
		}
		if (lineColor.type === "fixed") {
			return lineColor.value;
		}
		if (lineColor.type === "svg") {
			return `url(data:image/svg+xml,${lineColor.value}`;
		}
		if (
			lineColor.value === "background" ||
			lineColor.value === "foreground" ||
			lineColor.value === "product"
		) {
			return `var(--${lineColor.value}-color)`;
		}
		return `var(--accent--${lineColor.value})`;
	}
</script>

<span class="container limit-lines product--{product}">
	{#if lineShape !== undefined && $settings.general.isLineIcons}
		{@const background = lineColorToCssColor(lineShape.background)}
		{@const foregroundColor = lineColorToCssColor(lineShape.text)}
		{@const borderColor =
			lineShape.border === undefined ? "transparent" : lineColorToCssColor(lineShape.border)}
		<b>
			{lineShape.linePrefix}
			<span
				class="shape shape--{lineShape.shape} line-text"
				style:background
				style:color={foregroundColor}
				style:border-color={borderColor}
			>
				{lineShape.lineName}
			</span>
		</b>{:else}<b class="line-text">{lineName ?? productName}</b>{/if}{#if isAlert}<svg
			width="0.4rem"
			height="0.4rem"
			viewBox="0 0 2 2"
		>
			<circle cx="1" cy="1" r="1" fill="var(--accent--red)" />
		</svg>
	{/if}
	{#if direction !== undefined}
		<span class="direction">→ {direction}</span>
	{/if}
</span>

<style>
	.container {
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}
	.line-text {
		display: inline-block;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
		box-sizing: border-box;
		vertical-align: middle;
	}
	.shape {
		padding: 0 0.5em;
		border-width: 0.125em; /* 2px */
		border-style: solid;
		background-size: calc(100% + 0.25em) calc(100% + 0.25em) !important;
		background-position: -0.125em -0.125em !important;
		line-height: calc(1lh + 0.25em);
	}

	.shape--pill,
	.shape--circle {
		border-radius: 50vh;
	}
	.shape--rectangle-rounded-corner {
		border-radius: 0.25lh;
	}
	.shape--hexagon {
		clip-path: polygon(50% -100%, 100% 50%, 50% 200%, 0 50%);
	}
	.shape--trapezoid {
		clip-path: polygon(100% 0, 50% 250%, 0 0);
	}

	svg {
		display: inline;
		vertical-align: top;
		margin-left: 0.2rem;
	}

	.direction {
		vertical-align: middle;
	}
</style>
