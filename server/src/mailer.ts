import { createTransport } from 'nodemailer';
import type { Config } from './config.ts';

export type Mailer = {
  sendVerification(to: string, firstName: string, token: string): Promise<void>;
  sendPasswordReset(to: string, firstName: string, token: string): Promise<void>;
};

export function createMailer({ smtp, mailFrom, publicUrl }: Pick<Config, 'smtp' | 'mailFrom' | 'publicUrl'>): Mailer {
  const transport = createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    ...(smtp.user !== null && smtp.pass !== null && { auth: { user: smtp.user, pass: smtp.pass } }),
  });

  async function send(to: string, subject: string, text: string): Promise<void> {
    await transport.sendMail({ from: mailFrom, to, subject, text });
  }

  return {
    sendVerification: (to, firstName, token) =>
      send(
        to,
        'Verify your Matcha email',
        [
          `Hi ${firstName},`,
          '',
          'Open this link to verify your email address:',
          `${publicUrl}/verify?token=${token}`,
          '',
          'The link works for 24 hours. If you did not sign up for Matcha, ignore this email.',
          '',
        ].join('\n'),
      ),
    sendPasswordReset: (to, firstName, token) =>
      send(
        to,
        'Reset your Matcha password',
        [
          `Hi ${firstName},`,
          '',
          'Open this link to choose a new password:',
          `${publicUrl}/reset-password?token=${token}`,
          '',
          'The link works for one hour. If you did not ask for it, ignore this email: your password stays as it is.',
          '',
        ].join('\n'),
      ),
  };
}
