<script lang="ts">
	import ModalToggle from "#lib/components/ModalToggle.svelte";
	import Modal from "#lib/components/Modal.svelte";
	import { settings } from "#lib/state/settingStore.ts";
	import AppearanceDialogSetting from "#lib/components/navbar/AppearanceDialogSetting.svelte";
	import IconColorCircle from "../icons/IconColorCircle.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import RememberMyChoicesButton from "#lib/components/RememberMyChoicesButton.svelte";
</script>

<ModalToggle showModalKey="showAppearanceModal" title={m.settings_appearance()} isNotVisible={true}>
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
				{#if $settings.appearance.colorScheme === "system"}
					<path
						d="M 10.5 3 A 10 10 180 0 0 10.5 23"
						fill="var(--background-color--light)"
					/>
					<path
						d="M 10.5 3 A 10 10 180 0 1 10.5 23"
						fill="var(--background-color--dark)"
					/>
				{:else}
					<circle fill="var(--background-color)" cx="10.5" cy="13" r="10" />
				{/if}
			</g>
		</svg>
	</span>
</ModalToggle>
{#snippet system()}
	<svg width="2rem" height="2rem" viewBox="0 0 32 32">
		<g stroke="var(--foreground-color)" stroke-width="1">
			<path d="M 16 1 A 10 10 180 0 0 16 31" fill="var(--background-color--light)" />
			<path d="M 16 1 A 10 10 180 0 1 16 31" fill="var(--background-color--dark)" />
		</g>
	</svg>
{/snippet}
{#snippet light()}
	<IconColorCircle color="var(--background-color--light)" />
{/snippet}
{#snippet dark()}
	<IconColorCircle color="var(--background-color--dark)" />
{/snippet}
{#snippet midnight()}
	<IconColorCircle color="var(--background-color--midnight)" />
{/snippet}

{#snippet red()}
	<IconColorCircle color="var(--accent--red)" />
{/snippet}
{#snippet yellow()}
	<IconColorCircle color="var(--accent--yellow)" />
{/snippet}
{#snippet green()}
	<IconColorCircle color="var(--accent--green)" />
{/snippet}
{#snippet blue()}
	<IconColorCircle color="var(--accent--blue)" />
{/snippet}
{#snippet purple()}
	<IconColorCircle color="var(--accent--purple)" />
{/snippet}

<Modal showModalKey="showAppearanceModal" title={m.settings_appearance()}>
	<div class="flex-column padded-top-bottom">
		<AppearanceDialogSetting
			title={m.settings_theme()}
			settingKey="colorScheme"
			bind:selectedValue={$settings.appearance.colorScheme}
			settings={[
				{ value: "system", title: m.settings_theme_system(), buttonContent: system },
				{ value: "light", title: m.settings_theme_light(), buttonContent: light },
				{ value: "dark", title: m.settings_theme_dark(), buttonContent: dark },
				{ value: "midnight", title: m.settings_theme_midnight(), buttonContent: midnight },
			]}
		/>
		<AppearanceDialogSetting
			title={m.settings_accent_color()}
			settingKey="color"
			bind:selectedValue={$settings.appearance.color}
			settings={[
				{ value: "red", title: m.settings_accent_color_red(), buttonContent: red },
				{ value: "yellow", title: m.settings_accent_color_yellow(), buttonContent: yellow },
				{ value: "green", title: m.settings_accent_color_green(), buttonContent: green },
				{ value: "blue", title: m.settings_accent_color_blue(), buttonContent: blue },
				{ value: "purple", title: m.settings_accent_color_purple(), buttonContent: purple },
			]}
		/>
		<hr />
		<RememberMyChoicesButton settingsKey="general" />
	</div>
</Modal>

<style>
	.toggle-svg-wrapper {
		width: 1.625rem;
		margin: auto;
		align-items: center;
	}

	@media screen and (max-width: 999px) {
		.flex-column {
			flex-direction: column-reverse;
		}
	}
</style>
