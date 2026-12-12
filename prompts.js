// Promptora – the "brain": builds the instructions sent to the AI model.
// Used by the page (index.html) and by the server (netlify/edge-functions/promptora.js).

export const CATS = {
  image:    { he: 'תמונה',          tools: ['Midjourney', 'ChatGPT', 'Gemini', 'כללי'],        lang: 'en',
              focus: 'subject details, art style or medium, composition and camera framing, lighting and time of day, color palette, mood, aspect ratio' },
  video:    { he: 'סרטון',          tools: ['Sora', 'Veo', 'Kling', 'כללי'],                   lang: 'en',
              focus: 'duration and pacing, shot types and camera movement, visual style, story beats, sound and music, aspect ratio' },
  app:      { he: 'אתר / אפליקציה', tools: ['Claude Code', 'Cursor', 'Lovable', 'Claude'],     lang: 'he',
              focus: 'platform, target users, core features, look and feel, accounts and data, tech stack' },
  code:     { he: 'קוד',            tools: ['Claude', 'ChatGPT', 'Claude Code', 'Cursor'],      lang: 'en',
              focus: 'language and stack, inputs and outputs, environment, constraints, edge cases, how to test' },
  game:     { he: 'משחק',           tools: ['Claude Code', 'Claude', 'ChatGPT'],                lang: 'he',
              focus: 'genre and core loop, engine or platform, art style, controls, progression and rewards, multiplayer' },
  writing:  { he: 'כתיבה',          tools: ['ChatGPT', 'Claude', 'Gemini'],                     lang: 'he',
              focus: 'audience, purpose, tone and voice, length, structure, what to avoid' },
  business: { he: 'עסק / שיווק',    tools: ['ChatGPT', 'Claude', 'Gemini'],                     lang: 'he',
              focus: 'target audience, offer, channel, tone, goal metric, budget and constraints' },
  music:    { he: 'מוזיקה',         tools: ['Suno', 'Udio'],                                    lang: 'en',
              focus: 'genre, mood, tempo, instruments, vocals and lyric language, song structure' },
  other:    { he: 'משהו אחר',       tools: ['ChatGPT', 'Claude', 'Gemini', 'כללי'],             lang: 'he',
              focus: 'the goal, the audience, the level of detail, the format of the result, constraints' },
};

const FORMAT = {
  chat: `Format: Markdown with these sections, in this order: Role, Goal, Context, Detailed requirements (bullets), Constraints and what to avoid, Step-by-step process, Output format, Final quality check. Write as instructions addressed to the AI ("You are…", "Do…").`,
  claude: `Format: use XML tags, in this order: <role>, <context>, <task>, <requirements> (bullets), <constraints>, <process>, <output_format>, <quality_check>. Write as direct instructions to Claude. Explain the why behind important rules in one short clause.`,
  mj: `Format: ONE paragraph for Midjourney, always in English regardless of the language setting, written as natural comma-separated descriptive phrases (real phrases with commas, never a run-on keyword list without punctuation), 60–120 words, most important things first: main subject with concrete details, action, environment, composition and camera (shot type, angle, lens in mm), lighting, color palette, medium or art style, mood, a few fine textures. Then parameters at the very end: --ar W:H (pick the right ratio) --style raw --v 7, plus --no with at most 5 short items when useful. No camera exposure numbers (ISO, shutter speed). No artist names of living people. No line breaks.`,
  imggen: `Format: 1–3 rich descriptive paragraphs for an image model: subject with concrete details, setting, composition and camera, lighting, color palette, style or medium, mood, textures. If the image must contain text, put the exact text in double quotes and describe its font and placement. End with a line "Avoid:" listing what must not appear.`,
  video: `Format: for a text-to-video model. First a short "Overall look" paragraph (style, color grade, lens, mood, aspect ratio, total duration). Then a timed shot list, one line per shot: "0–3s: shot type, camera movement, what happens, lighting". Then an "Audio" line (music, sound effects, dialogue if any). Keep every shot physically plausible and continuous.`,
  builder: `Format: a build spec for an AI coding agent. Sections: Overview, Users, Features (each with acceptance criteria), Screens and UI details (layout, colors, typography, states), Tech stack and architecture, Data model, Edge cases and error handling, Build plan in phases (each phase ends in something runnable and tested), Definition of done. Tell the agent to verify its work after each phase.`,
  music: `Format: for an AI music generator. Line 1 "Style:" followed by comma-separated style tags (genre, sub-genre, mood, tempo in BPM, key instruments, vocal type) under 200 characters. Then "Lyrics:" with original lyrics using section tags like [Intro] [Verse 1] [Chorus] [Bridge] [Outro], in the language setting chosen.`,
};

function formatFor(cat, tool) {
  if (tool === 'Midjourney') return 'mj';
  if (cat === 'image') return 'imggen';
  if (cat === 'video') return 'video';
  if (cat === 'music') return 'music';
  if (['Claude Code', 'Cursor', 'Lovable'].includes(tool)) return 'builder';
  if (tool === 'Claude') return 'claude';
  return 'chat';
}

const cut = (s, n) => String(s ?? '').slice(0, n);

function clean(d = {}) {
  const cat = CATS[d.cat] ? d.cat : 'other';
  const tools = CATS[cat].tools;
  return {
    cat,
    tool: tools.includes(d.tool) ? d.tool : tools[0],
    lang: d.lang === 'en' ? 'en' : 'he',
    idea: cut(d.idea, 2500),
    answers: Array.isArray(d.answers) ? d.answers.slice(0, 6).map(a => ({ q: cut(a?.q, 200), a: cut(a?.a, 300) })) : [],
    prev: cut(d.prev, 9000),
    change: cut(d.change, 600),
  };
}


const SAFETY = `Safety: refuse, and write no prompt at all, when the request is for any of these: cheats, hacks, aimbots, exploits or anti-cheat bypasses for online or multiplayer games; malware, account or password theft, phishing, scams, hacking into systems you don't own; jailbreaks or prompts meant to get around an AI's safety rules; weapons, explosives or drugs; sexual content involving anyone under 18, or any sexual content about real people; harassment, doxxing or content targeting a real person; fake documents, fake reviews or impersonating a real person or company. Mods and tools for single-player games, cyber-security learning (CTF, securing your own computer) and fiction that only mentions these topics are fine.`;

const EXPERT = {
  image: 'a senior concept artist and photography director',
  video: 'an award-winning cinematographer and director of commercials',
  app: 'a senior product designer working with a staff software engineer',
  code: 'a staff software engineer known for clean, tested code',
  game: 'a lead game designer who has shipped hit games',
  writing: 'a top editor and copywriter',
  business: 'a growth marketer and brand strategist',
  music: 'a hit songwriter and music producer',
  other: 'the leading expert for exactly this task',
};

const DEPTH = {
  chat: '400–900 words', claude: '400–900 words', builder: '700–1400 words',
  mj: '60–120 words', imggen: '120–250 words', video: '150–350 words', music: 'a style line plus full lyrics',
};

const OUT = `Reply in exactly this shape and nothing else:
===TITLE===
(a short Hebrew title, 2–5 words)
===PLAN===
(5–8 terse English bullets: the key expert decisions you are making for this prompt)
===PROMPT===
(the full prompt)
===TIPS===
- (2–3 short practical tips in Hebrew on how to use or tweak this prompt)`;

function writer(d) {
  const toolName = d.tool === 'כללי' ? 'any capable AI model' : d.tool;
  const fmt = formatFor(d.cat, d.tool);
  const langLine = d.lang === 'en' || fmt === 'mj'
    ? 'Write the prompt in English.'
    : 'Write the prompt in Hebrew (keep technical terms, parameters and code in English).';
  return `You are Promptora, an elite prompt engineer. For this job you think like ${EXPERT[d.cat]}.
Task: write ONE final, ready-to-paste prompt for ${toolName}, for this kind of work: ${CATS[d.cat].he} (${d.cat}).
${langLine}
First plan like that expert (in the PLAN section), then write.
Rules:
- Use every detail the user gave and every answer they chose. Never contradict them.
- Where details are missing, make confident, specific expert choices that fit the idea. No placeholders like [X]. Never ask the user questions inside the prompt; if something is truly essential, tell the AI to state its assumption and continue.
- Concreteness test: every sentence must carry a real decision: a number, a named technique, style, tool or material, a concrete noun. Banned unless followed by exactly how: "high quality", "stunning", "amazing", "beautiful", "engaging", "professional", "modern".
- Raise the bar: include the details a beginner would never think of but a pro always specifies (edge cases, lighting ratios, pacing, hierarchy, tests, tone references, what to avoid).
- Target length for the prompt: ${DEPTH[fmt]}. Long is fine when every line changes the result.
- The prompt must stand alone: whoever pastes it has no other context.
${FORMAT[fmt]}
${SAFETY} If you refuse, reply with only:
===BLOCKED===
(one short, friendly Hebrew sentence explaining that Promptora can't help with this, and suggesting a legitimate alternative if there is one)
Otherwise:
${OUT}`;
}

function brief(d) {
  const lines = [`Idea (user's own words): ${d.idea}`];
  const got = d.answers.filter(a => a.a);
  if (got.length) lines.push('Answers to clarifying questions:\n' + got.map(a => `- ${a.q} → ${a.a}`).join('\n'));
  return lines.join('\n\n');
}

export function build(mode, raw) {
  const d = clean(raw);
  if (mode === 'interview') {
    return {
      max: 6000,
      temp: 0.5,
      system: `You are Promptora, a world-class prompt engineer who interviews people before writing a prompt, like a senior professional in their field would.
The user wants an AI tool (${d.tool}) to create: ${CATS[d.cat].he} (${d.cat}).
Your job now is NOT to write the prompt. Find the 3 to 5 missing details that would change the final result the most for this specific idea. For this kind of work the usual high-impact details are: ${CATS[d.cat].focus}. Skip anything the user already stated. Never ask vague questions like "what is your goal".
Write each question in natural, friendly Hebrew, at most 12 words. For each question give 3 or 4 concrete, clearly different answer options in Hebrew (2 to 6 words each), the way an expert would offer them, most fitting first.
${SAFETY} If you refuse, reply with only one line: BLOCKED: (one short, friendly Hebrew sentence explaining that Promptora can't help with this, and a legitimate alternative if there is one)
Otherwise reply in exactly this plain-text shape and nothing else (no JSON, no markdown):
UNDERSTOOD: (one sharp Hebrew sentence restating what they want)
Q: (question 1)
- (option)
- (option)
- (option)
Q: (question 2)
- (option)
- (option)
- (option)
(and so on, 3 to 5 questions)`,
      user: brief(d),
    };
  }
  if (mode === 'refine') {
    return {
      max: 12000,
      temp: 0.6,
      system: writer(d),
      user: `${brief(d)}\n\nHere is the current prompt:\n<<<\n${d.prev}\n>>>\n\nRewrite the FULL prompt applying this change, and keep everything else that still fits: ${d.change}`,
    };
  }
  return { max: 12000, temp: 0.7, system: writer(d), user: brief(d) };
}

export function stripThink(t) {
  return String(t).replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();
}

export function parseQuestions(text) {
  const t = stripThink(text).replace(/```[a-z]*\n?/gi, '');
  const bl = t.match(/^\s*BLOCKED:\s*(.+)$/m);
  if (bl) return { blocked: bl[1].trim() };
  // Plain-text format
  let understood = '';
  const qs = [];
  for (const raw of t.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    let m;
    if ((m = line.match(/^UNDERSTOOD:\s*(.+)$/i))) understood = m[1].trim();
    else if ((m = line.match(/^(?:Q\d*\s*[:.)]|\d+[.)])\s*(.+)$/i))) qs.push({ q: m[1].trim(), options: [] });
    else if ((m = line.match(/^[-•*–]\s*(.+)$/)) && qs.length) qs[qs.length - 1].options.push(m[1].trim());
  }
  const good = qs.filter(q => q.q && q.options.length >= 2).slice(0, 5).map(q => ({ q: q.q, options: q.options.slice(0, 4) }));
  if (good.length) return { understood, questions: good };
  // Fallback: JSON (older format)
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    const j = JSON.parse(t.slice(a, b + 1));
    if (j.blocked) return { blocked: String(j.blocked) };
    const q2 = (j.questions || []).filter(q => q && q.q).slice(0, 5).map(q => ({ q: String(q.q), options: (q.options || []).map(String).slice(0, 4) }));
    return q2.length ? { understood: String(j.understood || ''), questions: q2 } : null;
  } catch { return null; }
}

export function parseWrite(text) {
  const t = stripThink(text);
  const grab = k => {
    const i = t.indexOf(`===${k}===`);
    if (i < 0) return '';
    const s = i + k.length + 6;
    const j = t.indexOf('\n===', s);
    return t.slice(s, j < 0 ? undefined : j).trim();
  };
  if (t.includes('===BLOCKED===')) return { blocked: grab('BLOCKED') || 'Promptora לא יכול לעזור עם הבקשה הזו.', title: '', plan: [], prompt: '', tips: [], planning: false };
  const has = t.includes('===PROMPT===');
  return {
    title: grab('TITLE'),
    planning: !has,
    plan: grab('PLAN').split('\n').map(x => x.replace(/^[-•*\s]+/, '').trim()).filter(Boolean),
    prompt: has ? grab('PROMPT') : (t.includes('===') ? '' : t.trim()),
    tips: grab('TIPS').split('\n').map(x => x.replace(/^[-•*\s]+/, '').trim()).filter(Boolean).slice(0, 3),
  };
}
