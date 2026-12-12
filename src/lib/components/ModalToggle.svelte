<script lang="ts">
	import type { Snippet } from "svelte";
	import { goto } from "$app/navigation";

	type Props = {
		children: Snippet;
		showModalKey: keyof App.PageState;
		title?: string;
	};

	let { children, showModalKey, title }: Props = $props();

	function handleButtonClick(): Promise<void> {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		return goto("", { shallow: true, state: { [showModalKey]: true } });
	}
</script>

<button
	type="button"
	{title}
	aria-label={title}
	class="hoverable hoverable--visible"
	onclick={handleButtonClick}
>
	{@render children()}
</button>

<style>
	button {
		padding: 0 0.5rem;
	}
</style>
