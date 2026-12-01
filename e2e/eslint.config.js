import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig(
  { ignores: ['test-results', 'playwright-report', 'screenshots'] },
  js.configs.recommended,
  tseslint.configs.recommended,
);
