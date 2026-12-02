import { createTransport } from 'nodemailer';
import type { Config } from './config.ts';

export type Mailer = {
  sendVerification(to: string, firstName: string, token: string): Promise<void>;
  sendPasswordReset(to: string, firstName: string, token: string): Promise<void>;
  sendEmailChange(to: string, firstName: string, token: string): Promise<void>;
  sendEmailChangeNotice(to: string, firstName: string, newEmail: string): Promise<void>;
};

export function createMailer({ smtp, mailFrom, publicUrl }: Pick<Config, 'smtp' | 'mailFrom' | 'publicUrl'>): Mailer {
  const transport = createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    ...(smtp.user !== null && smtp.pass !== null && { auth: { user: smtp.user, pass: smtp.pass } }),
  });

  async function send(to: string, subject: string, text: string): Promise<void> {
    await transport.sendMail({ from: mailFrom, to, subject, text }).catch((error: { code?: unknown; responseCode?: unknown }) => {
      throw new Error(`Mail delivery failed (code: ${String(error.code)}, responseCode: ${String(error.responseCode)})`);
    });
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
    sendEmailChange: (to, firstName, token) =>
      send(
        to,
        'Confirm your new Matcha email',
        [
          `Hi ${firstName},`,
          '',
          'Open this link to make this address your Matcha email:',
          `${publicUrl}/confirm-email?token=${token}`,
          '',
          'The link works for 24 hours. If you did not ask for it, ignore this email: your email stays as it is.',
          '',
        ].join('\n'),
      ),
    sendEmailChangeNotice: (to, firstName, newEmail) =>
      send(
        to,
        'Your Matcha email was changed',
        [
          `Hi ${firstName},`,
          '',
          `The email of your Matcha account is now ${newEmail}. This address no longer receives Matcha emails.`,
          '',
          'If you did not make this change, someone else has access to your account.',
          '',
        ].join('\n'),
      ),
  };
}
