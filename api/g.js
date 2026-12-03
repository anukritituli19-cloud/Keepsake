// Same-origin relay to Google. The browser can't call these hosts directly
// (photo downloads come back without CORS headers), so this function forwards
// the request with the user's own access token and returns the response.
// Only Google Photos Picker and Google photo-content hosts are allowed.

const ALLOWED = (host) =>
  host === 'photospicker.googleapis.com' || host.endsWith('.googleusercontent.com');

export default async function handler(req, res) {
  const target = req.query.url;
  const auth = req.headers.authorization;
  if (!target || !auth || !auth.startsWith('Bearer ')) {
    return res.status(400).json({ error: 'Missing url or access token' });
  }

  let url;
  try { url = new URL(target); } catch { return res.status(400).json({ error: 'Bad url' }); }
  if (url.protocol !== 'https:' || !ALLOWED(url.hostname)) {
    return res.status(403).json({ error: 'Host not allowed' });
  }

  const method = ['GET', 'POST', 'DELETE'].includes(req.method) ? req.method : 'GET';
  const init = { method, headers: { Authorization: auth } };
  if (method === 'POST') {
    init.headers['Content-Type'] = 'application/json';
    init.body = req.body ? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body)) : '{}';
  }

  try {
    const r = await fetch(url, init);
    const type = r.headers.get('content-type') || 'application/octet-stream';
    res.status(r.status);
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.status(502).json({ error: 'Could not reach Google', detail: String(e) });
  }
}
