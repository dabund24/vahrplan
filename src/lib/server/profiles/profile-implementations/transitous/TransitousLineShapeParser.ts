import {
	type LineShape,
	LineShapeParser,
} from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";
import type { MotisLineDetails } from "#lib/server/journey-data/motis/MotisResponseParser.ts";
import { TransitousProfile } from "#lib/server/profiles/profile-implementations/transitous/transitousProfile.ts";

export class TransitousLineShapeParser extends LineShapeParser<MotisLineDetails> {
	override getLineShape({
		name,
		productName,
		operatorName,
		operatorId,
		backgroundColor,
		textColor,
	}: MotisLineDetails): LineShape | undefined {
		type CustomProductKey = Parameters<typeof this.getCustomLineShape>[1];
		const hardCodedProducts: {
			productNames: string[];
			operators?: (keyof typeof TransitousProfile.operatorNames)[];
			customProductKey: CustomProductKey;
		}[] = [
			{
				productNames: ["ICE"],
				operators: ["db", "oebb", "sbb", "ns"],
				customProductKey: "dbIce",
			},
			{
				productNames: ["IC"],
				operators: ["db"],
				customProductKey: "dbIce",
			},
			{
				productNames: ["RJ", "RJX"],
				operators: ["db", "oebb", "sbb"],
				customProductKey: "oebbRailjet",
			},
			{ productNames: ["EC", "ECE", "EN"], customProductKey: "eurocity" },
			{ productNames: ["NJ", "N"], operators: ["oebb"], customProductKey: "oebbNightjet" },
			{ productNames: ["WB"], operators: ["westbahn"], customProductKey: "westbahn" },
		];
		for (const { productNames, operators, customProductKey } of hardCodedProducts) {
			if (
				productNames.includes(productName ?? "") &&
				(operators === undefined ||
					operators.some((operator) =>
						TransitousProfile.operatorNames[operator].includes(operatorName ?? ""),
					))
			) {
				return this.getCustomLineShape(name ?? productName ?? "", customProductKey);
			}
		}

		const res = Object.values(LineShapeParser.traewellingLineShapes)
			.flat()
			.find(
				({ gtfsAgencyId, lineName }) =>
					gtfsAgencyId === operatorId &&
					this.stringToNormalForm(lineName) === this.stringToNormalForm(name ?? ""),
			);
		if (res !== undefined) {
			return {
				lineName: res.lineName,
				text: res.text,
				background: res.background,
				border: res.border,
				shape: res.shape,
			};
		}

		if (backgroundColor === undefined || textColor === undefined) {
			return this.getProductLineShape(name ?? "?", { shape: "pill", type: "filled" });
		}

		return {
			background: { type: "fixed", value: backgroundColor },
			text: { type: "fixed", value: textColor },
			lineName: name ?? "?",
			shape: "pill",
		};
	}
}
