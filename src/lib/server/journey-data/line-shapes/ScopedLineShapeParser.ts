import { LineShapeParser } from "#lib/server/journey-data/line-shapes/LineShapeParser.ts";

export abstract class ScopedLineShapeParser<T> extends LineShapeParser<T> {
	protected scopedLineShapes: Record<
		string,
		(typeof ScopedLineShapeParser.traewellingLineShapes.de)[number]
	> = {};

	protected constructor(operatorPrefix: string) {
		super();
		const filteredLineShapes = ScopedLineShapeParser.traewellingLineShapes.de.filter(
			({ shortOperatorName }) => shortOperatorName.startsWith(operatorPrefix),
		);

		for (const lineShape of filteredLineShapes) {
			this.scopedLineShapes[this.stringToNormalForm(lineShape.lineName)] = lineShape;
		}
	}
}
