import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer } from './server.ts';

const CLIENT_DIST = join(import.meta.dirname, '../client/dist');
const DESIGN_ROUTE = '/_design';

function checkProductionBuild(): void {
  if (!existsSync(join(CLIENT_DIST, 'index.html'))) {
    throw new Error(`No production build in ${CLIENT_DIST}: run npm run build -w @matcha/client first`);
  }
  const leaks = readdirSync(CLIENT_DIST, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => readFileSync(file).includes(DESIGN_ROUTE));
  if (leaks.length > 0) {
    throw new Error(`${DESIGN_ROUTE} is in the production build:\n${leaks.join('\n')}`);
  }
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  checkProductionBuild();
  return startServer();
}
