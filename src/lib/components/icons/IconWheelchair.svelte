<script lang="ts">
	const maskId = `wheelchair-mask-${Math.random()}`;
</script>

<svg width="1rem" height="1rem" viewBox="0 0 16 16">
	<circle cx="8.5" cy="1.5" r="1.5" fill="var(--foreground-color)" />
	<mask id={maskId}>
		<circle cx="7" cy="12" r="3.5" stroke-width="1" stroke="white" />
		<polyline points="8,5 8,10 11,10 12,14" stroke="black" stroke-width="3" />
	</mask>
	<g
		stroke-linecap="round"
		stroke-linejoin="round"
		stroke="var(--foreground-color)"
		stroke-width="2"
		fill="none"
	>
		<polyline points="8,5 8,10 11,10 12,14" />
		<polyline points="8,7.5 10.5,7.5" />
		<circle cx="7" cy="12" r="3.5" stroke-width="1" mask="url(#{maskId})" />
	</g>
</svg>
