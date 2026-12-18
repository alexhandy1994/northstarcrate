import fs from 'node:fs';
import path from 'node:path';

const KEYS = [
  'STRIPE_SECRET_KEY',
  'STRIPE_PUBLISHABLE_KEY',
  'STRIPE_API_VERSION',
  'BILLING_ORIGIN',
  'BILLING_EMAIL_FROM',
  'BILLING_EMAIL_API_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_PRICE_MONTHLY',
  'STRIPE_PRICE_GIFT',
  'STRIPE_PRICE_GIFT_PREMIUM',
  'STRIPE_PRICE_GIFT_3',
  'STRIPE_PRICE_GIFT_6',
  'ADMIN_PASSWORD',
  'ADMIN_SESSION_SECRET',
  'CF_ACCESS_TEAM_DOMAIN',
  'CF_ACCESS_AUD',
];

function loadEnv() {
  const env = {};
  const file = path.resolve('.dev.vars');
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (KEYS.includes(key) && value) env[key] = value;
    }
  }
  for (const key of KEYS) {
    if (!env[key] && process.env[key]) env[key] = process.env[key];
  }
  return env;
}

async function toRequest(req) {
  const host = req.headers.host || '127.0.0.1:4317';
  const url = `http://${host}${req.url}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue;
    if (['host', 'connection', 'content-length', 'transfer-encoding'].includes(key)) continue;
    headers.set(key, Array.isArray(value) ? value.join(', ') : String(value));
  }
  const method = req.method || 'GET';
  if (method === 'GET' || method === 'HEAD') return new Request(url, { method, headers });
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const body = Buffer.concat(chunks);
  return new Request(url, { method, headers, body: body.length ? body : undefined });
}

export function northstarDevApi() {
  const apiEntry = path.resolve('src/server/api.ts');
  const adminEntry = path.resolve('src/server/admin/handle.ts');
  const cmsEntry = path.resolve('src/server/cms.ts');
  const cmsFile = path.resolve('.cms-content.json');
  return {
    name: 'northstar-dev-api',
    enforce: 'pre',
    configureServer(server) {
      server.ssrLoadModule(cmsEntry).then((cms) => {
        if (!fs.existsSync(cmsFile)) return;
        try {
          cms.setMemoryContent(JSON.parse(fs.readFileSync(cmsFile, 'utf8')));
        } catch {
          /* ignore a broken local draft */
        }
      }).catch(() => {});
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        if (!pathname.startsWith('/api/') && !pathname.startsWith('/admin')) {
          const accept = req.headers.accept || '';
          if (!accept.includes('text/html')) return next();
          const chunks = [];
          const write = res.write.bind(res);
          const end = res.end.bind(res);
          res.write = (chunk, ...rest) => {
            if (chunk && typeof chunk !== 'function') chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            const done = rest.find((item) => typeof item === 'function');
            if (done) done();
            return true;
          };
          res.end = (chunk, ...rest) => {
            if (chunk && typeof chunk !== 'function') chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
            const type = String(res.getHeader('content-type') || '');
            res.write = write;
            res.end = end;
            const body = Buffer.concat(chunks);
            if (!type.includes('text/html') || res.statusCode >= 400) return end(body);
            return server.ssrLoadModule(cmsEntry).then((cms) => {
              const out = Buffer.from(cms.applySiteContent(body.toString('utf8'), cms.memoryContent() || {}));
              res.setHeader('content-length', out.length);
              return end(out);
            }).catch(() => end(body));
          };
          return next();
        }
        try {
          const request = await toRequest(req);
          const mod = await server.ssrLoadModule(pathname.startsWith('/admin') ? adminEntry : apiEntry);
          const response = pathname.startsWith('/admin')
            ? await mod.handleAdmin(request, loadEnv())
            : await mod.handleApi(request, loadEnv());
          if (pathname === '/admin/studio' && request.method === 'POST' && response.status === 200) {
            const cms = await server.ssrLoadModule(cmsEntry);
            const content = cms.memoryContent();
            if (content) fs.writeFileSync(cmsFile, JSON.stringify(content, null, 2));
          }
          res.statusCode = response.status;
          const cookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
          response.headers.forEach((value, key) => {
            if (key.toLowerCase() === 'transfer-encoding' || key.toLowerCase() === 'set-cookie') return;
            res.setHeader(key, value);
          });
          if (cookies.length) {
            for (const cookie of cookies) res.appendHeader('set-cookie', cookie);
          }
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          console.error('dev_api_error', error instanceof Error ? error.message : error);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('content-type', 'application/json; charset=utf-8');
          }
          res.end(JSON.stringify({ ok: false, code: 'error', message: 'Local API error.' }));
        }
      });
    },
  };
}
