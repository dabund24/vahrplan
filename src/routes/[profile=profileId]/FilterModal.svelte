<script lang="ts">
	import Tabs from "#lib/components/Tabs.svelte";
	import ModalToggle from "#lib/components/ModalToggle.svelte";
	import { settings } from "#lib/state/settingStore.ts";
	import type { ComponentProps, Snippet } from "svelte";
	import Modal from "#lib/components/Modal.svelte";
	import { page } from "$app/state";
	import type { Product } from "#lib/types.ts";
	import type {
		OptionId,
		PossibleOptionValues,
		Profile,
		ProfileConfig,
	} from "#lib/server/profiles/profile.ts";
	import { m } from "#lib/paraglide/messages.js";
	import type { LocalizedString } from "@inlang/paraglide-js";
	import BooleanToggle from "#lib/components/BooleanToggle.svelte";
	import Setting from "#lib/components/Setting.svelte";
	import type { AssertIncludesAll, AssertUniqueTuple } from "#lib/utilityTypes.ts";
	import IconBicycle from "#lib/components/icons/IconBicycle.svelte";
	import IconWheelchair from "#lib/components/icons/IconWheelchair.svelte";
	import IconReservation from "#lib/components/icons/IconReservation.svelte";
	import RememberMyChoicesButton from "#lib/components/RememberMyChoicesButton.svelte";

	type SelectOptionEntry<K extends OptionId> = (typeof Profile.availableOptions)[K] extends {
		optionNames: infer N;
	}
		? { [O in keyof N]: { value: O; name: LocalizedString } }[keyof N]
		: never;
	type OptionsConfig<T extends OptionId> = ([SelectOptionEntry<T>] extends [never]
		? { type: "boolean"; icon: Snippet }
		: { type: "options"; options: readonly SelectOptionEntry<T>[] }) & {
		key: T;
		name: LocalizedString;
	};
	type SelectOptionId = {
		[K in OptionId]: [SelectOptionEntry<K>] extends [never] ? never : K;
	}[OptionId];

	function selectOption<
		const K extends SelectOptionId,
		const R extends readonly SelectOptionEntry<K>[],
	>(
		key: K,
		name: LocalizedString,
		options: R & AssertIncludesAll<AssertUniqueTuple<R>, SelectOptionEntry<K>>,
	): {
		readonly key: K;
		readonly type: "options";
		readonly name: LocalizedString;
		readonly options: R;
	} {
		return { key, type: "options", name, options } as const;
	}

	const miscellaneousOptions = [
		{ key: "bike", type: "boolean", name: m.bike_carriage(), icon: bicycleIcon },
		{
			key: "accessible",
			type: "boolean",
			name: m.accessible_connections(),
			icon: wheelchairIcon,
		},
		{
			key: "noReservation",
			type: "boolean",
			name: m.no_reservation_required(),
			icon: reservationIcon,
		},
		selectOption("maxTransfers", m.max_transfers(), [
			{ value: 0, name: "0" as LocalizedString },
			{ value: 1, name: "1" as LocalizedString },
			{ value: 2, name: "2" as LocalizedString },
			{ value: 3, name: "3" as LocalizedString },
			{ value: 4, name: "4" as LocalizedString },
			{ value: 5, name: "5" as LocalizedString },
			{ value: -1, name: m.unlimited() },
		]),
		selectOption("minTransferTime", m.min_transfer_time(), [
			{ value: 0, name: "0min" as LocalizedString },
			{ value: 2, name: "2min" as LocalizedString },
			{ value: 5, name: "5min" as LocalizedString },
			{ value: 10, name: "10min" as LocalizedString },
			{ value: 15, name: "15min" as LocalizedString },
			{ value: 20, name: "20min" as LocalizedString },
			{ value: 30, name: "30min" as LocalizedString },
			{ value: 40, name: "40min" as LocalizedString },
			{ value: 50, name: "50min" as LocalizedString },
			{ value: 60, name: "1h" as LocalizedString },
		]),
	] as const satisfies {
		[K in keyof typeof Profile.availableOptions]: OptionsConfig<K>;
	}[keyof typeof Profile.availableOptions][];
	const supportedMiscOptions = $derived(
		miscellaneousOptions.filter(({ key }) => key in page.data.profileConfig.options),
	);

	const products = $derived(
		Object.entries(page.data.profileConfig.products) as [
			Product,
			NonNullable<ProfileConfig["products"][Product]>,
		][],
	);

	function setQuickMeansPreset(preset: "all" | "regional" | "longDistance"): void {
		settings.update((settings) => {
			settings.products = {
				longDistanceExpress: preset === "all" || preset === "longDistance",
				longDistance: preset === "all" || preset === "longDistance",
				regionalExpress: preset === "all" || preset === "longDistance",
				regional: preset === "all" || preset === "regional",
				subway: preset === "all" || preset === "regional",
				suburban: preset === "all" || preset === "regional",
				tram: preset === "all" || preset === "regional",
				coach: preset === "all" || preset === "longDistance",
				bus: preset === "all" || preset === "regional",
				taxi: preset === "all" || preset === "regional",
				ferry: preset === "all" || preset === "regional",
			};
			return settings;
		});
	}

	const modalTabContent: ComponentProps<typeof Tabs>["tabs"] = [
		{
			title: m.means_of_transport(),
			content: meansFilter,
		},
		{
			title: m.miscellaneous(),
			content: generalFilter,
		},
	];
</script>

<ModalToggle showModalKey="showFilterModal">
	<div class="button-content">{m.options()}</div>
</ModalToggle>
<Modal
	showModalKey="showFilterModal"
	title={m.search_options()}
	height="40rem"
	isScrollFromBottomOnMobile
>
	<Tabs label={m.search_options()} tabs={modalTabContent} />
</Modal>

{#snippet bicycleIcon()}
	<IconBicycle />
{/snippet}

{#snippet wheelchairIcon()}
	<IconWheelchair />
{/snippet}

{#snippet reservationIcon()}
	<IconReservation isStrikethrough={true} />
{/snippet}

{#snippet optionSelect<T extends SelectOptionId>(
	optionKey: T,
	name: LocalizedString,
	options: readonly { value: PossibleOptionValues<T>; name: LocalizedString }[],
)}
	<Setting
		settingName={name}
		bind:setting={$settings.options[optionKey]}
		settingInfo={{ type: "options", options }}
	/>
{/snippet}

{#snippet generalFilter()}
	<div class="tab-content flex-column">
		<div class="flex-row gapped-items padded-top-bottom">
			{#each supportedMiscOptions.filter((option) => option.type === "boolean") as option (option.key)}
				<BooleanToggle
					toggleName={option.name}
					bind:isToggled={$settings.options[option.key]}
					icon={option.icon}
				/>
			{/each}
		</div>
		{#each supportedMiscOptions.filter((option) => option.type === "options") as option (option.key)}
			{@render optionSelect(option.key, option.name, option.options)}
		{/each}
		<hr />
		<RememberMyChoicesButton settingsKey="options" />
	</div>
{/snippet}
{#snippet meansFilter()}
	<div class="flex-column tab-content">
		<div class="quick-means-presets gapped-items flex-row padded-top-bottom">
			<button
				onclick={() => void setQuickMeansPreset("all")}
				type="button"
				class="hoverable hoverable--visible"
			>
				{m.all_services()}
			</button>
			<button
				onclick={() => void setQuickMeansPreset("regional")}
				type="button"
				class="hoverable hoverable--visible"
			>
				{m.regional_local_only()}
			</button>
			<button
				onclick={() => void setQuickMeansPreset("longDistance")}
				type="button"
				class="hoverable hoverable--visible"
			>
				{m.long_distance_only()}
			</button>
		</div>
		<div class="flex-row products-wrapper gapped-items padded-top-bottom">
			{#each products as [productId, { name: productName }] (productId)}
				<BooleanToggle
					bind:isToggled={$settings.products[productId]}
					toggleName={productName}
					customCssClass="product--{productId}"
				/>
			{/each}
		</div>
		<hr />
		<RememberMyChoicesButton settingsKey="products" />
	</div>
{/snippet}

<style>
	.tab-content {
		padding-top: 0.5rem;
	}

	.gapped-items {
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.quick-means-presets {
		& > * {
			padding: 0.5rem 0.75rem;
			text-wrap: nowrap;
		}
	}

	.products-wrapper {
		:global(button) {
			font-weight: bold;
			color: var(--product-color);

			&[aria-pressed="true"] {
				background: var(--product-color);
				color: var(--background-color);
				border-color: var(--foreground-color--transparent);
			}
		}
	}

	.button-content {
		padding: 0.5rem 0.25rem;
	}

	@media screen and (max-width: 999px) {
		.flex-column {
			flex-direction: column-reverse;
		}

		.tab-content {
			margin-bottom: calc(var(--navbar-space--bottom) - env(safe-area-inset-bottom));
		}
	}
</style>
