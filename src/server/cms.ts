import { escapeHtml } from './http';
import type { NorthstarEnv } from './types';

const KV_KEY = 'site-content';
const FIELD = /^[a-z0-9.-]{1,80}$/;

type Memory = { __northstarCms?: Record<string, string> };

export function memoryContent(): Record<string, string> | null {
  return (globalThis as Memory).__northstarCms ?? null;
}

export function setMemoryContent(content: Record<string, string>): void {
  (globalThis as Memory).__northstarCms = content;
}

export function sanitizeContent(input: unknown): Record<string, string> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const entries = Object.entries(input as Record<string, unknown>);
  if (entries.length > 120) return null;
  const content: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (!FIELD.test(key) || typeof value !== 'string') return null;
    const text = value.replace(/\s+/g, ' ').trim();
    if (!text || text.length > 500 || /[<>]/.test(text)) return null;
    content[key] = text;
  }
  return content;
}

export function applySiteContent(html: string, content: Record<string, string>): string {
  if (!Object.keys(content).length) return html;
  return html.replace(/data-cms="([a-z0-9.-]+)"([^>]*)>([^<]*)</g, (full, id: string, attrs: string, inner: string) => {
    const next = content[id];
    if (typeof next !== 'string' || next === inner) return full;
    return `data-cms="${id}"${attrs}>${escapeHtml(next)}<`;
  });
}

export async function readSiteContent(env: NorthstarEnv): Promise<Record<string, string>> {
  if (!env.NORTHSTAR_KV) return memoryContent() ?? {};
  const raw = await env.NORTHSTAR_KV.get(KV_KEY);
  if (!raw) return {};
  try {
    return sanitizeContent(JSON.parse(raw)) ?? {};
  } catch {
    return {};
  }
}

export async function writeSiteContent(env: NorthstarEnv, content: Record<string, string>): Promise<boolean> {
  setMemoryContent(content);
  if (!env.NORTHSTAR_KV) return true;
  await env.NORTHSTAR_KV.put(KV_KEY, JSON.stringify(content));
  return true;
}
