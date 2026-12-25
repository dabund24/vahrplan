<script lang="ts">
	type Props = { isStrikethrough?: boolean };

	const { isStrikethrough = false }: Props = $props();

	const maskId = `reservation-mask-${Math.random()}`;
</script>

<svg width="1rem" height="1rem" viewBox="0 0 16 16">
	<mask id={maskId}>
		<rect x="0" y="0" width="16" height="16" fill="white" />
		<line x1="0" y1="16" x2="16" y2="0" stroke-width="2" stroke="black" />
	</mask>
	<g
		stroke-linejoin="round"
		stroke-linecap="round"
		stroke="var(--foreground-color)"
		fill="none"
		mask={isStrikethrough ? `url(#${maskId})` : ""}
	>
		<rect x="1" y="1" height="14" width="14" fill="none" />
		<g stroke-width="2">
			<polyline points="5,12 5,4 9,4" />
			<polyline points="5,8 9,8 11,12" />
			<path d="M 9 4 A 2 2 0 0 1 9 8" />
		</g>
	</g>
	{#if isStrikethrough}
		<line
			stroke-linecap="round"
			stroke="var(--foreground-color)"
			x1="0.5"
			y1="15.5"
			x2="15.5"
			y2="0.5"
		/>
	{/if}
</svg>
