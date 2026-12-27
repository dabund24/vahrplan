<script lang="ts">
	import type { Route } from "#lib/components/navbar/util.ts";
	import IconLogo from "#lib/components/icons/IconLogo.svelte";
	import NavigationDrawer from "#lib/components/navbar/NavigationDrawer.svelte";
	import { basePath } from "../../../routes/[profile=profileId]/basePath.svelte";
	import { page } from "$app/state";
	import LanguageSelection from "#lib/components/navbar/LanguageSelection.svelte";
	import AppearanceDialog from "#lib/components/navbar/AppearanceDialog.svelte";
	import { m } from "#lib/paraglide/messages.js";

	type Props = {
		currentRoute: Route | null;
		diagramUrl?: string;
		journeyUrl?: string;
	};

	const { currentRoute, diagramUrl, journeyUrl }: Props = $props();
</script>

<div class="flex-row">
	<a
		class="hoverable flex-row hoverable--visible skip-navigation visually-hidden visually-hidden--focusable"
		href="#main"
	>
		{m.skip_navigation()}
	</a>
	<a class="hoverable flex-row logo" href={basePath(page)}>
		<IconLogo />
		Vahrplan
	</a>

	<AppearanceDialog />
	<LanguageSelection />
	<NavigationDrawer {currentRoute} {diagramUrl} {journeyUrl} />
</div>

<style>
	.logo {
		gap: 1rem;
		margin-right: auto;
	}
	a {
		text-decoration: none;
		align-items: center;
		font-weight: bold;
		padding: 0.5rem 1rem;
	}
</style>
