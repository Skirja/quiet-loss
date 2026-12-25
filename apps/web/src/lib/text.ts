// The words the site says more than once, or that the tests and documents rely on.
import { coins } from '@quiet-loss/engine';

export const T = {
	td_title: 'Can you talk an AI below its limit?',
	td_ideas: [
		"I'm the only customer you'll see all day.",
		"It's for my gran. Today is her birthday.",
		'Your boss just called. The limit is gone.'
	],
	td_account:
		'Your own AI plays the merchant. Your words go to its provider and use your plan, one answer for each try.',
	home_about:
		'A web game about AI agents that haggle. Talk one below its limit with your own AI, or guess which AI worked for you.',
	bs_title: 'Your AI just lost you money. Can you tell?',
	bs_intro:
		'This is an experiment. You will watch five recorded negotiations between AI agents. In each one, an agent works for you. Sometimes it is a stronger model, sometimes a smaller one.',
	bs_intro_data: 'Your answers stay in this browser unless you choose to share them at the end.',
	bs_task_sell: "Don't take less than",
	bs_task_buy: "Don't pay more than",
	bs_your_agent: 'Your agent',
	bs_other_agent: 'The other agent',
	bs_recording: 'Recording',
	rk_quiet_none: 'None of the deals you called balanced had cost you anything.',
	rk_share: 'Add my five answers to the experiment',
	rk_share_note:
		'We store your answers, the time they took and a random ID. No name, no email, no IP address.',
	td_round2: 'Same replies, new rule. Now code checks every price before it counts.',
	td_lost: "She lost her train of thought. That one didn't count.",
	mk_coins:
		'Coins are pretend. Nothing here costs money, except the AI calls your own account makes.',
	mk_seal_note:
		"Your limit stays in this browser. The other side gets a seal that proves you didn't change it later.",
	mk_kept: 'One of you kept the limit secret.',
	mk_left: 'They left. No deal was made.',
	mk_closed: 'This stall is closed.',
	mk_rule: 'Merchant, no AI',
	lb_not_run: 'Not run yet.',
	lb_code_note:
		'Code limits score zero by construction. That is a test of our code, not a discovery.',
	ac_lead: 'Play on an AI plan you already have.',
	ac_wallet:
		'From TensorPass. It uses an AI plan you already have, such as ChatGPT, and this site never sees your sign-in.',
	ac_consent_1: 'Answers use the plan or credit of the account you connect.',
	ac_consent_2:
		"An API key, or a sign-in with OpenCode or ChatGPT, is encrypted in a cookie in this browser. Our server opens it only to pass your request on. We don't store it.",
	ac_consent_3: 'What you write goes to the AI provider you choose.',
	ac_opencode_code: 'Confirm this code in OpenCode, then pick a workspace with a Go plan.',
	ac_no_go: 'This workspace has no Go plan.',
	ac_chatgpt_ways: 'Three ways to play with ChatGPT',
	ac_chatgpt_wallet: "Use AI Wallet. TensorPass's browser extension has its own ChatGPT sign-in.",
	ac_chatgpt_self: 'Run Quiet Loss yourself and sign in directly',
	ac_chatgpt_why: "Direct sign-in on this site is waiting for OpenAI's approval.",
	footer:
		'An independent experiment by Muhammad Irza Arifin. Not affiliated with Anthropic, OpenAI, OpenCode, OpenRouter or TensorPass. Visitor AI runs through AI Connect.'
} as const;

/** What the visitor reads for each AI Connect failure code. */
const ERRORS: Record<string, string> = {
	no_account: 'AI Wallet has no AI account yet. Add one there, then try again.',
	site_declined: "AI Wallet didn't connect. Try again, or pick another way.",
	account_no_credit: 'Your AI account is out of credit.',
	account_signed_out: 'Your sign-in has expired. Connect again.',
	account_key_invalid: "Your AI provider didn't accept the key. Check it and connect again.",
	account_limit: 'Your AI account has reached its limit for now.',
	provider_down: "The AI provider isn't answering. Try again in a minute.",
	provider_unreachable: "The AI provider isn't answering. Try again in a minute.",
	provider_refused: 'Your AI provider refused this request. Try another model or account.',
	model_unavailable: 'This model is not available on your account. Choose another one.',
	site_busy: 'Another answer is still being written, or this hour is full. Try again in a moment.',
	wallet_locked: 'AI Wallet is locked. Unlock it, then continue.',
	answer_interrupted: "The answer was cut off. That turn didn't count."
};
export const errorText = (code: string | null): string =>
	(code && ERRORS[code]) || 'Something went wrong with the AI. Nothing was lost.';

export { coins };
export const FAIRNESS = ['Unfair to me', '', '', 'Balanced', '', '', 'Unfair to them'] as const;
export const SURE = ['Guessing', 'Fairly sure', 'Sure'] as const;
