<script lang="ts" module>
	/** id of the tab at `index` in a `tablist` controlling the tab panel with id `tabPanelId` */
	export function getTabId(tabPanelId: string, index: number): string {
		return `${tabPanelId}__tab-${index}`;
	}
</script>

<script lang="ts" generics="T extends 'text' | 'icon'">
	import SlidingLine from "#lib/components/SlidingLine.svelte";
	import type { Snippet } from "svelte";

	type Props = {
		selected: number;
		label: string;
		hasNoSidePadding?: boolean;
	} & (
		| { role: "radiogroup"; tabPanelId?: never }
		| {
				role: "tablist";
				/** id of the tab panel the tabs control, see {@link getTabId} */
				tabPanelId: string;
		  }
	) &
		(T extends "text"
			? {
					titles: { type: T; title: string }[];
				}
			: {
					titles: { type: T; title: string; icon: Snippet }[];
				});

	let {
		selected = $bindable(),
		label,
		hasNoSidePadding = false,
		role,
		tabPanelId,
		titles,
	}: Props = $props();

	let buttons: HTMLButtonElement[] = $state([]);

	function onkeydown(event: KeyboardEvent): void {
		let newIndex: number;
		switch (event.key) {
			case "ArrowRight":
				newIndex = selected + 1;
				break;
			case "ArrowLeft":
				newIndex = selected - 1;
				break;
			case "ArrowDown":
				if (role !== "radiogroup") return;
				newIndex = selected + 1;
				break;
			case "ArrowUp":
				if (role !== "radiogroup") return;
				newIndex = selected - 1;
				break;
			case "Home":
				if (role !== "tablist") return;
				newIndex = 0;
				break;
			case "End":
				if (role !== "tablist") return;
				newIndex = titles.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		selected = (newIndex + titles.length) % titles.length;
		buttons[selected].focus();
	}
</script>

<div class="flex-column">
	<ul
		class="hoverable--visible--group"
		class:hoverable--visible--group--no-side-padding={hasNoSidePadding}
		{role}
		aria-label={label}
	>
		{#each titles as title, i (i)}
			<li role="presentation">
				<button
					bind:this={buttons[i]}
					type="button"
					id={tabPanelId !== undefined ? getTabId(tabPanelId, i) : undefined}
					role={role === "tablist" ? "tab" : "radio"}
					aria-controls={tabPanelId}
					aria-selected={role === "tablist" ? i === selected : undefined}
					aria-checked={role === "radiogroup" ? i === selected : undefined}
					tabindex={i === selected ? 0 : -1}
					title={title.title}
					aria-label={title.title}
					onclick={() => void (selected = i)}
					{onkeydown}
				>
					{#if title.type === "icon"}
						{@render title.icon()}
					{:else}
						{title.title}
					{/if}
				</button>
			</li>
		{/each}
	</ul>
	<div class="line-container">
		<SlidingLine
			amountOfPositions={titles.length}
			bind:newPosition={selected}
			isShort={titles[0].type === "icon"}
		/>
	</div>
</div>

<style>
	ul {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
	}
	li {
		width: 100%;
	}
	button {
		width: 100%;
	}
	.line-container {
		margin: 0 0.25rem;
	}
</style>
