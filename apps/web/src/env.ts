import { defineEnvVars } from '@sveltejs/kit/env';
import * as v from 'valibot';

// Everything is optional on purpose. A missing value switches off the feature that needs it, and
// the recordings and the Lab keep working.
const text = v.optional(v.string(), '');
const secret = v.optional(
	v.union([v.literal(''), v.pipe(v.string(), v.minLength(32, 'Use at least 32 characters'))]),
	''
);

export const variables = defineEnvVars({
	ACCOUNT_COOKIE_SECRET: { schema: secret },
	// Stays "false" until OpenAI has approved the hosted site. See ai_docs/DEPLOY.md.
	CHATGPT_HOSTED_APPROVED: { schema: text },
	OPENAI_SIWC_CLIENT_ID: { schema: text },
	OPENAI_SIWC_CLIENT_SECRET: { schema: text },
	VERCEL: { schema: text },
	// Tests only: sends provider traffic to a fake server on this machine. Ignored on Vercel.
	QL_FAKE_PROVIDERS: { schema: text },
	// Where the code lives, once the owner has published it. Without it the link is left out.
	PUBLIC_SOURCE_URL: {
		public: true,
		schema: v.optional(v.union([v.literal(''), v.pipe(v.string(), v.startsWith('https://'))]), '')
	},
	PUBLIC_TENSORPASS_SITE_KEY: { public: true, schema: text }
});
