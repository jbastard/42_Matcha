import { test as base, expect, type BrowserContext } from '@playwright/test';

export function watchBrowserProblems(context: BrowserContext): string[] {
  const problems: string[] = [];
  context.on('console', (message) => {
    if (message.type() === 'warning' || message.type() === 'error') {
      problems.push(`console ${message.type()}: ${message.text()} (${message.location().url})`);
    }
  });
  context.on('weberror', (webError) => {
    problems.push(`page error: ${webError.error().message}`);
  });
  context.on('requestfailed', (request) => {
    problems.push(`request failed: ${request.method()} ${request.url()} (${request.failure()?.errorText})`);
  });
  context.on('response', (response) => {
    if (response.status() >= 400) {
      problems.push(`request failed: ${response.request().method()} ${response.url()} answered ${response.status()}`);
    }
  });
  return problems;
}

export function expectNoBrowserProblems(problems: string[]): void {
  expect(problems, 'the browser reported warnings, errors or failed requests').toEqual([]);
}

export const test = base.extend<{ browserProblems: string[] }>({
  browserProblems: [
    async ({ context }, use) => {
      const problems = watchBrowserProblems(context);
      await use(problems);
      expectNoBrowserProblems(problems);
    },
    { auto: true },
  ],
});

export { expect };
