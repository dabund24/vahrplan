<script lang="ts">
	import SingleSelect, { getTabId } from "#lib/components/SingleSelect.svelte";
	import type { Snippet } from "svelte";
	import type { LocalizedString } from "@inlang/paraglide-js";

	type Props = {
		label: LocalizedString;
		isAtTopOnMobile?: boolean;
		isBelowHeader?: boolean;
		tabs: {
			title: LocalizedString;
			content: Snippet;
		}[];
	};

	const { label, isAtTopOnMobile = false, isBelowHeader = false, tabs }: Props = $props();

	let activeTab = $state(0);

	const tabPanelId = $props.id();
</script>

<div
	class="tabs actions--mobile actions--desktop"
	class:always-top={isAtTopOnMobile}
	class:below-header={isBelowHeader}
>
	<SingleSelect
		role="tablist"
		{label}
		{tabPanelId}
		hasNoSidePadding={true}
		titles={tabs.map((tab) => ({ type: "text", title: tab.title }))}
		bind:selected={activeTab}
	/>
</div>

<div id={tabPanelId} role="tabpanel" aria-labelledby={getTabId(tabPanelId, activeTab)}>
	{@render tabs[activeTab].content()}
</div>

<style>
	@media screen and (max-width: 999px) {
		.always-top {
			position: sticky;
			top: 0;
			padding: 0.25rem 0;
			width: calc(100% + 1rem);
			margin: 0 -0.5rem 0.5rem;
		}
	}

	.below-header {
		top: calc(3.5rem + 4px);
	}
</style>
