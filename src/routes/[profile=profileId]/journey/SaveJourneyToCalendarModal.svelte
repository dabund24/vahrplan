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
	let shareType: Extract<Parameters<typeof shareJourney>[1]["shareType"], `calendar${string}`> =
		$state("calendarJourney");

	function share(e: SubmitEvent): void {
		e.preventDefault();
		void shareJourney({ displayedJourney, selectedData }, { isGenerateShortUrl, shareType });
		history.back();
	}
</script>

<Modal title={m.calendar_save_journey_to_calendar()} showModalKey="showSaveJourneyToCalendarModal">
	<form onsubmit={share}>
		<div class="padded-top-bottom">
			<Setting
				settingName={m.share_generate_short_link()}
				settingInfo={{ type: "boolean" }}
				bind:setting={isGenerateShortUrl}
				tooltipText={m.share_generate_short_link_help()}
			/>
			<Setting
				settingName={m.calendar_events()}
				settingInfo={{
					type: "options",
					options: [
						{
							name: m.calendar_events_one_per_journey(),
							value: "calendarJourney",
						},
						{ name: m.calendar_events_one_per_leg(), value: "calendarLegs" },
					],
				}}
				bind:setting={shareType}
			/>
		</div>
		<div class="padded-top-bottom">
			<button class="hoverable hoverable--accent" type="submit">{m.save()}</button>
		</div>
	</form>
</Modal>

<style>
	button {
		margin-left: auto;
		padding: 0.5rem 1rem;
	}
</style>
