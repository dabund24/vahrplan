<script lang="ts">
	import type { ComponentProps, Snippet } from "svelte";
	import SingleSelect, { getTabId } from "#lib/components/SingleSelect.svelte";
	import type { LocalizedString } from "@inlang/paraglide-js";

	type Props = {
		label: LocalizedString; // accessible name of the tab list
		isContentPadded?: boolean;
		tabs: {
			title: LocalizedString; // for accessibility
			icon: Snippet; // the icon used
			content: Snippet; // the content associated with the tab
			isFullHeight?: boolean; // sets the height of the content to 100vh instead of 100%
		}[];
		tabEnvironment: Snippet<[Snippet, Snippet, number?]>;
		startingTab?: number;
	};

	const {
		label,
		isContentPadded = false,
		tabs,
		tabEnvironment,
		startingTab = 0,
	}: Props = $props();
	const tabsWithType: ComponentProps<SingleSelect<"icon">>["titles"] = $derived(
		tabs.map((tab) => ({
			title: tab.title,
			icon: tab.icon,
			type: "icon",
		})),
	);

	let activeTab = $derived(startingTab);

	const tabPanelId = $props.id();
</script>

{#snippet miniTabs()}
	<SingleSelect
		role="tablist"
		{label}
		{tabPanelId}
		titles={tabsWithType}
		bind:selected={activeTab}
	/>
{/snippet}

{#snippet tabContent()}
	<div
		id={tabPanelId}
		role="tabpanel"
		aria-labelledby={getTabId(tabPanelId, activeTab)}
		class:pad-content={isContentPadded}
		class:full-height={tabs[activeTab].isFullHeight}
	>
		{@render tabs[activeTab].content()}
	</div>
{/snippet}

{@render tabEnvironment(miniTabs, tabContent, activeTab)}

<style>
	.pad-content {
		padding: 0 1rem;
	}

	.full-height {
		position: absolute;
		top: 0;
		left: 0;
		width: 100vw;
		height: 100vh;
	}

	@media (display-mode: browser) {
		.full-height {
			/* safari would start scrolling otherwise */
			height: -webkit-fill-available;
		}
	}
</style>
