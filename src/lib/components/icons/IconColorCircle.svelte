<script lang="ts">
	type Props = {
		color: string;
	};

	const { color }: Props = $props();
</script>

<svg width="1.625rem" height="1.625rem" viewBox="0 0 26 26">
	<circle
		stroke="var(--foreground-color)"
		stroke-width="1"
		fill={color}
		cx="15.5"
		cy="13"
		r="10"
	/>
	<circle
		stroke="var(--foreground-color)"
		stroke-width="1"
		fill="var(--background-color)"
		cx="10.5"
		cy="13"
		r="10"
	/>
</svg>
