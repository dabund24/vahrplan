<script lang="ts">
	import { m } from "#lib/paraglide/messages.js";
	import Setting from "#lib/components/Setting.svelte";
	import { shareJourney } from "./share.ts";
	import { getDisplayedJourney } from "#lib/state/displayedJourney.svelte.ts";
	import { getSelectedData } from "#lib/state/selectedData.svelte.ts";
	import FormModal from "#lib/components/FormModal.svelte";

	const selectedData = $derived(getSelectedData());
	const displayedJourney = $derived(getDisplayedJourney());

	let isGenerateShortUrl = $state(false);
	let isIncludePlainTextDescription = $state(false);

	function share(): void {
		void shareJourney(
			{ displayedJourney, selectedData },
			{ isGenerateShortUrl, shareType: isIncludePlainTextDescription ? "plainText" : "url" },
		);
	}
</script>

<FormModal
	title={m.share_journey()}
	showModalKey="showShareJourneyModal"
	onSubmit={share}
	submitText={m.share()}
>
	<Setting
		settingName={m.share_generate_short_link()}
		settingInfo={{ type: "boolean" }}
		bind:setting={isGenerateShortUrl}
		tooltipText={m.share_generate_short_link_help_journey()}
	/>
	<Setting
		settingName={m.share_include_journey_description()}
		settingInfo={{ type: "boolean" }}
		bind:setting={isIncludePlainTextDescription}
	/>
</FormModal>
