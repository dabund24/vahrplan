<script lang="ts">
	import type { LocalizedString } from "@inlang/paraglide-js";
	import type { Snippet } from "svelte";

	type Props = {
		toggleName: LocalizedString;
		isToggled: boolean;
		icon?: Snippet;
		customCssClass?: string;
	};

	let { toggleName, isToggled = $bindable(), icon, customCssClass }: Props = $props();

	function toggle(): void {
		isToggled = !isToggled;
	}
</script>

<button
	type="button"
	class="hoverable flex-row {customCssClass ?? ''}"
	aria-pressed={isToggled}
	onclick={toggle}
>
	{#if icon !== undefined}
		{@render icon()}
	{/if}
	{toggleName}
</button>

<style>
	button {
        width: fit-content;
		border: var(--border);
		border-radius: 50vh;
		padding: 0.5rem 0.75rem;
		align-items: center;
		gap: 0.5rem;
	}

	button[aria-pressed="true"] {
		border-color: var(--accent-color);
	}
</style>
