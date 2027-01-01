import { afterEach, describe, expect, it } from 'vitest';
import { resetRateLimits } from '../src/server/admin/auth';
import { handleAdmin } from '../src/server/admin/handle';
import { applySiteContent, memoryContent } from '../src/server/cms';
import { resetDemoStore } from '../src/server/admin/store';
import type { NorthstarEnv } from '../src/server/types';

const ORIGIN = 'http://127.0.0.1:4317';
const PASSWORD = 'correct-horse-battery-staple-9f3a';

afterEach(() => {
  resetRateLimits();
  resetDemoStore();
});

function env(): NorthstarEnv {
  return { ADMIN_PASSWORD: PASSWORD };
}

describe('admin lock', () => {
  it('stays closed when no password and no Access app are configured', async () => {
    const response = await handleAdmin(new Request(`${ORIGIN}/admin`), {});
    expect(response.status).toBe(403);
    expect(await response.text()).toMatch(/Admin is off/);
  });

  it('asks for the password and then shows demo orders', async () => {
    const denied = await handleAdmin(new Request(`${ORIGIN}/admin/orders`), env());
    expect(denied.status).toBe(200);
    expect(await denied.text()).toMatch(/stay behind this lock/);

    const login = await handleAdmin(
      new Request(`${ORIGIN}/admin/login`, {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '203.0.113.10' },
        body: new URLSearchParams({ password: PASSWORD }),
      }),
      env(),
    );
    expect(login.status).toBe(303);
    const cookie = login.headers.get('set-cookie') || '';
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    const session = cookie.split(';')[0];

    const orders = await handleAdmin(new Request(`${ORIGIN}/admin/orders`, { headers: { cookie: session } }), env());
    const html = await orders.text();
    expect(html).toMatch(/Demo data/);
    expect(html).toMatch(/Maya Ellison/);
    expect(html).not.toMatch(/sk_|pk_live/);
  });

  it('rate limits repeated password guesses', async () => {
    const headers = { origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '203.0.113.20' };
    for (let i = 0; i < 8; i += 1) {
      const response = await handleAdmin(
        new Request(`${ORIGIN}/admin/login`, { method: 'POST', headers, body: new URLSearchParams({ password: 'nope' }) }),
        env(),
      );
      expect(response.status).toBe(200);
    }
    const locked = await handleAdmin(
      new Request(`${ORIGIN}/admin/login`, { method: 'POST', headers, body: new URLSearchParams({ password: PASSWORD }) }),
      env(),
    );
    expect(await locked.text()).toMatch(/Too many attempts/);
  });

  it('exports a Pirate Ship packing file for active subscribers still waiting on a box', async () => {
    const login = await handleAdmin(
      new Request(`${ORIGIN}/admin/login`, {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '203.0.113.30' },
        body: new URLSearchParams({ password: PASSWORD }),
      }),
      env(),
    );
    const session = (login.headers.get('set-cookie') || '').split(';')[0];
    const csv = await handleAdmin(new Request(`${ORIGIN}/admin/packing.csv`, { headers: { cookie: session } }), env());
    const text = await csv.text();
    expect(text.split('\n')[0]).toBe('Name,Address,Address Line 2,City,State,Zipcode,Country,Email,Phone,Weight,Length,Width,Height,Reference Number');
    expect(text).toContain('Maya Ellison');
    expect(text).not.toContain('Elena Vasquez');
    expect(text).not.toContain('Ben Adler');
  });

  it('opens a visual editor and saves outlined copy', async () => {
    const login = await handleAdmin(
      new Request(`${ORIGIN}/admin/login`, {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': '203.0.113.40' },
        body: new URLSearchParams({ password: PASSWORD }),
      }),
      env(),
    );
    const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
    const studio = await handleAdmin(new Request(`${ORIGIN}/admin/studio`, { headers: { cookie } }), env());
    const html = await studio.text();
    const csrf = JSON.parse(/const csrf = (".*?");/.exec(html)?.[1] || '""');
    const saved = await handleAdmin(
      new Request(`${ORIGIN}/admin/studio`, {
        method: 'POST',
        headers: { origin: ORIGIN, cookie, 'content-type': 'application/json' },
        body: JSON.stringify({ csrf, content: { 'hero.title': 'A new headline' } }),
      }),
      env(),
    );
    expect(saved.status).toBe(200);
    expect(applySiteContent('<h1 data-cms="hero.title">Old</h1>', memoryContent() || {})).toContain('A new headline');
  });
});
