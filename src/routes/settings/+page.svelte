<script lang="ts">
	import Setting from "#lib/components/Setting.svelte";
	import { settings } from "#lib/state/settingStore.ts";
	import { m } from "#lib/paraglide/messages.js";
</script>

<svelte:head>
	<title>Vahrplan - {m.settings()}</title>
	<meta name="description" content={m.settings_subtitle()} />
</svelte:head>

<div class="content-wrapper">
	<h1>{m.settings()}</h1>
	<h2>{m.settings_map()}</h2>
	<Setting
		settingName={m.settings_map_show_live_location()}
		bind:setting={$settings.general.mapGeolocation}
		settingInfo={{ type: "boolean" }}
	/>
	<Setting
		settingName={m.settings_map_always_light()}
		bind:setting={$settings.general.isMapAlwaysLight}
		settingInfo={{ type: "boolean" }}
	/>
</div>

<style>
	@media screen and (min-width: 1000px) {
		:global(main) {
			overflow-y: auto;
		}
	}
</style>
