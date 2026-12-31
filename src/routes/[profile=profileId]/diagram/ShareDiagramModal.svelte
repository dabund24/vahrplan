<script lang="ts">
	import { m } from "#lib/paraglide/messages.js";
	import Setting from "#lib/components/Setting.svelte";
	import { shareDiagram } from "./share.ts";
	import { getDisplayedFormData, getSelectionKeys } from "#lib/state/diagramSession.svelte.ts";
	import FormModal from "#lib/components/FormModal.svelte";

	const displayedFormData = $derived(getDisplayedFormData());

	let isGenerateShortUrl = $state(false);

	let isShareWithSelection = $state(false);

	function share(): void {
		void shareDiagram(displayedFormData, isGenerateShortUrl, isShareWithSelection);
	}
</script>

<FormModal
	title={m.diagram_share()}
	showModalKey="showShareDiagramModal"
	onSubmit={share}
	submitText={m.share()}
>
	{#if getSelectionKeys().length > 0}
		<Setting
			settingName={m.share_share_with_current_selection()}
			settingInfo={{ type: "boolean" }}
			bind:setting={isShareWithSelection}
		/>
	{/if}
	<Setting
		settingName={m.share_generate_short_link()}
		settingInfo={{ type: "boolean" }}
		bind:setting={isGenerateShortUrl}
		tooltipText={m.share_generate_short_link_help_diagram()}
	/>
</FormModal>
