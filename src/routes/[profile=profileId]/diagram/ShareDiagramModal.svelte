<script lang="ts">
	import Modal from "#lib/components/Modal.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import Setting from "#lib/components/Setting.svelte";
	import { shareDiagram } from "./share.ts";
	import { getDisplayedFormData } from "#lib/state/displayedFormData.svelte.ts";

	const displayedFormData = $derived(getDisplayedFormData());

	let isGenerateShortUrl = $state(false);

	function share(e: SubmitEvent): void {
		e.preventDefault();
		void shareDiagram(displayedFormData, isGenerateShortUrl);
		history.back();
	}
</script>

<Modal title={m.diagram_share()} showModalKey="showShareDiagramModal">
	<form onsubmit={share}>
		<div class="padded-top-bottom">
			<Setting
				settingName={m.share_generate_short_link()}
				settingInfo={{ type: "boolean" }}
				bind:setting={isGenerateShortUrl}
				tooltipText={m.share_generate_short_link_help()}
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
