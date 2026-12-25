import { loadDemo } from '#lib/server/demo.js';
import type { PageServerLoad } from './$types';

export const prerender = true;

export const load: PageServerLoad = async () => ({ demo: await loadDemo() });
