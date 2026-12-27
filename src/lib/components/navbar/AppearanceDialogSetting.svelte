<script lang="ts" generics="T extends keyof Settings['general']">
	import type { LocalizedString } from "@inlang/paraglide-js";
	import type { Snippet } from "svelte";
	import type { Settings } from "#lib/state/settingStore.ts";

	type Props = {
		title: LocalizedString;
		settingKey: T;
		selectedValue: Settings["general"][T];
		settings: {
			buttonContent: Snippet;
			title: LocalizedString;
			value: Settings["general"][T];
		}[];
	};

	let { title, settingKey, selectedValue = $bindable(), settings }: Props = $props();

	const labelId = $derived(`setting-label__${settingKey}`);

	function select(value: Settings["general"][T]): void {
		selectedValue = value;
	}
</script>

<div class="padded-top-bottom" role="radiogroup" aria-labelledby={labelId}>
	<b id={labelId}>{title}</b>
	<div class="flex-row padded-top-bottom">
		{#each settings as { buttonContent, title, value } (value)}
			<button
				class="hoverable"
				role="radio"
				tabindex="0"
				aria-checked={value === selectedValue}
				{title}
				aria-label={title}
				onclick={() => void select(value)}
			>
				{@render buttonContent()}
			</button>
		{/each}
	</div>
</div>

<style>
	button[aria-checked="true"] {
		border-color: var(--accent-color);
	}
</style>
