<script lang="ts">
	import { type ComponentProps } from "svelte";
	import Options from "#lib/components/Options.svelte";
	import IconTickets from "#lib/components/icons/IconTickets.svelte";
	import IconShare from "#lib/components/icons/IconShare.svelte";
	import IconRefresh from "#lib/components/icons/IconRefresh.svelte";
	import ResponsiveOptions from "#lib/components/ResponsiveOptions.svelte";
	import { getSelectedData } from "#lib/state/selectedData.svelte.js";
	import { getDisplayedJourney } from "#lib/state/displayedJourney.svelte.js";
	import { refreshDiagramData } from "#lib/state/diagramData.svelte.js";
	import { m } from "#lib/paraglide/messages.js";
	import IconCalendar from "#lib/components/icons/IconCalendar.svelte";
	import ShareJourneyModal from "./ShareJourneyModal.svelte";
	import SaveJourneyToCalendarModal from "./SaveJourneyToCalendarModal.svelte";

	const selectedData = $derived(getSelectedData());
	const displayedJourney = $derived(getDisplayedJourney());

	const options: ComponentProps<typeof Options<"journey">>["options"] = [
		{
			type: "function",
			name: m.refresh(),
			icon: iconRefresh,
			onClick: () => refreshDiagramData(selectedData),
		},
		{
			type: "modal",
			name: m.share(),
			icon: iconShare,
			showModalKey: "showShareJourneyModal",
		},
		{
			type: "modal",
			name: m.calendar_save_to_calendar(),
			icon: iconCalendar,
			showModalKey: "showSaveJourneyToCalendarModal",
		},
		{
			type: "bookmark",
			name: m.bookmarks_do_bookmark(),
			icon: iconRefresh,
			bookmarkType: "journey",
			bookmarkValue: () => displayedJourney,
		},
		{
			type: "modal",
			name: m.journey_tickets(),
			icon: iconTickets,
			showModalKey: "showTicketModal",
		},
	];
</script>

{#snippet iconRefresh()}
	<IconRefresh />
{/snippet}
{#snippet iconShare()}
	<IconShare />
{/snippet}
{#snippet iconCalendar()}
	<IconCalendar />
{/snippet}
{#snippet iconTickets()}
	<IconTickets />
{/snippet}

<ShareJourneyModal />
<SaveJourneyToCalendarModal />

{#if selectedData.isFullJourneySelected}
	<ResponsiveOptions id="journey-options" {options} isExpandedToTop={true} />
{/if}
