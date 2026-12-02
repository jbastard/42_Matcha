const MAILPIT_URL = `http://127.0.0.1:${process.env.MAILPIT_UI_PORT ?? '8025'}`;
const POLL_INTERVAL_MS = 50;
const DEFAULT_TIMEOUT_MS = 5000;

export type ReceivedEmail = {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
};

type MessageSummary = { ID: string };

type MessageDetail = {
  From: { Address: string };
  To: { Address: string }[];
  Subject: string;
  Text: string;
  HTML: string;
};

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${MAILPIT_URL}${path}`);
  if (!response.ok) throw new Error(`Mailpit ${path} answered ${response.status}`);
  return (await response.json()) as T;
}

export async function waitForEmails(recipient: string, count = 1, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<ReceivedEmail[]> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const { messages } = await getJson<{ messages: MessageSummary[] }>(
      `/api/v1/search?query=${encodeURIComponent(`to:${recipient}`)}`,
    );
    if (messages.length >= count) {
      const details = await Promise.all(messages.map(({ ID }) => getJson<MessageDetail>(`/api/v1/message/${ID}`)));
      return details.map((detail) => ({
        from: detail.From.Address,
        to: detail.To.map(({ Address }) => Address),
        subject: detail.Subject,
        text: detail.Text,
        html: detail.HTML,
      }));
    }
    if (Date.now() > deadline) throw new Error(`No email to ${recipient} within ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

export async function waitForEmail(recipient: string, timeoutMs?: number): Promise<ReceivedEmail> {
  const [email] = await waitForEmails(recipient, 1, timeoutMs);
  return email;
}

export function linkOf(email: ReceivedEmail): URL {
  const match = /https?:\/\/\S+/.exec(email.text);
  if (!match) throw new Error(`No link in the email to ${email.to.join(', ')}`);
  return new URL(match[0]);
}
