<script lang="ts">
	import type { Snippet } from "svelte";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";

	type Props = {
		children: Snippet;
		showModalKey: keyof App.PageState;
		title?: string;
		isNotVisible?: boolean;
	};

	let { children, showModalKey, title, isNotVisible = false }: Props = $props();

	async function handleButtonClick(): Promise<void> {
		const url = page.url.href;
		const hashIndex = url.indexOf("#");
		if (hashIndex !== -1) {
			// remove hash from url
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			await goto(url.substring(0, url.indexOf("#")), { shallow: true, replace: true });
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		return goto("", { shallow: true, state: { ...page.state, [showModalKey]: true } });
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
