<script lang="ts">
	import type { LocalizedString } from "@inlang/paraglide-js";
	import type { Snippet } from "svelte";
	import Modal from "#lib/components/Modal.svelte";

	type Props = {
		showModalKey: keyof App.PageState;
		title: LocalizedString | Snippet;
		submitText: LocalizedString;
		onSubmit: () => void;
		children: Snippet;
	};

	const { showModalKey, title, submitText, onSubmit, children }: Props = $props();

	function submit(e: SubmitEvent): void {
		e.preventDefault();
		history.back();
		onSubmit();
	}
</script>

<Modal {showModalKey} {title}>
	<form onsubmit={submit}>
		<div class="padded-top-bottom">
			{@render children()}
		</div>
		<div class="padded-top-bottom">
			<button class="hoverable hoverable--accent" type="submit">{submitText}</button>
		</div>
	</form>
</Modal>

<style>
	button {
		margin-left: auto;
		padding: 0.5rem 1rem;
	}
</style>
