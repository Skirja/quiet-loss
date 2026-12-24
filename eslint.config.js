import prettier from 'eslint-config-prettier';
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import ts from 'typescript-eslint';

// The web app has its own config in apps/web. This one covers packages and scripts.
export default defineConfig(
	globalIgnores([
		'apps/**',
		'data/**',
		'supabase/**',
		'ai_docs/**',
		'**/node_modules/**',
		'.tmp/**'
	]),
	js.configs.recommended,
	ts.configs.recommendedTypeChecked,
	prettier,
	{
		languageOptions: { parserOptions: { projectService: true } },
		rules: {
			'no-undef': 'off',
			'@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
		}
	},
	{
		// AGENTS rule 6: the engine knows no DOM, network, clock or built-in randomness.
		files: ['packages/engine/src/**/*.ts'],
		rules: {
			'no-restricted-globals': [
				'error',
				'window',
				'document',
				'fetch',
				'crypto',
				'process',
				'performance',
				'setTimeout',
				'setInterval',
				'localStorage'
			],
			'no-restricted-properties': [
				'error',
				{ object: 'Math', property: 'random', message: 'Pass a seeded rng in.' },
				{ object: 'Date', property: 'now', message: 'Pass the time in.' }
			],
			'no-restricted-syntax': [
				'error',
				{
					selector: "NewExpression[callee.name='Date'][arguments.length=0]",
					message: 'Pass the time in.'
				}
			],
			'no-restricted-imports': ['error', { patterns: ['node:*', '@quiet-loss/*'] }]
		}
	}
);
