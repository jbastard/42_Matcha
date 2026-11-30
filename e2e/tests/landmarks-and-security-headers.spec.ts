import { CONTENT_SECURITY_POLICY, cspDirectives, SECURITY_HEADERS } from '@matcha/shared/test/security-headers.ts';
import { expect, test } from '../fixtures.ts';

test('the placeholder page has a header, main and footer and carries the security headers', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();

  const headers = (await response?.allHeaders()) ?? {};
  expect(cspDirectives(headers['content-security-policy'])).toEqual(cspDirectives(CONTENT_SECURITY_POLICY));
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(headers[name], name).toBe(value);
  }
});
