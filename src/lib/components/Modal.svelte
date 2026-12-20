<script lang="ts">
	import Header from "#lib/components/Header.svelte";
	import type { Snippet } from "svelte";
	import IconClose from "#lib/components/icons/IconClose.svelte";
	import { page } from "$app/state";
	import type { LocalizedString } from "@inlang/paraglide-js";
	import { m } from "#lib/paraglide/messages.js";

	type Props = {
		title: LocalizedString | Snippet;
		height?: string;
		children: Snippet;
		headerItems?: Snippet;
		showModalKey: keyof App.PageState;
		isScrollFromBottomOnMobile?: boolean;
	};

	let {
		title,
		height = "fit-content",
		children,
		headerItems,
		showModalKey,
		isScrollFromBottomOnMobile = false,
	}: Props = $props();

	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (dialog) {
			dialog.showModal();
		}
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
{#if page.state[showModalKey]}
	<dialog
		bind:this={dialog}
		onclick={() => void dialog?.close()}
		onclose={() => void history.back()}
		class:reverse-scroll={isScrollFromBottomOnMobile}
	>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div onclick={(e) => void e.stopPropagation()} style:--dialog-height={height}>
			<Header {title}>
				{@render headerItems?.()}
				<button
					onclick={() => void dialog?.close()}
					class="hoverable"
					type="button"
					title={m.close_dialog()}
					aria-label={m.close_dialog()}
				>
					<IconClose />
				</button>
			</Header>
			<div class="content-wrapper">
				{@render children()}
			</div>
		</div>
	</dialog>
{/if}

<style>
	dialog {
		width: 30rem;
		border-radius: var(--border-radius--large);
		border: var(--border);
		background-color: var(--background-color);
		color: var(--foreground-color);
		padding: 0;
		scrollbar-width: thin;
		max-height: calc(100% - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 5rem);
		> :first-child {
			height: var(--dialog-height);
		}
	}
	dialog::backdrop {
		background: var(--background-color--transparent);
	}

	dialog[open] {
		animation: zoom 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	@keyframes zoom {
		from {
			transform: scale(0.95);
		}
		to {
			transform: scale(1);
		}
	}
	dialog[open]::backdrop {
		animation: fade 0.2s ease-out;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.content-wrapper {
		padding-bottom: 0.5rem;
		margin-top: auto;
	}

	@media screen and (max-width: 999px) {
		dialog[open] {
			border: none;
			border-top: var(--border);
			margin: auto 0 0;
			padding-bottom: env(safe-area-inset-bottom);
			width: 100%;
			max-width: unset;
			border-radius: 0;

			> :first-child {
				height: unset;
			}
		}

		.reverse-scroll[open] {
			display: flex;
			flex-direction: column-reverse;
		}

		@keyframes zoom {
			from {
				transform: translateY(1rem);
			}
			to {
				transform: translateY(0);
			}
		}
	}
</style>
