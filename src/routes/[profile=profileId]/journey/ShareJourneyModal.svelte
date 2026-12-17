<script lang="ts">
	import Modal from "#lib/components/Modal.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import Setting from "#lib/components/Setting.svelte";
	import { shareJourney } from "./share.ts";
	import { getDisplayedJourney } from "#lib/state/displayedJourney.svelte.ts";
	import { getSelectedData } from "#lib/state/selectedData.svelte.ts";

	const selectedData = $derived(getSelectedData());
	const displayedJourney = $derived(getDisplayedJourney());

	let isGenerateShortUrl = $state(false);
	let isIncludePlainTextDescription = $state(false);

	function share(e: SubmitEvent): void {
		e.preventDefault();
		void shareJourney(
			{ displayedJourney, selectedData },
			{ isGenerateShortUrl, shareType: isIncludePlainTextDescription ? "plainText" : "url" },
		);
		history.back();
	}
</script>

<Modal title={m.share_journey()} showModalKey="showShareJourneyModal">
	<form onsubmit={share}>
		<div class="padded-top-bottom">
			<Setting
				settingName={m.share_generate_short_link()}
				settingInfo={{ type: "boolean" }}
				bind:setting={isGenerateShortUrl}
				tooltipText={m.share_generate_short_link_help()}
			/>
			<Setting
				settingName={m.share_include_journey_description()}
				settingInfo={{ type: "boolean" }}
				bind:setting={isIncludePlainTextDescription}
			/>
		</div>
		<div class="padded-top-bottom">
			<button class="hoverable hoverable--accent" type="submit">{m.share()}</button>
		</div>
	</form>
</Modal>

<style>
	button {
		margin-left: auto;
		padding: 0.5rem 1rem;
	}
</style>
