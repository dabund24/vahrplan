<script lang="ts">
	import IconQuestionMark from "#lib/components/icons/IconQuestionMark.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import type { LocalizedString } from "@inlang/paraglide-js";

	type Props = {
		text: LocalizedString;
	};

	const { text }: Props = $props();

	const id = $props.id();
	const popoverId = `help-tooltip-${id}`;
	const anchorName = `--help-tooltip-${id}`;
</script>

<button
	type="button"
	class="hoverable"
	title={m.help()}
	aria-label={m.help()}
	aria-describedby={popoverId}
	popovertarget={popoverId}
	style:anchor-name={anchorName}
>
	<IconQuestionMark />
</button>

<div id={popoverId} popover="auto" role="tooltip" style:position-anchor={anchorName}>
	{text}
</div>

<style>
	button {
		display: inline;
		padding: 0.25rem;
		margin: -0.5rem 0;
	}

	[popover] {
		max-width: min(20rem, calc(100vw - 2 * var(--line-width)));
		box-sizing: border-box;
		padding: 0.5rem 0.75rem;
		border-radius: var(--border-radius--large);
		border: var(--border);
		background-color: var(--background-color--transparent);
		color: var(--foreground-color);
		font-weight: normal;
		text-align: start;
	}

	[popover]:popover-open {
		animation: zoom 0.2s var(--cubic-bezier--bounce);
	}

	@supports (position-area: bottom) {
		[popover] {
			margin: var(--line-width);
			position-area: bottom;
			position-try-fallbacks:
				flip-block,
				bottom span-right,
				bottom span-left,
				top span-right,
				top span-left;
		}
	}
</style>
