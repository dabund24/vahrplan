<script lang="ts">
	import { settings, type Settings } from "#lib/state/settingStore.ts";
	import Setting from "#lib/components/Setting.svelte";
	import { m } from "#lib/paraglide/messages.js";

	type Props = {
		settingsKey: Exclude<keyof Settings, "storage">;
	};

	const { settingsKey }: Props = $props();
</script>

<Setting
	bind:setting={$settings.storage[settingsKey]}
	settingInfo={{ type: "boolean" }}
	settingName={m.remember_my_choices()}
	tooltipText={m.remember_my_choices_help()}
/>
