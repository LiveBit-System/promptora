// Promptora server: keeps the NVIDIA key secret and streams the answer back to the page.
// Set NVIDIA_API_KEY in Netlify → Project configuration → Environment variables.
// Optional: NVIDIA_MODEL to pick another model from build.nvidia.com.
import { build } from '../../prompts.js';

const MODES = ['interview', 'write', 'refine'];
const FALLBACK = ['meta/llama-3.3-70b-instruct', 'meta/llama-3.1-70b-instruct'];

const json = (obj, status) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  if (!MODES.includes(body?.mode)) return json({ error: 'bad_mode' }, 400);
  if (!String(body?.data?.idea || '').trim()) return json({ error: 'empty_idea' }, 400);

  const key = Netlify.env.get('NVIDIA_API_KEY');
  if (!key) return json({ error: 'missing_key' }, 500);

  const { system, user, max, temp } = build(body.mode, body.data);
  const models = [Netlify.env.get('NVIDIA_MODEL'), ...FALLBACK].filter(Boolean);

  for (const model of [...new Set(models)]) {
    const r = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: temp,
        top_p: 0.9,
        max_tokens: max,
        stream: true,
      }),
    });
    if (r.ok) {
      return new Response(r.body, {
        headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' },
      });
    }
    if (r.status === 404 || r.status === 410) continue; // model not available, try the next one
    if (r.status === 429) return json({ error: 'busy' }, 429);
    if (r.status === 401 || r.status === 403) return json({ error: 'bad_key' }, 500);
    return json({ error: 'upstream', status: r.status }, 502);
  }
  return json({ error: 'no_model' }, 502);
};

export const config = { path: '/api/promptora' };
