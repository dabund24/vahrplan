<script lang="ts">
	import ModalToggle from "#lib/components/ModalToggle.svelte";
	import Modal from "#lib/components/Modal.svelte";
	import { settings } from "#lib/state/settingStore.ts";
</script>

<ModalToggle showModalKey="showAppearanceModal" title="Appearance" isNotVisible={true}>
	<span class="toggle-svg-wrapper flex-column">
		<svg width="2rem" height="1.625rem" viewBox="0 0 32 26">
			<mask id="appearance-toggle-mask">
				<rect x="0" y="0" width="32" height="26" fill="white" />
				<circle fill="black" cx="10.5" cy="13" r="12" />
			</mask>
			<g stroke="var(--foreground-color)" stroke-width="1">
				<circle
					fill="var(--accent-color)"
					cx="21.5"
					cy="13"
					r="10"
					mask="url(#appearance-toggle-mask)"
				/>
				{#if $settings.general.colorScheme === "system"}
					<path d="M 10.5 3 A 10 10 180 0 0 10.5 23" fill="var(--background-color)" />
					<path d="M 10.5 3 A 10 10 180 0 1 10.5 23" fill="var(--foreground-color)" />
				{:else}
					<circle fill="var(--background-color)" cx="10.5" cy="13" r="10" />
				{/if}
			</g>
		</svg>
	</span>
</ModalToggle>

<Modal showModalKey="showAppearanceModal" title="Appearance">
	<h2>Color Scheme</h2>

	<h2>Accent Color</h2>
</Modal>

<style>
	.toggle-svg-wrapper {
		width: 1.625rem;
		margin: auto;
		align-items: center;
	}
</style>
