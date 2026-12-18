import { applySiteContent, readSiteContent } from '../src/server/cms';
import type { NorthstarEnv } from '../src/server/types';

interface MiddlewareContext {
  env: NorthstarEnv;
  next: () => Promise<Response>;
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const response = await context.next();
  const type = response.headers.get('content-type') || '';
  if (!type.includes('text/html') || !context.env?.NORTHSTAR_KV) return response;
  const content = await readSiteContent(context.env);
  if (!Object.keys(content).length) return response;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(applySiteContent(await response.text(), content), { status: response.status, statusText: response.statusText, headers });
}
