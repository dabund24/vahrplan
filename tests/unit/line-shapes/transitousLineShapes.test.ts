import { expect, test, vi } from "vitest";
import { TransitousLineShapeParser } from "#lib/server/profiles/profile-implementations/transitous/TransitousLineShapeParser.ts";

const lineShapeParser = new TransitousLineShapeParser();

vi.mock("$app/server", async () => {
	const fs = await import("fs");
	return {
		read: (route: string): object => ({
			text: () =>
				fs.readFileSync(`tests/unit/fixtures/${route.split("/").at(-1)}`).toString(),
		}),
	};
});

test("RE25 DE", () => {
	const lineDetails = {
		name: "RE25",
		productName: "RE",
		operatorId: "10837",
		operatorName: "alex - Die Länderbahn GmbH DLB",
	} as const;
	const expected = {
		lineName: "RE 25",
		text: { type: "fixed", value: "#ffffff" },
		background: { type: "fixed", value: "#006666" },
		border: undefined,
		shape: "rectangle",
	};
	const actual = lineShapeParser.getLineShape(lineDetails);
	expect(actual).toEqual(expected);
});

test("U1 AT", () => {
	const lineDetails = {
		name: "U1",
		productName: "U",
		operatorId: "04",
		operatorName: "Wiener Linien GmbH & Co KG",
	} as const;
	const expected = {
		lineName: "U1",
		text: { type: "fixed", value: "#ffffff" },
		background: { type: "fixed", value: "#e3000f" },
		border: undefined,
		shape: "rectangle",
	};
	const actual = lineShapeParser.getLineShape(lineDetails);
	expect(actual).toEqual(expected);
});

test("S31 CH", () => {
	const lineDetails = {
		name: "S31",
		productName: "S",
		operatorId: "33",
		operatorName: "BLS AG (bls)",
	} as const;
	const expected = {
		lineName: "S 31",
		text: { type: "fixed", value: "#ffffff" },
		background: { type: "fixed", value: "#b0aa38" },
		border: undefined,
		shape: "rectangle",
	};
	const actual = lineShapeParser.getLineShape(lineDetails);
	expect(actual).toEqual(expected);
});

test("x5 SE", () => {
	const lineDetails = {
		name: "1",
		productName: "Tram",
		operatorId: "279",
		operatorName: "Västtrafik",
	} as const;
	const expected = {
		lineName: "1",
		text: { type: "fixed", value: "#ffffff" },
		background: { type: "fixed", value: "#ed3e44" },
		border: undefined,
		shape: "rectangle-rounded-corner",
	};
	const actual = lineShapeParser.getLineShape(lineDetails);
	expect(actual).toEqual(expected);
});

test("27 VBN", () => {
	const lineDetails = {
		name: "8",
		productName: "Tram",
		operatorId: "326",
		operatorName: "Bremer Straßenbahn AG",
	} as const;
	const expected = {
		lineName: "8",
		text: { type: "fixed", value: "#ffffff" },
		background: { type: "fixed", value: "#8bc63e" },
		border: undefined,
		shape: "rectangle",
	};
	const actual = lineShapeParser.getLineShape(lineDetails);
	expect(actual).toEqual(expected);
});

test("RJX", () => {
	const lineDetails = {
		name: "RJX 261",
		productName: "RJX",
		operatorId: "04",
		operatorName: "Deutsche Bahn AG",
	} as const;
	const expected = {
		lineName: "RJX 261",
		text: { type: "fixed", value: "#fff" },
		background: { type: "fixed", value: "#ab0020" },
		border: undefined,
		shape: "pill",
	};
	const actual = lineShapeParser.getLineShape(lineDetails);
	expect(actual).toEqual(expected);
});
