import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export type NominatimRequest = { path: string; params: URLSearchParams; userAgent: string | undefined; at: number };

type Handler = (request: NominatimRequest, res: ServerResponse) => void;

export type NominatimStub = {
  url: string;
  requests: NominatimRequest[];
  answer(handler: Handler): void;
  close(): Promise<void>;
};

export function json(body: unknown): Handler {
  return (_request, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
}

export async function startNominatimStub(): Promise<NominatimStub> {
  const requests: NominatimRequest[] = [];
  let handler: Handler = json([]);
  const server = createServer((req: IncomingMessage, res) => {
    const url = new URL(req.url ?? '/', 'http://stub');
    const request = { path: url.pathname, params: url.searchParams, userAgent: req.headers['user-agent'], at: performance.now() };
    requests.push(request);
    handler(request, res);
  });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    answer(next) {
      handler = next;
    },
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    },
  };
}
