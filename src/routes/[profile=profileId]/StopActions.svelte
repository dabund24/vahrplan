<script lang="ts">
	import type { ParsedLocation } from "#lib/types.ts";
	import BookmarkToggle from "#lib/components/bookmarks/BookmarkToggle.svelte";
	import IconClose from "#lib/components/icons/IconClose.svelte";
	import IconSwap from "#lib/components/icons/IconSwap.svelte";
	import IconPlus from "#lib/components/icons/IconPlus.svelte";
	import { m } from "#lib/paraglide/messages.js";

	type Props = {
		stopNumber: number;
		location: ParsedLocation | undefined;
		// whether the respective button is visible (visibility is controlled by the parent's css)
		isRemoveShown: boolean;
		isSwapShown: boolean;
		isAddShown: boolean;
		onRemove: () => void;
		onSwap: () => void;
		onAdd: () => void;
	};

	const {
		stopNumber,
		location,
		isRemoveShown,
		isSwapShown,
		isAddShown,
		onRemove,
		onSwap,
		onAdd,
	}: Props = $props();

	type Action = "bookmark" | "remove" | "swap" | "add";

	const isBookmarkable = $derived(
		location !== undefined && location.name !== m.current_location(),
	);

	const actions: Action[] = $derived(
		(
			[
				[isBookmarkable, "bookmark"],
				[isRemoveShown, "remove"],
				[isSwapShown, "swap"],
				[isAddShown, "add"],
			] as const
		)
			.filter(([isAvailable, _]) => isAvailable)
			.map(([_, action]) => action),
	);

	let activeAction: Action | undefined = $state();
	const currentAction = $derived(
		activeAction !== undefined && actions.includes(activeAction) ? activeAction : actions[0],
	);

	let toolbar: HTMLDivElement;

	function getTabindex(action: Action): 0 | -1 {
		return action === currentAction ? 0 : -1;
	}

	function focusAction(action: Action): void {
		activeAction = action;
		const element = toolbar.querySelector(`[data-action="${action}"]`);
		(element instanceof HTMLButtonElement
			? element
			: element?.querySelector("button")
		)?.focus();
	}

	function onkeydown(event: KeyboardEvent): void {
		if (actions.length === 0) {
			return;
		}
		const currentIndex = Math.max(0, actions.indexOf(currentAction));
		let newIndex: number;
		switch (event.key) {
			case "ArrowRight":
				newIndex = (currentIndex + 1) % actions.length;
				break;
			case "ArrowLeft":
				newIndex = (currentIndex - 1 + actions.length) % actions.length;
				break;
			case "Home":
				newIndex = 0;
				break;
			case "End":
				newIndex = actions.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		focusAction(actions[newIndex]);
	}

	function onfocusin(event: FocusEvent): void {
		const action = (event.target as HTMLElement).closest<HTMLElement>("[data-action]")?.dataset
			.action as Action | undefined;
		if (action !== undefined && actions.includes(action)) {
			activeAction = action;
		}
	}
</script>

<div
	class="stop-actions"
	role="toolbar"
	tabindex="-1"
	aria-label={m.stop_n_actions({ n: stopNumber })}
	bind:this={toolbar}
	{onkeydown}
	{onfocusin}
>
	{#if location !== undefined && isBookmarkable}
		<span class="bookmark-toggle" data-action="bookmark">
			<BookmarkToggle
				type="location"
				value={location}
				isVisuallyHidden={true}
				iconType="star"
				tabindex={getTabindex("bookmark")}
			/>
		</span>
	{/if}
	<button
		class="remove-button hoverable hoverable--visible"
		type="button"
		data-action="remove"
		onclick={onRemove}
		title={m.remove_stop()}
		tabindex={getTabindex("remove")}
	>
		<IconClose />
	</button>
	<button
		class="hoverable hoverable--visible switch-button"
		type="button"
		data-action="swap"
		onclick={onSwap}
		title={m.reverse_stops()}
		aria-label={m.reverse_stops()}
		tabindex={getTabindex("swap")}
	>
		<IconSwap />
	</button>
	<button
		class="add-button add-button--after hoverable hoverable--visible"
		type="button"
		data-action="add"
		onclick={onAdd}
		title={m.add_stop()}
		tabindex={getTabindex("add")}
	>
		<IconPlus />
	</button>
</div>

<style>
	.stop-actions {
		display: flex;
		gap: var(--line-width);
		align-self: stretch;
		align-items: center;
	}

	.bookmark-toggle {
		display: contents;
	}
</style>
