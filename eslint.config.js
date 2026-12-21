import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/dist', '**/node_modules', '**/.vercel', '_to_delete', '**/public'] },
  js.configs.recommended,
  {
    files: ['{apps,packages}/*/src/**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      // Phaser passes static helpers like Phaser.Geom.Circle.Contains as callbacks; they don't use `this`.
      '@typescript-eslint/unbound-method': 'off',
      // Guardrails against code that's hard to test. Known violations carry an eslint-disable with a TODO.
      complexity: ['error', 25],
      'max-depth': ['error', 4],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    // The platform package is shared by every game: it must not depend on a renderer or on any one app.
    files: ['packages/platform/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['phaser', 'phaser/*', '**/apps/**'],
              message: 'The platform package must stay renderer-agnostic and independent of any app.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/tests/**/*.ts', '**/*.config.ts', '**/*.config.js'],
    extends: [tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
);
