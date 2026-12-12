<script lang="ts">
	import { type Bookmarks, getBookmarks } from "#lib/bookmarks.svelte.ts";
	import { dateDifference } from "#lib/util.ts";
	import DiagramBookmark from "#lib/components/bookmarks/DiagramBookmark.svelte";
	import JourneyBookmark from "#lib/components/bookmarks/JourneyBookmark.svelte";
	import { scale } from "svelte/transition";
	import { flip } from "svelte/animate";
	import AccordionElement from "#lib/components/AccordionElement.svelte";
	import IconBookmark from "#lib/components/icons/IconBookmark.svelte";
	import { m } from "#lib/paraglide/messages.js";

	function splitBookmarksByDate<T extends "diagram" | "journey">(
		bookmarks: Bookmarks[T],
	): { future: Bookmarks[T]; past: Bookmarks[T] } {
		const now = new Date().getTime();
		return {
			past: bookmarks.filter((b) => new Date(b.arrival ?? 0).getTime() < now) as Bookmarks[T],
			future: bookmarks.filter(
				(b) => new Date(b.arrival ?? 0).getTime() >= now,
			) as Bookmarks[T],
		};
	}

	type BookmarkList = (
		| { type: "journey"; bookmark: Bookmarks["journey"][number] }
		| { type: "diagram"; bookmark: Bookmarks["diagram"][number] }
	)[];
	function mergeBookmarksByType(
		diagramBookmarks: Bookmarks["diagram"],
		journeyBookmarks: Bookmarks["journey"],
	): BookmarkList {
		let journeyBookmarkIndex = 0;
		return [
			...diagramBookmarks.reduce((acc, diagramBookmark) => {
				while (
					journeyBookmarkIndex < journeyBookmarks.length &&
					(dateDifference(
						diagramBookmark?.departure ?? diagramBookmark.time,
						journeyBookmarks[journeyBookmarkIndex].departure,
					) ?? 0) < 0
				) {
					acc.push({
						type: "journey",
						bookmark: journeyBookmarks[journeyBookmarkIndex++],
					});
				}
				acc.push({ type: "diagram", bookmark: diagramBookmark });
				return acc;
			}, [] as BookmarkList),
			...journeyBookmarks
				.slice(journeyBookmarkIndex)
				.map((bookmark) => ({ type: "journey", bookmark }) as const),
		];
	}

	const splitDiagramBookmarks = $derived(
		splitBookmarksByDate<"diagram">(getBookmarks("diagram")),
	);
	const splitJourneyBookmarks = $derived(
		splitBookmarksByDate<"journey">(getBookmarks("journey")),
	);

	const pastBookmarks = $derived(
		mergeBookmarksByType(splitDiagramBookmarks.past, splitJourneyBookmarks.past).reverse(),
	);
	const futureBookmarks = $derived(
		mergeBookmarksByType(splitDiagramBookmarks.future, splitJourneyBookmarks.future),
	);
</script>

{#if futureBookmarks.length === 0 && pastBookmarks.length === 0}
	<p class="inline-icons">
		{m.bookmarks_none_yet()} (<IconBookmark isBookmarked={false} />)
	</p>
{/if}

{#snippet bookmarks(bookmarkList: BookmarkList, bookmarkIdPrefix: string)}
	<ol class="flex-column">
		{#each bookmarkList as bookmark, i (bookmark.bookmark.link ?? bookmark.bookmark.id)}
			<li class="flex-row" transition:scale animate:flip={{ duration: 400 }}>
				{#if bookmark.type === "diagram"}
					<DiagramBookmark
						bookmark={bookmark.bookmark}
						bookmarkIndex={i}
						{bookmarkIdPrefix}
					/>
				{:else}
					<JourneyBookmark
						bookmark={bookmark.bookmark}
						bookmarkIndex={i}
						{bookmarkIdPrefix}
					/>
				{/if}
			</li>
		{/each}
	</ol>
{/snippet}

{@render bookmarks(futureBookmarks, "future")}

{#if pastBookmarks.length !== 0}
	<AccordionElement title={m.bookmarks_old()}>
		{@render bookmarks(pastBookmarks, "past")}
	</AccordionElement>
{/if}

<style>
	ol {
		gap: 0.5rem;
		margin-bottom: 1rem;
	}
</style>
