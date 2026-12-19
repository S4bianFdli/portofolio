// Adapter dev lokal: menjalankan handler gaya Vercel (Request -> Response) di dalam Express,
// termasuk meneruskan stream. Dipakai server.ts supaya lokal = production (kode handler sama).

export interface NodeLikeReq {
  headers: Record<string, string | string[] | undefined>;
  originalUrl: string;
  ip?: string;
  body?: unknown;
}
export interface NodeLikeRes {
  status(code: number): unknown;
  setHeader(name: string, value: string): unknown;
  write(chunk: any): unknown;
  end(): unknown;
}

const first = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] || '' : v || '');

export function toWebRequest(req: NodeLikeReq, method: 'GET' | 'POST'): Request {
  const host = first(req.headers.host) || 'localhost';
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-forwarded-for': req.ip || '',
    origin: first(req.headers.origin) || `http://${host}`,
  };
  const authorization = first(req.headers.authorization);
  if (authorization) headers.authorization = authorization;
  const accept = first(req.headers.accept);
  if (accept) headers.accept = accept;
  return new Request(`http://${host}${req.originalUrl}`, {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(req.body ?? {}),
  });
}

export async function sendWebResponse(res: NodeLikeRes, response: Response): Promise<void> {
  res.status(response.status);
  response.headers.forEach((value, key) => res.setHeader(key, value));
  if (!response.body) {
    res.end();
    return;
  }
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(value);
    }
  } finally {
    res.end();
  }
}
