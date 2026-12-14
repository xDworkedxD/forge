import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

// Forge free tier: прокси к модели с дневным лимитом токенов, регистрация и учёт.
// Учёт атомарный (SQL-функция forge_reserve блокирует строки): резерв списывается ДО вызова модели,
// после ответа резерв уточняется по фактическому usage (forge_settle). Оборванный запрос резерв не возвращает.
// Секреты (ключ модели, соль хэша IP) лежат в Supabase Vault и в логи не пишутся. Тексты запросов не логируются.
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const PUBLIC_KEY = Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY') || 'sb_publishable_9JzqNWb3-bAfMowzKilGQg_mvrD1o35';
const sb: any = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const authClient = createClient(SUPABASE_URL, PUBLIC_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const ORIGINS = ['https://forge-helper-gamma.vercel.app', 'https://forge-helper-x-d15.vercel.app'];
const dec = new TextDecoder();
const has = (o: object, k: unknown) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);

// Системный промпт строит только сервер из белого списка режимов, языков и уровней.
const EM: Record<string, string> = {
  solve: 'Solve the task: one complete working solution, then 2-4 sentences on the idea and complexity.',
  explain: 'Explain how the code works step by step, note complexity and pitfalls. Do not rewrite the code.',
  bug: 'Find the bugs, explain each cause briefly, give the full fixed code.',
  opt: 'Optimize for speed and readability. Give the improved code, briefly say what changed and the new complexity.',
  test: 'Write test cases: typical, edge and heavy, with expected output.',
  hint: 'Do NOT give full code or the solution. Give 3 escalating hints: idea, key technique or data structure, step plan. Offer the next hint at the end.',
  review: 'Do a code review: correctness, readability, style, security, performance. List issues by importance with fixed snippets.',
  convert: 'Translate the code to the main language, keep logic and idiomatic style. Briefly note differences.',
  doc: 'Add clear comments and docs without changing logic. Output the full code.',
};
const EL: Record<string, string> = { brief: 'Be very brief.', full: 'Explain in detail, step by step.', novice: 'Explain simply, like for a beginner.' };
const LANG: Record<string, string[]> = { cpp: ['C++17'], python: ['Python'], java: ['Java'], c: ['C'], js: ['JavaScript'], cs: ['C#'], go: ['Go'], rust: ['Rust'] };
const DISPOSABLE = ['mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com', 'trashmail.com', 'sharklasers.com', 'getnada.com', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com'];

function sysPrompt(mode: unknown, lang: unknown, level: unknown) {
  const m = has(EM, mode) ? String(mode) : 'solve';
  const l = has(LANG, lang) ? String(lang) : 'cpp';
  const v = has(EL, level) ? String(level) : 'brief';
  return 'Senior programming mentor. Main language: ' + LANG[l][0] + ' (switch only if the user asks for another one). ' + EM[m] + ' ' + EL[v] + ' Reply in Russian. Put code in fenced blocks tagged with the real language of that code (complete programs, stdin/stdout). Sample input/output and tests go in fenced blocks without a language tag. No greetings, no restating the task, no closing remarks, no markdown tables.';
}

// CORS: только точное совпадение со списком; чужой Origin на POST получает 403.
function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  const h: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, content-type, x-device-id, apikey',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Expose-Headers': 'x-forge-remaining, x-forge-limit, x-forge-tier',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
  if (ORIGINS.includes(o)) h['Access-Control-Allow-Origin'] = o;
  return h;
}
const originOk = (req: Request) => { const o = req.headers.get('origin'); return !o || ORIGINS.includes(o); };
function json(req: Request, status: number, body: unknown, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'content-type': 'application/json', ...extra } });
}
const fail = (req: Request, status: number, message: string, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
  json(req, status, { error: { message, ...extra } }, headers);

let cfgCache: { t: number; v: Record<string, string> } | null = null;
async function config() {
  if (cfgCache && Date.now() - cfgCache.t < 30000) return cfgCache.v;
  const { data } = await sb.from('forge_config').select('key,value');
  const v: Record<string, string> = {};
  for (const r of data || []) v[r.key] = r.value;
  cfgCache = { t: Date.now(), v };
  return v;
}
const num = (v: string | undefined, d: number) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : d; };

let groqKey: string | null = null;
async function getKey() {
  if (groqKey) return groqKey;
  const { data } = await sb.rpc('forge_secret', { p_name: 'groq_api_key' });
  groqKey = typeof data === 'string' ? data : null;
  return groqKey;
}
let ipSalt: string | null = null;
async function getSalt() {
  if (ipSalt) return ipSalt;
  const { data } = await sb.rpc('forge_secret', { p_name: 'ip_salt' });
  ipSalt = typeof data === 'string' ? data : 'forge';
  return ipSalt;
}

async function sha(s: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
}
// IP берём из заголовка платформы (Cloudflare перед Supabase), а не из подставляемого клиентом списка.
function rawIp(req: Request) {
  const ip = (req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim().toLowerCase();
  return ip.startsWith('::ffff:') ? ip.slice(7) : ip;
}
function net64(ip: string) {
  if (!ip.includes(':')) return ip;
  const sp = ip.split('::');
  const a = sp[0] ? sp[0].split(':') : [];
  const b = sp.length > 1 && sp[1] ? sp[1].split(':') : [];
  const mid = sp.length > 1 ? Array(Math.max(0, 8 - a.length - b.length)).fill('0') : [];
  return [...a, ...mid, ...b].slice(0, 4).map((x) => x.padStart(4, '0')).join(':');
}
const net24 = (ip: string) => (ip.includes(':') ? net64(ip) : ip.split('.').slice(0, 3).join('.'));
async function ipKey(req: Request) { return await sha((await getSalt()) + ':' + net64(rawIp(req))); }

async function who(req: Request) {
  const ip = await ipKey(req);
  const auth = req.headers.get('authorization') || '';
  const tok = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (tok.split('.').length === 3) {
    const { data, error } = await sb.auth.getUser(tok);
    if (!error && data && data.user) return { tier: 'user', subject: 'u:' + data.user.id, ip, email: data.user.email || '' };
  }
  // id устройства даёт только мягкий лимит: его можно подставить, настоящие лимиты стоят на хэше IP и на общем.
  const did = (req.headers.get('x-device-id') || '').trim();
  const ok = /^[0-9a-f-]{36}$/i.test(did);
  return { tier: 'guest', subject: ok ? 'a:' + did.toLowerCase() : 'a:ip-' + ip, ip, email: '' };
}
async function limitsFor(w: any) {
  const c = await config();
  const guest = w.tier !== 'user';
  return {
    limit: guest ? num(c.anon_limit, 8000) : num(c.user_limit, 12000),
    ipLimit: guest ? num(c.ip_limit_guest, 10000) : num(c.ip_limit, 30000),
    globalLimit: guest ? num(c.global_guest_limit, 105000) : num(c.global_limit, 150000),
    rpm: num(c.rpm_ip, 12),
    model: c.model || 'openai/gpt-oss-120b',
    maxOut: num(c.max_output, 1500),
  };
}
async function settle(w: any, delta: number) {
  if (!delta) return;
  await sb.rpc('forge_settle', { p_subject: w.subject, p_ip: w.ip, p_delta: delta });
}

async function handleUsage(req: Request) {
  const w = await who(req);
  const L = await limitsFor(w);
  const d = new Date().toISOString().slice(0, 10);
  const { data } = await sb.from('usage_daily').select('tokens').eq('subject', w.subject).eq('day', d).maybeSingle();
  const { data: g } = await sb.from('usage_global').select('tokens').eq('day', d).maybeSingle();
  const used = (data && data.tokens) || 0;
  return json(req, 200, { tier: w.tier, email: w.email, used, limit: L.limit, remaining: Math.max(0, L.limit - used), global_ok: ((g && g.tokens) || 0) < L.globalLimit });
}

async function handleChat(req: Request) {
  if (req.method !== 'POST') return fail(req, 405, 'method');
  if (!originOk(req)) return fail(req, 403, 'Недопустимый источник запроса');
  let body: any;
  try { body = await req.json(); } catch { return fail(req, 400, 'Некорректный запрос'); }
  // Белый список: только user и assistant со строковым content. Роль system, model, tools и прочее от клиента игнорируются.
  const raw = Array.isArray(body && body.messages) ? body.messages : [];
  const clean: { role: string; content: string }[] = [];
  let chars = 0;
  for (const m of raw) {
    if (!m || typeof m.content !== 'string') return fail(req, 400, 'Некорректный запрос');
    if (m.role === 'system') continue;
    if (m.role !== 'user' && m.role !== 'assistant') return fail(req, 400, 'Некорректный запрос');
    chars += m.content.length;
    clean.push({ role: m.role, content: m.content });
  }
  if (!clean.length || clean.length > 30 || clean[clean.length - 1].role !== 'user') return fail(req, 400, 'Некорректный запрос');
  if (chars > 30000) return fail(req, 413, 'Запрос слишком большой для бесплатного режима');

  const w = await who(req);
  const L = await limitsFor(w);
  const { data: okRate } = await sb.rpc('forge_hit', { p_subject: 'rl:' + w.ip + ':' + Math.floor(Date.now() / 60000), p_max: L.rpm });
  if (!okRate) return fail(req, 429, 'Слишком часто. Подождите минуту и повторите.');

  const maxOut = Math.min(L.maxOut, Math.max(100, Number(body.max_tokens) || 1000));
  const reserve = Math.min(maxOut + Math.ceil(chars / 3), 4000);
  const { data: r, error: rerr } = await sb.rpc('forge_reserve', { p_subject: w.subject, p_ip: w.ip, p_limit: L.limit, p_ip_limit: L.ipLimit, p_global_limit: L.globalLimit, p_reserve: reserve });
  if (rerr || !r) { console.error('reserve failed', JSON.stringify(rerr)); return fail(req, 503, 'Сервис временно недоступен, попробуйте позже'); }
  const hdr = { 'x-forge-tier': w.tier, 'x-forge-limit': String(L.limit) };
  if (!r.ok) {
    const msg = r.reason === 'global'
      ? 'Бесплатные запросы на сегодня закончились у всех посетителей. Попробуйте завтра или подключите свой ключ в настройках.'
      : r.reason === 'ip'
        ? 'С вашего адреса сегодня слишком много запросов. Попробуйте завтра или подключите свой ключ в настройках.'
        : w.tier === 'guest'
          ? 'Дневной лимит гостя исчерпан. Зарегистрируйтесь бесплатно, чтобы получить больше токенов.'
          : 'Дневной лимит исчерпан. Он обновится завтра, а пока можно подключить свой ключ в настройках.';
    return fail(req, 402, msg, { code: 'quota_exceeded', reason: r.reason, tier: w.tier }, { ...hdr, 'x-forge-remaining': '0' });
  }

  const key = await getKey();
  if (!key) { await settle(w, -reserve); return fail(req, 503, 'Сервис временно недоступен, попробуйте позже'); }
  const payload: any = {
    model: L.model,
    messages: [{ role: 'system', content: sysPrompt(body.mode, body.lang, body.level) }, ...clean],
    max_tokens: maxOut,
    temperature: 0.2,
    stream: true,
  };
  if (L.model.includes('gpt-oss')) payload.reasoning_effort = 'low';
  let up: Response;
  try {
    up = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify(payload) });
  } catch {
    console.error('upstream fetch failed');
    await settle(w, -reserve);
    return fail(req, 502, 'Сервис временно недоступен, попробуйте позже');
  }
  if (!up.ok || !up.body) {
    console.error('upstream status', up.status);
    await up.text().catch(() => '');
    await settle(w, -reserve);
    if (up.status === 429) return fail(req, 429, 'Бесплатный сервер сейчас перегружен. Повторите через минуту.', {}, hdr);
    return fail(req, 502, 'Сервис временно недоступен, попробуйте позже');
  }

  let tail = '';
  const ts = new TransformStream({
    transform(chunk, ctrl) {
      ctrl.enqueue(chunk);
      tail = (tail + dec.decode(chunk, { stream: true })).slice(-4000);
    },
    async flush() {
      let actual = reserve;
      const i = tail.lastIndexOf('total_tokens');
      if (i >= 0) {
        const mm = tail.slice(i + 12, i + 40).match(/[0-9]+/);
        if (mm) actual = Math.min(Number(mm[0]), reserve * 2);
      }
      try { await settle(w, actual - reserve); } catch { console.error('settle failed'); }
    },
  });
  return new Response(up.body.pipeThrough(ts), {
    headers: { ...cors(req), 'content-type': 'text/event-stream', 'cache-control': 'no-cache', ...hdr, 'x-forge-remaining': String(Math.max(0, L.limit - r.used)) },
  });
}

// Проверка пароля по Pwned Passwords через k-анонимность: наружу отправляются только первые 5 символов SHA-1.
async function isPwnedPassword(password: string): Promise<boolean> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password)));
  const hash = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  const response = await fetch('https://api.pwnedpasswords.com/range/' + prefix, {
    headers: { 'Add-Padding': 'true', 'User-Agent': 'Forge-password-check/1.0' },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error('password check unavailable');
  const matches = await response.text();
  return matches.split(/\\r?\\n/).some((line) => {
    const [candidate, count] = line.trim().split(':');
    return candidate?.toUpperCase() === suffix && Number(count) > 0;
  });
}

async function handleSignup(req: Request) {
  if (req.method !== 'POST') return fail(req, 405, 'method');
  if (!originOk(req)) return fail(req, 403, 'Недопустимый источник запроса');
  let b: any;
  try { b = await req.json(); } catch { return fail(req, 400, 'Некорректный запрос'); }

  // Honeypot: обычные пользователи его не видят и не заполняют.
  if (String((b && b.website) || '').trim()) return json(req, 200, { ok: true, confirmation_required: true });

  const email = String((b && b.email) || '').trim().toLowerCase();
  const password = String((b && b.password) || '');
  if (!/^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(email) || email.length > 120) return fail(req, 400, 'Проверьте адрес почты');
  if (DISPOSABLE.includes(email.split('@')[1])) return fail(req, 400, 'Этот почтовый сервис не принимается. Используйте постоянный адрес.');
  if (password.length < 10 || password.length > 72) return fail(req, 400, 'Пароль должен быть от 10 до 72 символов');

  const c = await config();
  const ip = rawIp(req);
  const salt = await getSalt();
  const k1 = await sha(salt + ':s:' + net64(ip));
  const k2 = await sha(salt + ':n:' + net24(ip));
  const r1 = await sb.rpc('forge_hit', { p_subject: 'signup:ip:' + k1, p_max: num(c.signup_ip, 3) });
  const r2 = await sb.rpc('forge_hit', { p_subject: 'signup:net:' + k2, p_max: num(c.signup_net, 8) });
  const r3 = await sb.rpc('forge_hit', { p_subject: 'signup:all', p_max: num(c.signup_all, 300) });
  if (!r1.data || !r2.data || !r3.data) return fail(req, 429, 'Слишком много регистраций. Попробуйте позже.');

  try {
    if (await isPwnedPassword(password)) return fail(req, 400, 'Этот пароль уже встречался в известных утечках. Выберите другой.');
  } catch {
    return fail(req, 503, 'Не удалось проверить безопасность пароля. Попробуйте позже.');
  }

  // Supabase Auth sends the confirmation email when Confirm Email is enabled.
  // Never create a confirmed user through the Admin API.
  const { data, error } = await authClient.auth.signUp({ email, password });
  if (error || !data?.user) {
    console.error('signup failed');
    // The response is intentionally generic to avoid email enumeration.
    return fail(req, 400, 'Не удалось зарегистрироваться. Проверьте адрес и попробуйте снова или войдите в существующий аккаунт.');
  }

  // Fail closed: if Confirm Email is disabled, do not leave an instantly verified account.
  if (data.session) {
    const { error: deleteError } = await sb.auth.admin.deleteUser(data.user.id);
    if (deleteError) console.error('signup cleanup failed');
    return fail(req, 503, 'На сервере не включено подтверждение электронной почты. Регистрация временно недоступна.');
  }

  return json(req, 200, { ok: true, confirmation_required: true });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  const seg = new URL(req.url).pathname.split('/').filter(Boolean).pop() || '';
  try {
    if (seg === 'chat') return await handleChat(req);
    if (seg === 'usage') return await handleUsage(req);
    if (seg === 'signup') return await handleSignup(req);
    if (seg === 'ping') { await sb.rpc('forge_cleanup'); return json(req, 200, { ok: true }); }
    return fail(req, 404, 'not found');
  } catch {
    console.error('forge error');
    return fail(req, 500, 'Внутренняя ошибка');
  }
});
