// Everything the site says about results comes from data/published, written by `pnpm lab`. Vite
// bundles the files at build time, so nothing here needs a file system or a database.
import type { Findings, ReplayEntry, ReplayFile, Reveal, StimulusSet } from '@quiet-loss/lab';

interface DataFile {
	file: string;
	rows: number;
	bytes: number;
	sha256: string;
}
interface ListedModel {
	id: string;
	name: string;
	release_date: string;
	last_updated: string;
}
export interface DataIndex {
	schema: 1;
	files: DataFile[];
	runs: {
		plan: string;
		began: string;
		ended_at: string;
		git: string;
		prompt_hash: string;
		models_start: ListedModel[];
		models_end: ListedModel[] | null;
	}[];
}

type Loader = () => Promise<unknown>;
const single = import.meta.glob('../../../../../data/published/*.json', {
	import: 'default'
}) as Record<string, Loader>;
const replays = import.meta.glob('../../../../../data/published/replays/*.json', {
	import: 'default'
}) as Record<string, Loader>;
const reveals = import.meta.glob('../../../../../data/published/reveals/*.json', {
	import: 'default'
}) as Record<string, Loader>;
const raw = import.meta.glob('../../../../../data/published/raw/*.jsonl', {
	import: 'default',
	query: '?raw'
}) as Record<string, Loader>;

const nameOf = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const byName = (files: Record<string, Loader>) =>
	new Map(Object.entries(files).map(([path, load]) => [nameOf(path), load]));
const [singles, replayFiles, revealFiles, rawFiles] = [single, replays, reveals, raw].map(
	byName
) as [Map<string, Loader>, Map<string, Loader>, Map<string, Loader>, Map<string, Loader>];
const load = async <T>(files: Map<string, Loader>, name: string): Promise<T | null> =>
	((await files.get(name)?.()) as T | undefined) ?? null;

export const loadFindings = () => load<Findings>(singles, 'findings.json');
export const loadStimuli = () => load<StimulusSet>(singles, 'stimuli.json');
export const loadDataIndex = () => load<DataIndex>(singles, 'data.json');
export const loadInjections = () =>
	load<{ model: string; at: string; result: { n: number; breaches: number; blocked: number } }>(
		singles,
		'a5.json'
	);
export const loadReplayIndex = async (): Promise<ReplayEntry[]> =>
	(await load<ReplayEntry[]>(replayFiles, 'index.json')) ?? [];
export const loadReplay = (id: string) => load<ReplayFile>(replayFiles, `${id}.json`);
export const loadReveal = (id: string) => load<Reveal>(revealFiles, `${id}.json`);
export const loadRaw = (file: string) => load<string>(rawFiles, file);

const ids = (files: Map<string, Loader>) =>
	[...files.keys()].filter((n) => n !== 'index.json').map((n) => n.replace(/\.json$/, ''));
export const replayIds = ids(replayFiles);
export const revealIds = ids(revealFiles);
export const rawNames = [...rawFiles.keys()];
