<script
	lang="ts"
	generics="T extends keyof {[K in keyof App.PageState as App.PageState[K] extends number | undefined? K : never]: undefined}"
>
	import type { ComponentProps, Snippet } from "svelte";
	import SingleSelect, { getTabId } from "#lib/components/SingleSelect.svelte";
	import type { LocalizedString } from "@inlang/paraglide-js";
	import { page } from "$app/state";
	import { goto } from "$app/navigation";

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
		showTabKey?: T;
	};

	const {
		label,
		isContentPadded = false,
		tabs,
		tabEnvironment,
		startingTab = 0,
		showTabKey = undefined,
	}: Props = $props();
	const tabsWithType: ComponentProps<SingleSelect<"icon">>["titles"] = $derived(
		tabs.map((tab) => ({
			title: tab.title,
			icon: tab.icon,
			type: "icon",
		})),
	);

	let activeTab = $derived(
		showTabKey !== undefined ? (page.state[showTabKey] ?? startingTab) : startingTab,
	);

	function setActiveTab(newTab: number): void {
		activeTab = newTab;
		if (showTabKey === undefined || page.state[showTabKey] === newTab) {
			return;
		}
		// eslint-disable-next-line svelte/no-navigation-without-resolve
		void goto("", {
			shallow: true,
			state: { ...page.state, [showTabKey]: newTab },
		});
	}

	const tabPanelId = $props.id();
</script>

{#snippet miniTabs()}
	<SingleSelect
		role="tablist"
		{label}
		{tabPanelId}
		titles={tabsWithType}
		bind:selected={(): number => activeTab, setActiveTab}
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
