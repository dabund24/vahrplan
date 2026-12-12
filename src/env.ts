import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
	["PUBLIC_ANALYTICS_SCRIPT"]: { public: true, static: true },
	["PUBLIC_IMPRINT_TOWN"]: { public: true, static: true },
	["PUBLIC_IMPRINT_STREET"]: { public: true, static: true },
	["PUBLIC_IMPRINT_EMAIL_ADDRESS"]: { public: true, static: true },
	["PUBLIC_PAYPAL_LINK"]: { public: true, static: true },
});
