// Promptora server: keeps the NVIDIA key secret and streams the answer back to the page.
// Set NVIDIA_API_KEY in Netlify → Project configuration → Environment variables.
// Optional: NVIDIA_MODEL to force a specific model from build.nvidia.com.
import { build } from '../../prompts.js';

const API = 'https://integrate.api.nvidia.com/v1';
const MODES = ['interview', 'write', 'refine'];
// Preferred models, best first. The server picks the first one NVIDIA actually offers.
const PREFER = ['kimi-k3', 'nemotron-3-ultra', 'nemotron-3.5-super', 'deepseek-v3', 'qwen3', 'llama-3.3-70b', 'nemotron'];

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj, null, 2), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

let cached = null;
const bad = new Map(); // model -> {t, status}: skipped for 3 minutes after it fails
async function pickModels(key) {
  const forced = Netlify.env.get('NVIDIA_MODEL');
  if (cached) return forced ? [forced, ...cached] : cached;
  let ids = [];
  try {
    const r = await fetch(`${API}/models`, { headers: { Authorization: `Bearer ${key}` } });
    if (r.ok) ids = ((await r.json()).data || []).map(m => m.id).filter(Boolean);
  } catch {}
  const chat = ids.filter(id => !/embed|rerank|guard|reward|safety|parse|ocr|vision-?only|retriever|clip|asr|tts/i.test(id));
  const picked = [];
  for (const p of PREFER) for (const id of chat) if (id.includes(p) && !picked.includes(id)) picked.push(id);
  cached = picked.slice(0, 6);
  if (!cached.length) cached = ['meta/llama-3.3-70b-instruct'];
  return forced ? [forced, ...cached] : cached;
}

export default async (req) => {
  const key = Netlify.env.get('NVIDIA_API_KEY');

  // Open /api/promptora in a browser to check the setup (shows which models will be used, never the key).
  if (req.method === 'GET') {
    if (!key) return json({ ok: false, error: 'missing_key' });
    const skipped = Object.fromEntries([...bad].filter(([, v]) => v.t > Date.now() - 180000).map(([m, v]) => [m, v.status]));
    return json({ ok: true, models: await pickModels(key), skipped });
  }
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400); }
  if (!MODES.includes(body?.mode)) return json({ error: 'bad_mode' }, 400);
  if (!String(body?.data?.idea || '').trim()) return json({ error: 'empty_idea' }, 400);
  if (!key) return json({ error: 'missing_key' }, 500);

  const { system, user, max, temp } = build(body.mode, body.data);
  let last = 0;

  const now = Date.now();
  const list = (await pickModels(key)).filter(m => !(bad.get(m)?.t > now - 180000));
  for (const model of list.length ? list : await pickModels(key)) {
    const r = await fetch(`${API}/chat/completions`, {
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
        headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache', 'x-model': model },
      });
    }
    last = r.status;
    if (r.status === 404 || r.status === 410 || r.status >= 500) bad.set(model, { t: Date.now(), status: r.status });
    if (r.status === 429) return json({ error: 'busy' }, 429);
    if (r.status === 401 || r.status === 403) return json({ error: 'bad_key' }, 500);
    // 404 / 400 / 5xx: this model can't serve us right now, try the next one
  }
  return json({ error: 'no_model', status: last }, 502);
};

export const config = { path: '/api/promptora' };
