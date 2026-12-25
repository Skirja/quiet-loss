import { loadTalkDown } from '#lib/server/talkdown.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = () => loadTalkDown();
