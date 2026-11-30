import js from '@eslint/js';
import reactDom from 'eslint-plugin-react-dom';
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
    plugins: { 'react-dom': reactDom },
    rules: {
      'react-dom/no-dangerously-set-innerhtml': 'error',
    },
  },
);
