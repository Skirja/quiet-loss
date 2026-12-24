import prettier from 'eslint-config-prettier';
import path from 'node:path';
import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import { defineConfig, includeIgnoreFile } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

const gitignorePath = path.resolve(import.meta.dirname, '.gitignore');
/** Written by `supabase gen types`. */
const GENERATED = ['src/lib/server/database.types.ts'];

export default defineConfig(
	includeIgnoreFile(gitignorePath),
	{ ignores: GENERATED },
	js.configs.recommended,
	ts.configs.recommendedTypeChecked,
	svelte.configs.recommended,
	prettier,
	svelte.configs.prettier,
	{
		languageOptions: {
			parserOptions: { projectService: true },
			globals: { ...globals.browser, ...globals.node }
		},
		rules: {
			// typescript-eslint strongly recommend that you do not use the no-undef lint rule on TypeScript projects.
			// see: https://typescript-eslint.io/troubleshooting/faqs/eslint/#i-get-errors-from-the-no-undef-rule-about-global-variables-not-being-defined-even-though-there-are-no-typescript-errors
			'no-undef': 'off'
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				projectService: true,
				extraFileExtensions: ['.svelte'],
				parser: ts.parser
			}
		}
	},
	{
		rules: {
			// AGENTS rule 7: other people's and models' words are never HTML.
			'svelte/no-at-html-tags': 'error',
			'svelte/no-navigation-without-resolve': 'off',
			// The site reads published files. It may know their shape, never the lab's code.
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{ paths: [{ name: '@quiet-loss/lab', message: 'Types only.', allowTypeImports: true }] }
			]
		}
	},
	{
		// Browser code never reaches for the provider adapters or the server's modules.
		files: ['src/lib/**/*.{ts,svelte}', 'src/routes/**/*.svelte'],
		ignores: ['src/lib/server/**'],
		rules: {
			'@typescript-eslint/no-restricted-imports': [
				'error',
				{
					paths: [
						{ name: '@quiet-loss/lab', message: 'Types only.', allowTypeImports: true },
						{
							name: '@quiet-loss/ai',
							message: 'Server only. Types are fine.',
							allowTypeImports: true
						}
					]
				}
			]
		}
	}
);
