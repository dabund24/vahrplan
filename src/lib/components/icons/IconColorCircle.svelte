<script lang="ts">
	type Props = {
		color: string;
	};

	const { color }: Props = $props();
</script>

<svg width="2rem" height="2rem" viewBox="0 0 32 32">
	<circle stroke="var(--foreground-color)" stroke-width="1" fill={color} cx="16" cy="16" r="15" />
</svg>
