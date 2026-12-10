// Shared helpers for the Bounce Reborn backend (Vercel serverless functions).
// No external packages are needed.
const crypto = require("crypto");

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/*  Supabase (PostgREST) access, using the secret service key          */
/* ------------------------------------------------------------------ */
function supabaseConfig() {
  let url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  url = url.replace(/\/rest\/v1$/, "");
  const key = (process.env.SUPABASE_SERVICE_KEY || "").trim();
  if (!url || !key) {
    throw new HttpError(500, "Server is missing SUPABASE_URL or SUPABASE_SERVICE_KEY");
  }
  return { url, key };
}

async function sb(path, opts = {}) {
  const { url, key } = supabaseConfig();
  const headers = { apikey: key, "Content-Type": "application/json", ...(opts.headers || {}) };
  // Legacy service_role keys are JWTs; the newer "secret" keys are not and go in apikey only.
  if (key.startsWith("eyJ")) headers.Authorization = "Bearer " + key;
  const res = await fetch(url + "/rest/v1/" + path, {
    method: opts.method || "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error("Supabase error", res.status, path.split("?")[0], text.slice(0, 300));
    throw new HttpError(502, "Database error (" + res.status + ")");
  }
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch (e) { data = null; }
  }
  return { data, headers: res.headers };
}

async function rpc(fn, args) {
  const { data } = await sb("rpc/" + fn, { method: "POST", body: args || {} });
  return data;
}

/* ------------------------------------------------------------------ */
/*  Small utilities                                                    */
/* ------------------------------------------------------------------ */
function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || (req.socket && req.socket.remoteAddress) || "unknown";
}

// Best-effort in-memory rate limiter (resets when a serverless instance restarts).
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  }
  let b = buckets.get(key);
  if (!b || b.reset < now) {
    b = { count: 0, reset: now + windowMs };
    buckets.set(key, b);
  }
  b.count++;
  return b.count <= max;
}

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  if (body === undefined) return res.status(status).end();
  if (typeof body === "string") {
    return res.status(status).send(body);
  }
  return res.status(status).json(body);
}

function parseBody(req) {
  let b = req.body;
  if (typeof b === "string") {
    try { b = JSON.parse(b); } catch (e) { throw new HttpError(400, "Invalid JSON"); }
  }
  if (!b || typeof b !== "object") throw new HttpError(400, "Empty body");
  return b;
}

function handleError(res, e) {
  if (e instanceof HttpError) return send(res, e.status, { error: e.message });
  console.error(e);
  return send(res, 500, { error: "Server error" });
}

/* ------------------------------------------------------------------ */
/*  Browser / device detection from the User-Agent                     */
/* ------------------------------------------------------------------ */
function parseUA(ua) {
  ua = String(ua || "");
  let os = "Other";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/CrOS/i.test(ua)) os = "ChromeOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let browser = "Other";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Firefox|FxiOS/i.test(ua)) browser = "Firefox";
  else if (/CriOS|Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua)) browser = "Safari";

  let device = "desktop";
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) device = "tablet";
  else if (/Mobi|iPhone|iPod|Android/i.test(ua)) device = "mobile";
  return { os, browser, device };
}

/* ------------------------------------------------------------------ */
/*  Admin login cookie (signed, no database needed)                    */
/* ------------------------------------------------------------------ */
const COOKIE = "br_admin";
const SESSION_HOURS = 12;

function b64url(buf) {
  return Buffer.from(buf).toString("base64").replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function sign(payload) {
  const secret = process.env.ADMIN_SECRET || "";
  return b64url(crypto.createHmac("sha256", secret).update(payload).digest());
}
function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}
function adminConfigError() {
  const pw = process.env.ADMIN_PASSWORD || "";
  const secret = process.env.ADMIN_SECRET || "";
  if (pw.length < 10) return "ADMIN_PASSWORD is missing or shorter than 10 characters";
  if (secret.length < 24) return "ADMIN_SECRET is missing or shorter than 24 characters";
  return null;
}
function makeToken() {
  const payload = b64url(JSON.stringify({ exp: Date.now() + SESSION_HOURS * 3600 * 1000 }));
  return payload + "." + sign(payload);
}
function readCookie(req, name) {
  const raw = String(req.headers.cookie || "");
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return "";
}
function isAdmin(req) {
  if (adminConfigError()) return false;
  const token = readCookie(req, COOKIE);
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const expected = sign(payload);
  if (sig.length !== expected.length || !safeEqual(sig, expected)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch (e) {
    return false;
  }
}
function cookieHeader(req, token, maxAge) {
  const secure = String(req.headers["x-forwarded-proto"] || "").startsWith("https") ? "; Secure" : "";
  return COOKIE + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + maxAge + secure;
}

/* ------------------------------------------------------------------ */
/*  Cleaning what the game sends (never trust the browser)             */
/* ------------------------------------------------------------------ */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EID = /^[A-Za-z0-9_-]{4,40}$/;

const int = (v, lo = 0, hi = 1e9) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null;
};
const num = (v, lo = 0, hi = 1e6) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 10) / 10 : null;
};
const str = (v, max = 80) =>
  typeof v === "string"
    ? v.replace(/<[^>]*>/g, "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max)
    : null;

// event type -> allowed fields (i = whole number, n = decimal, s = short text, b = flag)
const EVENT_SPEC = {
  level_start:    { l: "i", dy: "b" },
  level_win:      { l: "i", st: "i", t: "n", d: "i", r: "i", dy: "b" },
  level_death:    { l: "i", x: "i", dy: "b" },
  level_quit:     { l: "i", dy: "b" },
  login_claim:    { day: "i", streak: "i" },
  journey_claim:  { at: "i" },
  trophy_claim:   { id: "s", bc: "i" },
  box_open:       { k: "s" },
  purchase:       { item: "s", cat: "s", price: "i" },
  daily_complete: {},
  install:        {},
  error:          { m: "s", src: "s" },
};

function cleanEvent(raw) {
  if (!raw || typeof raw !== "object") return null;
  const spec = EVENT_SPEC[raw.t];
  if (!spec || typeof raw.id !== "string" || !EID.test(raw.id)) return null;
  const d = {};
  const src = raw.d && typeof raw.d === "object" ? raw.d : {};
  for (const k of Object.keys(spec)) {
    if (src[k] === undefined || src[k] === null) continue;
    let v = null;
    if (spec[k] === "i") v = int(src[k], 0, 1e9);
    else if (spec[k] === "n") v = num(src[k]);
    else if (spec[k] === "s") v = str(src[k], k === "m" ? 160 : 60);
    else if (spec[k] === "b") v = src[k] ? 1 : null;
    if (v !== null && v !== "") d[k] = v;
  }
  if (spec.l && d.l !== undefined && d.l > 99) return null;
  const out = { id: raw.id, t: raw.t, d };
  const ts = Number(raw.ts);
  if (Number.isFinite(ts) && ts > 1.6e12 && ts < 4e12) out.ts = Math.round(ts);
  return out;
}

const PROFILE_INT = {
  worlds: 1000, stars: 5000, rings: 1e9, kills: 1e9, deaths: 1e9, wins: 1e9, flawless: 1e9,
  boxes: 1e9, trophies: 500, journey: 100, daily: 100000, streak: 7, best: 7, rank: 20, owned: 500,
};
const PROFILE_BIG = { balance: 1e12, spent: 1e12 };

function cleanProfile(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  const name = str(raw.name, 24);
  if (name) out.name = name;
  for (const [k, hi] of Object.entries(PROFILE_INT)) {
    if (raw[k] !== undefined) {
      const v = int(raw[k], 0, hi);
      if (v !== null) out[k] = v;
    }
  }
  for (const [k, hi] of Object.entries(PROFILE_BIG)) {
    if (raw[k] !== undefined) {
      const v = int(raw[k], 0, hi);
      if (v !== null) out[k] = v;
    }
  }
  return out;
}

function buildPayload(body, req) {
  const pid = typeof body.pid === "string" ? body.pid.toLowerCase() : "";
  if (!UUID.test(pid)) throw new HttpError(400, "Bad player id");
  const sid = typeof body.sid === "string" && UUID.test(body.sid) ? body.sid.toLowerCase() : null;
  const ua = parseUA(req.headers["user-agent"]);
  const country = String(req.headers["x-vercel-ip-country"] || "").toUpperCase();
  const events = (Array.isArray(body.events) ? body.events.slice(0, 40) : [])
    .map(cleanEvent)
    .filter(Boolean);
  const session = {};
  if (sid) {
    const s = int(body.session && body.session.s, 0, 86400);
    session.s = s === null ? 0 : s;
    const st = Number(body.session && body.session.st);
    if (Number.isFinite(st) && st > 1.6e12 && st < 4e12) session.st = Math.round(st);
  }
  return {
    pid,
    sid,
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    device: ua.device,
    os: ua.os,
    browser: ua.browser,
    pwa: !!body.pwa,
    v: str(body.v, 16),
    lang: str(body.lang, 16),
    screen: typeof body.screen === "string" && /^\d{2,5}x\d{2,5}$/.test(body.screen) ? body.screen : null,
    session,
    profile: cleanProfile(body.profile),
    events,
  };
}

module.exports = {
  HttpError, sb, rpc, send, parseBody, handleError, clientIp, rateLimit, parseUA,
  COOKIE, SESSION_HOURS, adminConfigError, makeToken, isAdmin, cookieHeader, safeEqual,
  buildPayload, UUID, EVENT_SPEC,
};
