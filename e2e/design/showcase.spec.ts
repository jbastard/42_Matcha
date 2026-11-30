import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '../fixtures.ts';
import { DESIGN_PAGES } from './pages.ts';

const SCREENSHOTS = join(import.meta.dirname, '../screenshots');

for (const { name, path } of DESIGN_PAGES) {
  test(`${path} renders without browser problem, axe violation or horizontal scroll`, async ({ page }, testInfo) => {
    await page.goto(path);
    await expect(page.getByRole('main')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map(({ id, help, nodes }) => `${id}: ${help} (${nodes.map((node) => node.target.join(' ')).join(', ')})`),
    ).toEqual([]);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'horizontal scroll in pixels').toBe(0);

    await page.screenshot({ path: join(SCREENSHOTS, testInfo.project.name, `${name}.png`), fullPage: true });
  });
}
