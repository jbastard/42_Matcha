import { expect, test, watchBrowserProblems } from '../fixtures.ts';

test('a context opened by the spec reports console warnings', async ({ browser }) => {
  const context = await browser.newContext();
  const problems = watchBrowserProblems(context);
  const page = await context.newPage();
  await page.evaluate(() => console.warn('from a second context'));
  await expect.poll(() => problems).toEqual([expect.stringContaining('console warning: from a second context')]);
  await context.close();
});
