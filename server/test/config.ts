import { loadConfig, type Config } from '../src/config.ts';

export type ConfigOverrides = Partial<Omit<Config, 'rateLimits'>> & { rateLimits?: Partial<Config['rateLimits']> };

export function testConfig({ rateLimits, ...overrides }: ConfigOverrides = {}): Config {
  const config = loadConfig();
  if (config.databaseUrlTest === null) throw new Error('Integration tests need NODE_ENV=test and DATABASE_URL_TEST');
  return { ...config, databaseUrl: config.databaseUrlTest, ...overrides, rateLimits: { ...config.rateLimits, ...rateLimits } };
}
