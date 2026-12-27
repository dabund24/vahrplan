<script lang="ts">
	import type { Snippet } from "svelte";
	import { goto } from "$app/navigation";

	type Props = {
		children: Snippet;
		showModalKey: keyof App.PageState;
		title?: string;
		isNotVisible?: boolean;
	};

	let { children, showModalKey, title, isNotVisible = false }: Props = $props();

	function handleButtonClick(): Promise<void> {
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		return goto("", { shallow: true, state: { [showModalKey]: true } });
	}
</script>

<button
	type="button"
	{title}
	aria-label={title}
	class="hoverable"
	class:hoverable--visible={!isNotVisible}
	onclick={handleButtonClick}
>
	{@render children()}
</button>

<style>
	button {
		padding: 0 0.5rem;
	}
</style>
