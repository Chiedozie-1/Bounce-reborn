// /api/admin/<action>  - everything the admin portal needs. Password protected.
const {
  HttpError, sb, rpc, send, handleError, clientIp, rateLimit, parseBody,
  COOKIE, adminConfigError, makeToken, isAdmin, cookieHeader, safeEqual, UUID,
} = require("../_lib/core");

const PLAYER_COLS =
  "id,name,country,device,os,browser,is_pwa,app_version,created_at,first_seen_day,last_seen_at," +
  "sessions_count,play_seconds,worlds_cleared,stars,rings,kills,deaths,wins,flawless,boxes_opened," +
  "trophies_claimed,journey_claimed,daily_done,balance,spent,login_streak,best_streak,rank_index,owned_count";
const SORTS = ["last_seen_at", "created_at", "play_seconds", "worlds_cleared", "stars", "sessions_count", "balance", "name"];

const num = (v, d, lo, hi) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

function csvCell(v) {
  if (v === null || v === undefined) return "";
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops spreadsheet formula tricks in player names
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function fetchAll(table, query, cap = 50000) {
  const rows = [];
  for (let off = 0; off < cap; off += 1000) {
    const { data } = await sb(`${table}?${query}&limit=1000&offset=${off}`);
    if (!Array.isArray(data) || !data.length) break;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

module.exports = async function handler(req, res) {
  try {
    const action = String(req.query.action || "");

    if (action === "login") {
      if (req.method !== "POST") throw new HttpError(405, "POST only");
      const cfg = adminConfigError();
      if (cfg) throw new HttpError(500, cfg);
      const ip = clientIp(req);
      if (!rateLimit("login:" + ip, 8, 10 * 60000)) throw new HttpError(429, "Too many attempts. Try again in 10 minutes.");
      const body = parseBody(req);
      if (!safeEqual(String(body.password || ""), process.env.ADMIN_PASSWORD)) {
        await new Promise((r) => setTimeout(r, 600));
        throw new HttpError(401, "Wrong password");
      }
      res.setHeader("Set-Cookie", cookieHeader(req, makeToken(), 12 * 3600));
      return send(res, 200, { ok: true });
    }

    if (action === "logout") {
      res.setHeader("Set-Cookie", cookieHeader(req, "", 0));
      return send(res, 200, { ok: true });
    }

    // everything below needs the signed admin cookie
    if (!isAdmin(req)) throw new HttpError(401, "Not signed in");

    switch (action) {
      case "me":
        return send(res, 200, { ok: true });

      case "overview": {
        const days = num(req.query.days, 30, 1, 365);
        return send(res, 200, await rpc("admin_overview", { p_days: days }));
      }

      case "level": {
        const n = num(req.query.n, 1, 1, 30);
        return send(res, 200, await rpc("admin_level", { p_level: n }));
      }

      case "players": {
        const size = num(req.query.size, 25, 5, 100);
        const page = num(req.query.page, 1, 1, 100000);
        const sort = SORTS.includes(req.query.sort) ? req.query.sort : "last_seen_at";
        const dir = req.query.dir === "asc" ? "asc" : "desc";
        let filter = "";
        const q = String(req.query.q || "").replace(/[*,()%\\"]/g, "").trim().slice(0, 40);
        if (q) filter = UUID.test(q) ? `&id=eq.${q.toLowerCase()}` : `&name=ilike.*${encodeURIComponent(q)}*`;
        const { data, headers } = await sb(
          `players?select=${PLAYER_COLS}&order=${sort}.${dir}.nullslast${filter}&limit=${size}&offset=${(page - 1) * size}`,
          { headers: { Prefer: "count=exact" } }
        );
        const total = parseInt(String(headers.get("content-range") || "").split("/")[1], 10);
        return send(res, 200, { rows: data || [], total: Number.isFinite(total) ? total : (data || []).length, page, size });
      }

      case "player": {
        const id = String(req.query.id || "").toLowerCase();
        if (!UUID.test(id)) throw new HttpError(400, "Bad id");
        const [p, ev, se] = await Promise.all([
          sb(`players?select=*&id=eq.${id}`),
          sb(`events?select=type,level,data,created_at&player_id=eq.${id}&order=created_at.desc&limit=150`),
          sb(`sessions?select=started_at,seconds,is_pwa&player_id=eq.${id}&order=started_at.desc&limit=30`),
        ]);
        if (!p.data || !p.data.length) throw new HttpError(404, "Player not found");
        return send(res, 200, { player: p.data[0], events: ev.data || [], sessions: se.data || [] });
      }

      case "export": {
        const table = String(req.query.table || "players");
        let rows;
        if (table === "players") rows = await fetchAll("players", "select=*&order=created_at.asc");
        else if (table === "sessions") rows = await fetchAll("sessions", "select=*&order=started_at.asc");
        else if (table === "events") rows = await fetchAll("events", "select=player_id,type,level,data,created_at&order=id.asc");
        else throw new HttpError(400, "Unknown table");
        const cols = rows.length ? Object.keys(rows[0]) : [];
        const csv = [cols.join(",")].concat(rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))).join("\n");
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="bounce-reborn-${table}-${new Date().toISOString().slice(0, 10)}.csv"`);
        return send(res, 200, csv);
      }

      default:
        throw new HttpError(404, "Unknown action");
    }
  } catch (e) {
    return handleError(res, e);
  }
};
