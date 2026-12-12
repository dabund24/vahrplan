import { defineParams } from "@sveltejs/kit/params";

export const profileIds = [
	// "dbnav",
	"bvg",
	"sbahnmuenchen",
	"oebb",
	"transitous",
] as const;

export type ProfileId = (typeof profileIds)[number] | "empty";

const matchProfileId = (param: string): param is ProfileId =>
	profileIds.includes(param as Exclude<ProfileId, "empty">);

export const params = defineParams({
	profileId: (param) => (matchProfileId(param) ? param : undefined),
});
