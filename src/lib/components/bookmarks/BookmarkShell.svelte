<script lang="ts" generics="T extends 'journey' | 'diagram'">
	import type { ComponentProps, Snippet } from "svelte";
	import Options from "#lib/components/Options.svelte";
	import { type Bookmarks, removeBookmark } from "#lib/bookmarks.svelte.ts";
	import IconRightArrow from "#lib/components/icons/IconRightArrow.svelte";
	import IconClose from "#lib/components/icons/IconClose.svelte";
	import { m } from "#lib/paraglide/messages.js";
	import { localizeHref } from "#lib/paraglide/runtime.js";

	type Props = {
		bookmarkType: T;
		bookmark: Bookmarks[T][number];
		bookmarkIndex: number;
		bookmarkIdPrefix: string;
		children: Snippet;
	};

	const { bookmarkType, bookmark, children, bookmarkIndex, bookmarkIdPrefix }: Props = $props();

	const url = $derived.by(() => {
		try {
			return localizeHref(bookmark.id);
		} catch {
			return bookmark.id;
		}
	});

	const isCurrentBookmark = $derived.by(() => {
		const now = Date.now();
		return (
			new Date(bookmark.departure ?? 0).getTime() <= now &&
			new Date(bookmark.arrival ?? 0).getTime() >= now
		);
	});

	function getOptions(): ComponentProps<typeof Options>["options"] {
		return [
			{
				type: "link",
				name:
					bookmarkType === "diagram"
						? m.bookmarks_show_search_query()
						: m.bookmarks_show_journey(),
				url,
				icon: iconRightArrow,
			},
			{
				type: "function",
				name: m.bookmarks_remove(),
				onClick: () => removeBookmark(bookmarkType, url),
				icon: iconClose,
			},
		];
	}
</script>

{#snippet iconClose()}
	<IconClose />
{/snippet}
{#snippet iconRightArrow()}
	<IconRightArrow />
{/snippet}

<a
	href={url}
	class="hoverable hoverable--visible flex-column"
	class:hoverable--accent={isCurrentBookmark}
>
	{@render children()}
</a>

<div class="options-container">
	<Options
		id={`journey-bookmark__${bookmarkIdPrefix}__${bookmarkIndex}`}
		options={getOptions()}
		isAccent={isCurrentBookmark}
	/>
</div>

<style>
	a {
		text-decoration: none;
		padding: 0 1rem;
		width: 100%;
		margin-right: calc(-2 * var(--line-width) - 2rem);
		border-radius: var(--border-radius--large);
	}

	.options-container {
		height: fit-content;
	}
</style>
