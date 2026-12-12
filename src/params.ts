import { defineParams } from "@sveltejs/kit/params";

const profileIds = [
	// "dbnav",
	"bvg",
	"sbahnmuenchen",
	"oebb",
	"transitous",
] as const;

type ProfileId = (typeof profileIds)[number] | "empty";

const matchProfileId = (param: string): param is ProfileId =>
	profileIds.includes(param as Exclude<ProfileId, "empty">);

export const params = defineParams({
	profileId: (param) => (matchProfileId(param) ? param : undefined),
});
