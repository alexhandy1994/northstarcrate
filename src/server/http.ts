const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function safePath(path: string | null | undefined, fallback = '/'): string {
  if (!path) return fallback;
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('://') || path.includes('\\')) {
    return fallback;
  }
  return path;
}

export function wantsHtml(request: Request): boolean {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return false;
  const accept = request.headers.get('accept') || '';
  return accept.includes('text/html');
}

export function sameOrigin(request: Request): boolean {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && origin !== 'null') return origin === url.origin;
  const fetchSite = request.headers.get('sec-fetch-site');
  return fetchSite === 'same-origin' || fetchSite === 'same-site' || fetchSite === 'none' || fetchSite === null;
}

export function backPath(request: Request, fallback = '/'): string {
  const ref = request.headers.get('referer');
  if (!ref) return fallback;
  try {
    const url = new URL(ref);
    if (url.origin !== new URL(request.url).origin) return fallback;
    return safePath(url.pathname + url.search, fallback);
  } catch {
    return fallback;
  }
}

export function resultPage(options: {
  title: string;
  message: string;
  backHref: string;
  backLabel: string;
  status?: number;
}): Response {
  const title = escapeHtml(options.title);
  const message = escapeHtml(options.message);
  const href = escapeHtml(safePath(options.backHref));
  const label = escapeHtml(options.backLabel);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title} · Northstar Crate</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f4f8ff; color: #17233a; font-family: "Segoe UI", sans-serif; padding: 1.5rem; }
    main { width: min(36rem, 100%); background: white; border-radius: 28px; padding: 2rem 1.5rem; box-shadow: 0 16px 50px rgba(23, 35, 58, .08); }
    .mark { color: #0c5ed4; font-weight: 800; letter-spacing: .02em; }
    h1 { font-size: 2rem; line-height: 1.15; margin: .4rem 0 .8rem; }
    p { font-size: 1.05rem; line-height: 1.55; }
    a { display: inline-flex; margin-top: .5rem; background: #0c5ed4; color: white; text-decoration: none; font-weight: 700; border-radius: 999px; padding: .85rem 1.2rem; }
  </style>
</head>
<body>
  <main>
    <p class="mark">Northstar Crate</p>
    <h1>${title}</h1>
    <p>${message}</p>
    <p><a href="${href}">${label}</a></p>
  </main>
</body>
</html>`;
  return new Response(html, {
    status: options.status ?? 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

export async function readBody(request: Request, limit: number): Promise<{ text: string } | { error: Response }> {
  if (!request.body) return { text: '' };
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return { error: json({ ok: false, code: 'too_large', message: 'That was too long to send.' }, 413) };
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    buf.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(buf) };
}

export async function readFields(request: Request, limit = 20_000): Promise<Record<string, string> | Response> {
  const body = await readBody(request, limit);
  if ('error' in body) return body.error;
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    try {
      const data = JSON.parse(body.text || '{}') as unknown;
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        return json({ ok: false, code: 'invalid', message: 'That form didn’t come through. Try again.' }, 400);
      }
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(data)) {
        if (typeof value === 'string') out[key] = value;
      }
      return out;
    } catch {
      return json({ ok: false, code: 'invalid', message: 'That form didn’t come through. Try again.' }, 400);
    }
  }
  return Object.fromEntries(new URLSearchParams(body.text));
}

export function cleanText(value: string | undefined, max: number): string {
  return (value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
}

export function isEmail(value: string): boolean {
  if (value.length > 254 || value.length < 3) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function honeypotTripped(fields: Record<string, string>): boolean {
  return cleanText(fields.northstar_hp, 200).length > 0;
}
