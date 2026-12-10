/* Bounce Reborn: anonymous play stats.
   Sends small reports to /api/track so the admin portal can show how the game is doing.
   Nothing personal is collected: a random player ID, the chosen player name, progress numbers and
   device type. Players can switch it off in Settings. It can never break the game: every call is
   wrapped so a failure is silently ignored. */
(function () {
  "use strict";
  var ENDPOINT = "api/track",
    VERSION = "1.1",
    K_PID = "bounceRebornPid",
    K_Q = "bounceRebornQueue",
    K_OFF = "bounceRebornAnalyticsOff",
    FLUSH_MS = 30000, // how often a running session reports
    IDLE_MS = 60000, // no touch/keys for this long = not counted as play time
    NEW_SESSION_MS = 30 * 60000, // away this long = a new session
    MAX_QUEUE = 200,
    MAX_ERRORS = 5;

  var pid,
    sid,
    sessionStart,
    activeSec = 0,
    lastSentSec = -1,
    lastInput = Date.now(),
    hiddenAt = 0,
    queue = [],
    inFlight = false,
    dead = false,
    fails = 0,
    nextAllowed = 0,
    flushTimer = null,
    errorCount = 0,
    seenErrors = {},
    profileFn = null,
    playingFn = null;

  function get(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function set(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }
  function del(k) {
    try { localStorage.removeItem(k); } catch (e) {}
  }
  function uuid() {
    try {
      if (crypto.randomUUID) return crypto.randomUUID();
      var a = new Uint8Array(16);
      crypto.getRandomValues(a);
      a[6] = (a[6] & 15) | 64;
      a[8] = (a[8] & 63) | 128;
      var h = Array.prototype.map.call(a, function (b) { return (b + 256).toString(16).slice(1); }).join("");
      return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
    } catch (e) {
      var s = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
        var r = (Math.random() * 16) | 0;
        return (c === "x" ? r : (r & 3) | 8).toString(16);
      });
      return s;
    }
  }
  function enabled() {
    return get(K_OFF) !== "1";
  }
  function standalone() {
    try {
      return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    } catch (e) { return false; }
  }

  function newSession() {
    sid = uuid();
    sessionStart = Date.now();
    activeSec = 0;
    lastSentSec = -1;
  }
  function saveQueue() {
    set(K_Q, JSON.stringify(queue));
  }

  /* ---- events ---- */
  function event(type, data) {
    try {
      if (!enabled()) return;
      queue.push({ id: uuid().replace(/-/g, "").slice(0, 20), t: type, d: data || {}, ts: Date.now() });
      if (queue.length > MAX_QUEUE) queue = queue.slice(queue.length - MAX_QUEUE);
      saveQueue();
      schedule(2500);
    } catch (e) {}
  }
  function schedule(ms) {
    if (flushTimer || !enabled()) return;
    flushTimer = setTimeout(function () {
      flushTimer = null;
      flush();
    }, ms);
  }

  /* ---- sending ---- */
  function flush(beacon) {
    try {
      if (!enabled() || dead) return;
      if (!beacon && inFlight) return;
      if (!beacon && Date.now() < nextAllowed) {
        schedule(nextAllowed - Date.now() + 200); // try again as soon as the wait is over
        return;
      }
      var evs = queue.slice(0, 40),
        sentSec = activeSec;
      if (!evs.length && sentSec === lastSentSec) return; // nothing new to say
      var body = JSON.stringify({
        pid: pid,
        sid: sid,
        v: VERSION,
        pwa: standalone(),
        lang: (navigator.language || "").slice(0, 16),
        screen: Math.round(innerWidth) + "x" + Math.round(innerHeight),
        session: { s: sentSec, st: sessionStart },
        profile: profileFn ? safeProfile() : undefined,
        events: evs,
      });
      if (beacon) {
        // leaving the page: best effort. Events stay queued and are re-sent next time (the server ignores repeats).
        if (navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, new Blob([body], { type: "text/plain" }));
        return;
      }
      inFlight = true;
      fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body,
        keepalive: true,
      })
        .then(function (r) {
          inFlight = false;
          if (r.ok) {
            fails = 0;
            lastSentSec = sentSec;
            dropSent(evs);
            if (queue.length) schedule(1000);
          } else if (r.status === 404 || r.status === 405) {
            dead = true; // this host has no backend (for example a local preview)
          } else if (r.status === 400) {
            dropSent(evs); // the server rejected this batch: do not retry it forever
          } else {
            backoff();
          }
        })
        .catch(function () {
          inFlight = false;
          backoff();
        });
    } catch (e) {
      inFlight = false;
    }
  }
  function dropSent(evs) {
    var ids = {};
    evs.forEach(function (e) { ids[e.id] = 1; });
    queue = queue.filter(function (e) { return !ids[e.id]; });
    saveQueue();
  }
  function backoff() {
    fails++;
    nextAllowed = Date.now() + Math.min(300000, 15000 * Math.pow(2, fails - 1));
  }
  function safeProfile() {
    try { return profileFn(); } catch (e) { return undefined; }
  }

  /* ---- active play time ---- */
  function bumpInput() {
    lastInput = Date.now();
  }
  function tick() {
    if (document.hidden || !enabled()) return;
    var playing = false;
    try { playing = !!(playingFn && playingFn()); } catch (e) {}
    if (playing || Date.now() - lastInput < IDLE_MS) activeSec++;
  }

  /* ---- JS errors (a few per visit, so you can spot crashes) ---- */
  function logError(msg, where) {
    try {
      msg = String(msg || "").slice(0, 160);
      if (!msg || errorCount >= MAX_ERRORS || seenErrors[msg]) return;
      seenErrors[msg] = 1;
      errorCount++;
      event("error", { m: msg, src: String(where || "").split("/").pop().slice(0, 40) });
    } catch (e) {}
  }

  /* ---- start up ---- */
  pid = get(K_PID);
  if (!pid || pid.length < 30) {
    pid = uuid();
    set(K_PID, pid);
  }
  try {
    var saved = JSON.parse(get(K_Q) || "[]");
    if (Array.isArray(saved)) queue = saved.slice(-MAX_QUEUE);
  } catch (e) {}
  newSession();

  ["pointerdown", "keydown", "touchstart", "wheel"].forEach(function (n) {
    addEventListener(n, bumpInput, { passive: true, capture: true });
  });
  setInterval(tick, 1000);
  setInterval(function () { flush(); }, FLUSH_MS);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      hiddenAt = Date.now();
      flush(true);
    } else if (hiddenAt && Date.now() - hiddenAt > NEW_SESSION_MS) {
      newSession();
      schedule(1500);
    }
  });
  addEventListener("pagehide", function () { flush(true); });
  addEventListener("error", function (e) {
    logError(e.message, (e.filename || "") + ":" + (e.lineno || 0));
  });
  addEventListener("unhandledrejection", function (e) {
    logError("Promise: " + (e.reason && (e.reason.message || e.reason)), "");
  });
  addEventListener("appinstalled", function () { event("install", {}); });
  schedule(4000); // first report shortly after the game opens

  window.BRTrack = {
    event: event,
    flush: function () { schedule(1500); },
    setProfile: function (fn) { profileFn = fn; },
    setPlaying: function (fn) { playingFn = fn; },
    enabled: enabled,
    setEnabled: function (on) {
      if (on) {
        del(K_OFF);
        newSession();
        schedule(1500);
      } else {
        set(K_OFF, "1");
        queue = [];
        del(K_Q);
      }
    },
  };
})();
