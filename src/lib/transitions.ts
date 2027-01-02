import { scale, type TransitionConfig } from "svelte/transition";
import { cubicOut } from "svelte/easing";
import { flip } from "svelte/animate";
import type { ParamsExceptLast } from "#lib/utilityTypes.ts";
import { prefersReducedMotion } from "svelte/motion";

export function fastCubicOut(t: number): number {
	return cubicOut(t / 2 + 0.5);
}

export function fastScale(...[el]: ParamsExceptLast<typeof scale>): TransitionConfig {
	if (prefersReducedMotion.current) {
		return {};
	}
	return scale(el, { easing: cubicOut, duration: 200, start: 0.9 });
}

export function slowScale(...[el]: ParamsExceptLast<typeof scale>): TransitionConfig {
	if (prefersReducedMotion.current) {
		return {};
	}
	return scale(el, { easing: cubicOut, duration: 400, start: 0.9 });
}

export function fastFlip(...[el, fromTo]: ParamsExceptLast<typeof flip>): TransitionConfig {
	if (prefersReducedMotion.current) {
		return {};
	}
	return flip(...[el, fromTo], { easing: fastCubicOut, duration: 200 });
}

export function slowFlip(...[el, fromTo]: ParamsExceptLast<typeof flip>): TransitionConfig {
	if (prefersReducedMotion.current) {
		return {};
	}
	return flip(...[el, fromTo], { easing: fastCubicOut, duration: 400 });
}
