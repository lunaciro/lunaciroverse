import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/dist', '**/node_modules', '_to_delete', '**/public'] },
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
    files: ['**/tests/**/*.ts', '**/*.config.ts', '**/*.config.js'],
    extends: [tseslint.configs.recommended],
    languageOptions: { globals: globals.node },
  },
);
