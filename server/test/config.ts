import { loadConfig, type Config } from '../src/config.ts';

export function testConfig(overrides: Partial<Config> = {}): Config {
  const config = loadConfig();
  if (config.databaseUrlTest === null) throw new Error('Integration tests need NODE_ENV=test and DATABASE_URL_TEST');
  return { ...config, databaseUrl: config.databaseUrlTest, ...overrides };
}
