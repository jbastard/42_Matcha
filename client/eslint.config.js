import js from '@eslint/js';
import react from 'eslint-plugin-react';
import globals from 'globals';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['dist'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { react },
    settings: { react: { version: 'detect' } },
    rules: {
      'react/no-danger': 'error',
    },
  },
);
