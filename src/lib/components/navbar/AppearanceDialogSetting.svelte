<script lang="ts" generics="T extends keyof Settings['appearance']">
	import type { LocalizedString } from "@inlang/paraglide-js";
	import type { Snippet } from "svelte";
	import type { Settings } from "#lib/state/settingStore.ts";

	type Props = {
		title: LocalizedString;
		settingKey: T;
		selectedValue: Settings["appearance"][T];
		settings: {
			buttonContent: Snippet;
			title: LocalizedString;
			value: Settings["appearance"][T];
		}[];
	};

	let { title, settingKey, selectedValue = $bindable(), settings }: Props = $props();

	const labelId = $derived(`setting-label__${settingKey}`);

	let buttons: HTMLButtonElement[] = $state([]);

	function select(value: Settings["appearance"][T]): void {
		selectedValue = value;
	}

	function onkeydown(event: KeyboardEvent): void {
		let offset: number;
		switch (event.key) {
			case "ArrowRight":
			case "ArrowDown":
				offset = 1;
				break;
			case "ArrowLeft":
			case "ArrowUp":
				offset = -1;
				break;
			default:
				return;
		}
		event.preventDefault();
		const currentIndex = settings.findIndex(({ value }) => value === selectedValue);
		const newIndex = (currentIndex + offset + settings.length) % settings.length;
		select(settings[newIndex].value);
		buttons[newIndex].focus();
	}
</script>

<div class="padded-top-bottom" role="radiogroup" aria-labelledby={labelId}>
	<b id={labelId}>{title}</b>
	<div class="flex-row padded-top-bottom">
		{#each settings as { buttonContent, title, value }, i (value)}
			<button
				bind:this={buttons[i]}
				type="button"
				class="hoverable"
				role="radio"
				tabindex={value === selectedValue ? 0 : -1}
				aria-checked={value === selectedValue}
				{title}
				aria-label={title}
				onclick={() => void select(value)}
				{onkeydown}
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
