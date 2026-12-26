<script lang="ts">
	import IconInfo from "#lib/components/icons/IconInfo.svelte";
	import type { Snippet } from "svelte";

	type Props = { color?: string; icon?: Snippet; children: Snippet };

	let { color, icon, children }: Props = $props();
</script>

<div class="padded-top-bottom text--{color} flex-row">
	{#if icon}
		{@render icon()}
	{:else}
		<IconInfo {color} />
	{/if}
	<span>
		{@render children()}
	</span>
</div>

<style>
	.flex-row {
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		& > :global(:first-child) {
			flex-shrink: 0;
		}
	}

	span :global(svg) {
		display: inline-block;
		vertical-align: middle;
	}
</style>
