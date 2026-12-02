import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { startApp, type TestApp } from '../test/app.ts';
import { postJson } from '../test/http.ts';
import { STRONG_PASSWORD, uniqueEmail, uniqueUsername } from '../test/identities.ts';
import { takeUnexpectedLogs } from '../test/logs.ts';
import { createUser } from '../test/users.ts';

function rejectingSmtpServer(): Server {
  return createServer((socket) => {
    socket.setEncoding('utf8');
    socket.write('220 localhost ESMTP\r\n');
    socket.on('data', (chunk: string) => {
      for (const line of chunk.split('\r\n').filter(Boolean)) {
        if (line.startsWith('EHLO') || line.startsWith('HELO')) socket.write('250 localhost\r\n');
        else if (line.startsWith('MAIL FROM')) socket.write('250 OK\r\n');
        else if (line.startsWith('RCPT TO')) socket.write(`550 5.1.1 ${line.slice('RCPT TO:'.length)}: Recipient address rejected\r\n`);
        else if (line.startsWith('QUIT')) socket.end('221 Bye\r\n');
      }
    });
    socket.on('error', () => undefined);
  });
}

describe('mail delivery failures', () => {
  let smtp: Server;
  let app: TestApp;

  before(async () => {
    smtp = rejectingSmtpServer();
    await new Promise<void>((resolve) => smtp.listen(0, '127.0.0.1', resolve));
    const { port } = smtp.address() as AddressInfo;
    app = await startApp({ config: { smtp: { host: '127.0.0.1', port, secure: false, user: null, pass: null }, rateLimits: { registration: 1000 } } });
  });

  after(async () => {
    await app.close();
    await new Promise<void>((resolve) => smtp.close(() => resolve()));
  });

  async function loggedErrors(minimum: number): Promise<string> {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const lines = takeUnexpectedLogs();
      if (lines.length >= minimum) return JSON.stringify(lines);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return '[]';
  }

  it('logs no email address when an awaited send fails', async () => {
    const email = uniqueEmail();
    const response = await postJson(app, '/api/auth/register', {
      email,
      username: uniqueUsername(),
      firstName: 'Alice',
      lastName: 'Martin',
      password: STRONG_PASSWORD,
    });
    assert.equal(response.status, 500);
    const logged = await loggedErrors(1);
    assert.match(logged, /Unhandled error/);
    assert.ok(!logged.includes(email), logged);
  });

  it('logs no email address when a fire-and-forget send fails', async () => {
    const user = await createUser(app.db);
    const response = await postJson(app, '/api/auth/password-reset/request', { email: user.email });
    assert.equal(response.status, 200);
    const logged = await loggedErrors(1);
    assert.match(logged, /Password reset email failed/);
    assert.ok(!logged.includes(user.email), logged);
  });
});
