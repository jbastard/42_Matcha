import { loadConfig, type Config } from '../src/config.ts';

const UNREACHABLE_NOMINATIM = 'http://127.0.0.1:9';

export type ConfigOverrides = Partial<Omit<Config, 'rateLimits' | 'nominatim'>> & {
  rateLimits?: Partial<Config['rateLimits']>;
  nominatim?: Partial<Config['nominatim']>;
};

export function testConfig({ rateLimits, nominatim, ...overrides }: ConfigOverrides = {}): Config {
  const config = loadConfig();
  if (config.databaseUrlTest === null) throw new Error('Integration tests need NODE_ENV=test and DATABASE_URL_TEST');
  return {
    ...config,
    databaseUrl: config.databaseUrlTest,
    ...overrides,
    rateLimits: { ...config.rateLimits, ...rateLimits },
    nominatim: { ...config.nominatim, url: UNREACHABLE_NOMINATIM, ...nominatim },
  };
}
