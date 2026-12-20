export function studioPage(csrf: string): Response {
  const token = JSON.stringify(csrf);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Edit the site · Northstar</title>
  <style>
    body { margin: 0; font-family: "Segoe UI", sans-serif; color: #081c30; background: #f4f8fc; }
    header { display: flex; gap: 1rem; align-items: center; padding: .7rem 1rem; background: #081c30; color: #fff; }
    header p { margin: 0; flex: 1; font-size: .95rem; }
    a { color: #fbb018; }
    button { background: #fbb018; color: #081c30; font-weight: 700; border: 0; min-height: 44px; padding: .5rem 1rem; cursor: pointer; border-radius: 999px; }
    iframe { width: 100%; height: calc(100vh - 64px); border: 0; background: white; }
  </style>
</head>
<body>
  <header>
    <strong>Edit the site</strong>
    <p>This storefront draws its copy in the browser, so saved edits will not replace those words yet. Prices still stay on the server.</p>
    <a href="/admin">Admin</a>
    <button id="save" type="button">Save</button>
    <span id="status" role="status"></span>
  </header>
  <iframe id="page" title="Website preview" src="/"></iframe>
  <script>
    const csrf = ${token};
    const frame = document.getElementById('page');
    const status = document.getElementById('status');
    function arm() {
      const doc = frame.contentDocument;
      if (!doc) return;
      doc.querySelectorAll('[data-cms]').forEach((el) => {
        el.contentEditable = 'true';
        el.spellcheck = true;
        el.style.outline = '1px dashed #fca800';
        el.style.outlineOffset = '4px';
        el.style.cursor = 'text';
      });
    }
    frame.addEventListener('load', arm);
    document.getElementById('save').addEventListener('click', async () => {
      const doc = frame.contentDocument;
      if (!doc) return;
      const content = {};
      doc.querySelectorAll('[data-cms]').forEach((el) => {
        content[el.getAttribute('data-cms')] = (el.textContent || '').replace(/\\s+/g, ' ').trim();
      });
      status.textContent = 'Saving…';
      const response = await fetch('/admin/studio', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ csrf, content }),
      });
      status.textContent = response.ok ? 'Saved. Visitors will see this copy.' : 'Could not save.';
      if (response.ok) frame.src = '/';
    });
  </script>
</body>
</html>`;
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'",
      'x-frame-options': 'DENY',
      'referrer-policy': 'same-origin',
      'x-content-type-options': 'nosniff',
    },
  });
}
