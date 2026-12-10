(function () {
  function $(i) {
    return document.getElementById(i);
  }
  var cv = $("c"),
    x = cv.getContext("2d"),
    lightCv = document.createElement("canvas"),
    lightX = lightCv.getContext("2d"),
    W,
    H,
    SC,
    VW,
    touchControls = matchMedia("(pointer:coarse)").matches,
    DPR = Math.min(2, window.devicePixelRatio || 1);
  function rsz() {
    W = innerWidth;
    H = innerHeight;
    cv.width = W * DPR;
    cv.height = H * DPR;
    SC = H / 720;
    VW = W / SC;
    lightCv.width = Math.max(1, Math.ceil(W * DPR * 0.5));
    lightCv.height = Math.max(1, Math.ceil(H * DPR * 0.5));
  }
  addEventListener("resize", rsz);
  rsz();
  var S = "menu",
    G,
    B,
    P = [],
    AM = [],
    sol,
    hz,
    en,
    rg,
    sp,
    pw,
    mv,
    fl,
    goal,
    N,
    Lw,
    lvN = 1,
    cam = 0,
    keys = {},
    AC = null,
    muted = false,
    dailyMode = false,
    dailyDate = null,
    dailySeed = null,
    dailyObjective = null,
    settingsReturn = "stm",
    PI2 = 6.2832,
    giftBoxUnlockMs = 90 * 60 * 1000,
    TL = 40;
  var save = {
    u: 1,
    s: {},
    daily: {},
    audio: { music: 70, effects: 100 },
  };
  var hasExistingSave = false;
  try {
    var sv = JSON.parse(localStorage.getItem("bouncereborn") || "null");
    if (sv && sv.u) {
      hasExistingSave = true;
      save = sv;
      save.s = save.s || {};
      save.daily = save.daily || {};
      save.audio = save.audio || { music: 70, effects: 100 };
      save.audio.music = Number(save.audio.music);
      save.audio.effects = Number(save.audio.effects);
      if (!Number.isFinite(save.audio.music)) save.audio.music = 70;
      if (!Number.isFinite(save.audio.effects)) save.audio.effects = 100;
    }
  } catch (e) {}
  function normalizePlayerName(name) {
    return typeof name === "string"
      ? Array.from(name.trim().replace(/\s+/g, " ")).slice(0, 20).join("")
      : "";
  }
  save.playerName = normalizePlayerName(save.playerName);
  function utcDate() {
    return new Date().toISOString().slice(0, 10);
  }
  function normalizeEconomy() {
    if (!save.eco) {
      save.eco = !hasExistingSave
        ? { balance: 200, ledger: [] }
        : { balance: 0, ledger: [] };
    }
    save.eco.balance = Number(save.eco.balance);
    if (!Number.isFinite(save.eco.balance) || save.eco.balance < 0)
      save.eco.balance = 0;
    save.eco.ledger = Array.isArray(save.eco.ledger) ? save.eco.ledger : [];
    save.eco.levels = save.eco.levels || {};
    save.eco.rings = save.eco.rings || {};
    save.eco.loginDate = save.eco.loginDate || "";
    var savedLoginStreak = Number(save.eco.loginStreak);
    save.eco.loginStreak = Number.isFinite(savedLoginStreak)
      ? Math.max(0, Math.min(7, Math.floor(savedLoginStreak)))
      : save.eco.loginDate ? 1 : 0;
    save.eco.achievements = save.eco.achievements || {};
    save.eco.owned = save.eco.owned || ["classic"];
    save.eco.equipped = save.eco.equipped || {};
    save.eco.equipped.ball = save.eco.equipped.ball || "classic";
    save.eco.power = save.eco.power || { torch: 0, shield: 0 };
    save.eco.power.torch = Number(save.eco.power.torch) || 0;
    save.eco.power.shield = Number(save.eco.power.shield) || 0;
    save.eco.boxes = Array.isArray(save.eco.boxes)
      ? save.eco.boxes.slice(0, 3)
      : [null, null, null];
    while (save.eco.boxes.length < 3) save.eco.boxes.push(null);
    save.eco.boxes.forEach(function (box) {
      if (box && Number.isFinite(box.earnedAt))
        box.unlockAt = box.earnedAt + giftBoxUnlockMs;
    });
    var pendingBoxCount = Number(save.eco.pendingBox);
    save.eco.pendingBox = Number.isFinite(pendingBoxCount)
      ? Math.max(0, Math.floor(pendingBoxCount))
      : 0;
    save.eco.dailyRewards = save.eco.dailyRewards || {};
    save.eco.journey = save.eco.journey || {};
    save.eco.trophies = save.eco.trophies || {};
    save.stats = save.stats || {};
    if (!Number.isFinite(Number(save.stats.spent)))
      save.stats.spent = save.eco.ledger.reduce(function (t, e) {
        return e && e.amount < 0 ? t - e.amount : t;
      }, 0);
    ["rings", "kills", "deaths", "wins", "playMs", "bestStreak", "boxes", "flawless", "spent"].forEach(function (k) {
      save.stats[k] = Math.max(0, Number(save.stats[k]) || 0);
    });
    save.stats.bestStreak = Math.max(save.stats.bestStreak, save.eco.loginStreak);
    save.u = save.u || 1;
  }
  normalizeEconomy();
  function track(type, data) {
    try {
      if (window.BRTrack) window.BRTrack.event(type, data);
    } catch (e) {}
  }
  function grantOrSpend(key, amount, type, details) {
    var ledgerKey = "bc:" + key;
    if (save.eco.ledger.some(function (entry) {
      return entry.key === ledgerKey;
    })) return false;
    amount = Math.trunc(Number(amount) || 0);
    if (amount < 0 && save.eco.balance + amount < 0) return false;
    save.eco.balance = Math.max(0, save.eco.balance + amount);
    if (amount < 0) save.stats.spent += -amount;
    save.eco.ledger.push({
      key: ledgerKey,
      amount: amount,
      type: type,
      details: details || {},
      at: Date.now(),
    });
    persist();
    updateBalances();
    return true;
  }
  var LOGIN_TRAIL_REWARDS = [
    { bc:100, label:"+100 BC", icon:"coin" },
    { bc:100, label:"+100 BC", icon:"coin" },
    { bc:0, label:"Streetlight ×1", power:"torch", icon:"icons/street-light.png" },
    { bc:150, label:"+150 BC", icon:"coin" },
    { bc:0, label:"Shield ×1", power:"shield", icon:"icons/shield.png" },
    { bc:200, label:"+200 BC", icon:"coin" },
    { bc:300, label:"+300 BC + Box", giftBox:true, icon:"icons/gift.png" },
  ];
  function loginClaimable() {
    return save.eco.loginDate !== utcDate();
  }
  function nextLoginDay() {
    var yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    return save.eco.loginDate === yesterday && save.eco.loginStreak < 7
      ? save.eco.loginStreak + 1
      : 1;
  }
  // Claims today's login reward. Returns { day, reward } or null if already claimed.
  function awardLogin() {
    var date = utcDate();
    if (save.eco.loginDate === date) return null;
    var day = nextLoginDay(),
      reward = LOGIN_TRAIL_REWARDS[day - 1],
      ledgerKey = "bc:login:" + date,
      alreadyAwarded = save.eco.ledger.some(function (entry) {
        return entry.key === ledgerKey;
      });
    if (!alreadyAwarded) {
      save.eco.balance += reward.bc;
      save.eco.ledger.push({
        key:ledgerKey,
        amount:reward.bc,
        type:"login",
        details:{ date:date, day:day },
        at:Date.now(),
      });
    }
    save.eco.loginDate = date;
    save.eco.loginStreak = day;
    save.stats.bestStreak = Math.max(save.stats.bestStreak, day);
    if (!alreadyAwarded && reward.power) save.eco.power[reward.power]++;
    if (!alreadyAwarded && reward.giftBox) earnGiftBox("login-trail:" + date);
    persist();
    updateBalances();
    track("login_claim", { day: day, streak: day });
    return { day:day, reward:reward };
  }
  function claimAchievement(id, title, reward) {
    var catalogReward = Math.max(400, Math.min(1000, Math.trunc(Number(reward) || 400)));
    if (save.eco.achievements[id]) return false;
    if (!grantOrSpend("achievement:" + id, catalogReward, "achievement", { achievementId:id, title:title }))
      return false;
    save.eco.achievements[id] = { rewardPaid:true, at:Date.now() };
    persist();
    return true;
  }
  var BALL_CATALOG = [
    { id:"classic", name:"Classic", rarity:"Common", price:0, colors:["#fff0ed","#ff9a8a","#b81c1c"], preview:"●" },
    { id:"ocean", name:"Ocean", rarity:"Common", price:500, colors:["#d6fbff","#28a9df","#114b9b"], preview:"●" },
    { id:"mint", name:"Mint", rarity:"Common", price:500, colors:["#d0ffe1","#43d69b","#167359"], preview:"●" },
    { id:"lime", name:"Lime", rarity:"Common", price:500, colors:["#f3ffc4","#9bde3a","#3f7d12"], preview:"●" },
    { id:"sunset", name:"Sunset", rarity:"Uncommon", price:1000, colors:["#fff0a0","#ff9c32","#bc3b2b"], preview:"●" },
    { id:"rose", name:"Rose", rarity:"Uncommon", price:1000, colors:["#ffe0ec","#ff6fa8","#a3245a"], preview:"●" },
    { id:"gold", name:"Gold Rush", rarity:"Rare", price:2500, fx:"shine", colors:["#fff6c4","#ffc933","#9a6a00"], preview:"●" },
    { id:"aqua", name:"Aqua Glass", rarity:"Rare", price:2500, fx:"glass", colors:["#e6ffff","#36d6ee","#0b6a86"], preview:"●" },
    { id:"violet", name:"Violet", rarity:"Epic", price:5000, colors:["#f1cbff","#a55be0","#532080"], preview:"●" },
    { id:"magma", name:"Magma", rarity:"Epic", price:5000, fx:"pulse", colors:["#ffe8a0","#ff5a1a","#5a0d00"], preview:"●" },
    { id:"cosmic", name:"Cosmic", rarity:"Legendary", price:10000, fx:"swirl", colors:["#d7e1ff","#5d6eff","#111b66"], preview:"●" },
    { id:"galaxy", name:"Galaxy", rarity:"Legendary", price:10000, fx:"sparkle", colors:["#efe0ff","#7a4dff","#0b0634"], preview:"●" }
  ];
  var PORTAL_CATALOG = [
    { id:"aurora", name:"Aurora Portal", rarity:"Epic", price:3000, colors:["#14335a","#78e6c2"] },
    { id:"sungate", name:"Sun Gate", rarity:"Rare", price:3500, colors:["#4a3410","#ffd23f"] },
    { id:"blossom", name:"Blossom Gate", rarity:"Epic", price:4500, colors:["#4a1d3a","#ff9ac8"] },
    { id:"void", name:"Void Gate", rarity:"Epic", price:6000, colors:["#1a0a40","#a46bff"] },
    { id:"neon", name:"Neon Gate", rarity:"Legendary", price:8000, colors:["#101a40","#3ee6ff"] }
  ];
  function fxPreview(cat, id) {
    return '<span class="pv pv-portal" data-fx="' + id + '"><i class="pp-o"></i><i class="pp-i"></i><em></em><em></em><em></em></span>';
  }
  function updateBalances() {
    if ($("dashboard-balance"))
      $("dashboard-balance-value").textContent = save.eco.balance;
    if ($("shop-balance"))
      $("shop-balance-value").textContent = save.eco.balance;
  }
  function updateDashboard() {
    var world = Math.min(MAX_LEVEL, Math.max(1, Number(save.u) || 1));
    $("dashboard-player-name").textContent = save.playerName || "Player";
    $("dashboard-level").textContent = "World " + world + " / " + MAX_LEVEL;
    $("dashboard-world").textContent = TH[world - 1].n;
    $("dashboard-progress").style.width =
      Math.round(((world - 1) / (MAX_LEVEL - 1)) * 100) + "%";
    ensureRankSeen();
    var rank = RANKS[rankIndex(worldsCleared())];
    paintRank($("dashboard-avatar"), rank);
    $("player-card-open").setAttribute("aria-label", "Open Trophy Room. Rank: " + rank.name + ", " + rank.tier);
    updateAlerts();
  }
  function updateAlerts() {
    if ($("login-trail-open")) $("login-trail-open").classList.toggle("has-alert", loginClaimable());
    if ($("player-card-open")) $("player-card-open").classList.toggle("has-alert", trophyAlertCount() > 0);
  }
  function formatTime(ms) {
    ms = Math.max(0, ms);
    var s = Math.ceil(ms / 1000),
      h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60),
      r = s % 60;
    return (h < 10 ? "0" : "") + h + ":" +
      (m < 10 ? "0" : "") + m + ":" +
      (r < 10 ? "0" : "") + r;
  }
  function placePendingBox() {
    if (!save.eco.pendingBox) return;
    var placed = false;
    for (var i = 0; i < 3; i++) {
      if (save.eco.pendingBox > 0 && !save.eco.boxes[i]) {
        var now = Date.now();
        save.eco.boxes[i] = { id:"box-" + now + "-" + i, earnedAt:now, unlockAt:now + giftBoxUnlockMs };
        save.eco.pendingBox--;
        placed = true;
      }
    }
    if (placed) persist();
  }
  function earnGiftBox(rewardKey) {
    if (save.eco.dailyRewards[rewardKey]) return false;
    save.eco.dailyRewards[rewardKey] = true;
    var now = Date.now();
    for (var i = 0; i < 3; i++) {
      if (!save.eco.boxes[i]) {
        save.eco.boxes[i] = { id:"box-" + now + "-" + i, earnedAt:now, unlockAt:now + giftBoxUnlockMs };
        persist();
        return true;
      }
    }
    save.eco.pendingBox++;
    persist();
    return true;
  }
  function renderLoginTrail() {
    var claimedToday = !loginClaimable(),
      currentDay = claimedToday ? save.eco.loginStreak : nextLoginDay();
    var path = '<svg class="login-trail-path" viewBox="0 0 700 270" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="50,192 150,68 250,192 350,68 450,192 550,68 650,192"></polyline></svg>';
    $("login-trail-map").innerHTML = path + LOGIN_TRAIL_REWARDS.map(function (reward, index) {
      var day = index + 1,
        claimed = claimedToday ? day <= currentDay : day < currentDay,
        current = day === currentDay,
        ready = current && !claimedToday,
        icon = reward.icon === "coin"
          ? '<span class="bc-coin login-trail-coin" aria-hidden="true">BC</span>'
          : '<img src="' + reward.icon + '" alt="">';
      return '<div class="login-trail-node' + (claimed ? " claimed" : "") +
        (current ? " current" : "") + (ready ? " ready" : "") + '" data-day="' + day + '" role="listitem" aria-label="Day ' +
        day + ', ' + reward.label + (claimed ? ', completed' : ready ? ', ready to claim' : ', upcoming') + '">' +
        '<span class="login-trail-day">Day ' + day + '</span>' +
        '<span class="login-trail-token">' + icon +
        (claimed ? '<span class="login-trail-check" aria-hidden="true">✓</span>' : "") +
        '</span><span class="login-trail-reward">' + reward.label + '</span></div>';
    }).join("");
    var claimBtn = $("login-trail-claim");
    claimBtn.textContent = claimedToday
      ? "Claimed today ✓"
      : "Claim Day " + currentDay + " reward";
    claimBtn.disabled = claimedToday;
    claimBtn.classList.toggle("login-trail-claimed", claimedToday);
    updateLoginTrailCountdown();
  }
  var loginPromptShown = false;
  function maybeOpenLoginTrail() {
    if (loginPromptShown || !save.playerName || !loginClaimable()) return;
    loginPromptShown = true;
    $("login-trail-result").textContent = "";
    renderLoginTrail();
    show("loginm");
    $("login-trail-claim").focus();
  }
  function updateLoginTrailCountdown() {
    var now = new Date(),
      nextDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    $("login-next-reward").textContent = loginClaimable()
      ? "Today's reward is ready!"
      : "Next reward in " + formatTime(nextDay - Date.now());
  }

  /* ---------- Trophy Room: Journey, Trophies, Stats ---------- */
  var JOURNEY = [
    { at:1, bc:100, label:"+100 BC", icon:"coin" },
    { at:3, power:"shield", qty:1, label:"Shield ×1", icon:"icons/shield.png" },
    { at:5, bc:250, giftBox:true, label:"+250 BC + Gift Box", icon:"icons/gift.png" },
    { at:8, power:"torch", qty:2, label:"Streetlight ×2", icon:"icons/street-light.png" },
    { at:10, bc:400, label:"+400 BC", icon:"coin" },
    { at:13, power:"shield", qty:2, label:"Shield ×2", icon:"icons/shield.png" },
    { at:16, bc:500, giftBox:true, label:"+500 BC + Gift Box", icon:"icons/gift.png" },
    { at:20, item:"aqua", label:"Aqua Glass Ball" },
    { at:25, item:"gold", label:"Gold Rush Ball" },
    { at:30, item:"galaxy", label:"Galaxy Ball" }
  ];
  var RANKS = [
    { at:0, key:"copper", tier:"Copper", name:"Rookie Roller", c:["#ffcfb0", "#d9733e", "#8a3a14"] },
    { at:3, key:"bronze", tier:"Bronze", name:"Veteran I Roller", c:["#ead0a0", "#b07a35", "#5e3b10"] },
    { at:8, key:"silver", tier:"Silver", name:"Veteran II Roller", c:["#ffffff", "#c3ccd6", "#6b7686"] },
    { at:14, key:"gold", tier:"Gold", name:"Master I Roller", c:["#fff3b0", "#ffc933", "#a06a00"] },
    { at:20, key:"platinum", tier:"Platinum", name:"Master II Roller", c:["#f0ffff", "#8fd3e6", "#3a7f96"] },
    { at:26, key:"emerald", tier:"Emerald", name:"Master III Roller", c:["#c9ffe0", "#2fcf7a", "#0b6b3a"] },
    { at:30, key:"diamond", tier:"Diamond", name:"Grandmaster Roller", c:["#f4feff", "#6fdcff", "#3a6bff"] }
  ];
  function worldsCleared() {
    return Object.keys(save.s).filter(function (k) {
      return Number(k) >= 1 && Number(k) <= MAX_LEVEL && Number(save.s[k]) > 0;
    }).length;
  }
  function totalStars() {
    return Object.keys(save.s).reduce(function (t, k) {
      return t + Math.min(3, Number(save.s[k]) || 0);
    }, 0);
  }
  function perfectWorlds() {
    return Object.keys(save.s).filter(function (k) { return Number(save.s[k]) >= 3; }).length;
  }
  function dailiesDone() {
    return Object.keys(save.daily).filter(function (d) { return Number(save.daily[d]) > 0; }).length;
  }
  function rankIndex(worlds) {
    var idx = 0;
    RANKS.forEach(function (r, i) { if (worlds >= r.at) idx = i; });
    return idx;
  }
  function ensureRankSeen() {
    if (!Number.isFinite(Number(save.rankSeen))) save.rankSeen = rankIndex(worldsCleared());
  }
  function paintRank(el, rank) {
    if (!el) return;
    el.style.setProperty("--ra", rank.c[0]);
    el.style.setProperty("--rb", rank.c[1]);
    el.style.setProperty("--rc", rank.c[2]);
    el.setAttribute("data-rank", rank.key);
  }
  var TROPHIES = [
    { id:"first-clear", name:"First Bounce", desc:"Clear your first world", goal:1, bc:50, val:worldsCleared },
    { id:"clear-5", name:"Getting the Hang of It", desc:"Clear 5 worlds", goal:5, bc:80, val:worldsCleared },
    { id:"clear-10", name:"Double Digits", desc:"Clear 10 worlds", goal:10, bc:150, val:worldsCleared },
    { id:"clear-15", name:"Halfway There", desc:"Clear 15 worlds", goal:15, bc:300, val:worldsCleared },
    { id:"clear-20", name:"Seasoned Roller", desc:"Clear 20 worlds", goal:20, bc:250, val:worldsCleared },
    { id:"clear-25", name:"Almost There", desc:"Clear 25 worlds", goal:25, bc:350, val:worldsCleared },
    { id:"clear-30", name:"World Champion", desc:"Clear all 30 worlds", goal:30, bc:500, val:worldsCleared },
    { id:"stars-10", name:"Star Collector", desc:"Earn 10 stars", goal:10, bc:100, val:totalStars },
    { id:"stars-45", name:"Star Hoarder", desc:"Earn 45 stars", goal:45, bc:250, val:totalStars },
    { id:"stars-70", name:"Constellation", desc:"Earn 70 stars", goal:70, bc:300, val:totalStars },
    { id:"stars-90", name:"Every Star", desc:"Earn all 90 stars", goal:90, bc:450, val:totalStars },
    { id:"perfect-1", name:"Triple Star", desc:"Get 3 stars on a world", goal:1, bc:60, val:perfectWorlds },
    { id:"perfect-5", name:"Perfectionist", desc:"Get 3 stars on 5 worlds", goal:5, bc:250, val:perfectWorlds },
    { id:"perfect-15", name:"Gold Standard", desc:"Get 3 stars on 15 worlds", goal:15, bc:250, val:perfectWorlds },
    { id:"perfect-30", name:"Three-Star Legend", desc:"Get 3 stars on all 30 worlds", goal:30, bc:450, val:perfectWorlds },
    { id:"rings-100", name:"Ring Collector", desc:"Collect 100 rings", goal:100, bc:100, val:function () { return save.stats.rings; } },
    { id:"rings-500", name:"Ring Fan", desc:"Collect 500 rings", goal:500, bc:150, val:function () { return save.stats.rings; } },
    { id:"rings-1000", name:"Ring Master", desc:"Collect 1,000 rings", goal:1000, bc:300, val:function () { return save.stats.rings; } },
    { id:"rings-2500", name:"Ring Tycoon", desc:"Collect 2,500 rings", goal:2500, bc:300, val:function () { return save.stats.rings; } },
    { id:"stomp-10", name:"Squash!", desc:"Stomp 10 enemies", goal:10, bc:60, val:function () { return save.stats.kills; } },
    { id:"stomp-50", name:"Enemy Stomper", desc:"Stomp 50 enemies", goal:50, bc:150, val:function () { return save.stats.kills; } },
    { id:"stomp-200", name:"Enemy Crusher", desc:"Stomp 200 enemies", goal:200, bc:250, val:function () { return save.stats.kills; } },
    { id:"stomp-500", name:"Unstoppable", desc:"Stomp 500 enemies", goal:500, bc:400, val:function () { return save.stats.kills; } },
    { id:"bounce-back", name:"Bounce Back", desc:"Fall 25 times and keep going", goal:25, bc:50, val:function () { return save.stats.deaths; } },
    { id:"never-give-up", name:"Never Give Up", desc:"Fall 100 times and keep going", goal:100, bc:100, val:function () { return save.stats.deaths; } },
    { id:"flawless-1", name:"Clean Run", desc:"Clear a world without falling", goal:1, bc:80, val:function () { return save.stats.flawless; } },
    { id:"flawless-10", name:"Untouchable", desc:"Clear 10 worlds without falling", goal:10, bc:300, val:function () { return save.stats.flawless; } },
    { id:"time-60", name:"Dedicated", desc:"Play for 60 minutes", goal:60, bc:200,unit:"min", val:function () { return Math.floor(save.stats.playMs / 60000); } },
    { id:"time-180", name:"Committed", desc:"Play for 3 hours", goal:180, bc:300,unit:"min", val:function () { return Math.floor(save.stats.playMs / 60000); } },
    { id:"time-600", name:"Bounce Addict", desc:"Play for 10 hours", goal:600, bc:500,unit:"min", val:function () { return Math.floor(save.stats.playMs / 60000); } },
    { id:"daily-1", name:"Daily Starter", desc:"Finish a daily challenge", goal:1, bc:60, val:dailiesDone },
    { id:"daily-3", name:"Daily Devotee", desc:"Finish 3 daily challenges", goal:3, bc:150, val:dailiesDone },
    { id:"daily-7", name:"Daily Regular", desc:"Finish 7 daily challenges", goal:7, bc:250, val:dailiesDone },
    { id:"daily-30", name:"Daily Legend", desc:"Finish 30 daily challenges", goal:30, bc:500, val:dailiesDone },
    { id:"streak-3", name:"On a Roll", desc:"Reach Day 3 on the Login Trail", goal:3, bc:80, val:function () { return save.stats.bestStreak; } },
    { id:"streak-7", name:"Streak Keeper", desc:"Reach Day 7 on the Login Trail", goal:7, bc:200, val:function () { return save.stats.bestStreak; } },
    { id:"shopper", name:"Shopper", desc:"Own 1 shop item", goal:1, bc:60, val:shopItems },
    { id:"collector", name:"Collector", desc:"Own 5 shop items", goal:5, bc:150, val:shopItems },
    { id:"collector-10", name:"Style Collector", desc:"Own 10 shop items", goal:10, bc:300, val:shopItems },
    { id:"box-1", name:"Surprise!", desc:"Open your first Gift Box", goal:1, bc:60, val:function () { return save.stats.boxes; } },
    { id:"box-10", name:"Box Opener", desc:"Open 10 Gift Boxes", goal:10, bc:250, val:function () { return save.stats.boxes; } },
    { id:"spent-2500", name:"Big Spender", desc:"Spend 2,500 BC", goal:2500, bc:100, val:function () { return save.stats.spent; } },
    { id:"rank-bronze", name:"Rank Up: Bronze", desc:"Reach Bronze rank", goal:RANKS[1].at, bc:50, val:worldsCleared },
    { id:"rank-silver", name:"Rank Up: Silver", desc:"Reach Silver rank", goal:RANKS[2].at, bc:80, val:worldsCleared },
    { id:"rank-gold", name:"Rank Up: Gold", desc:"Reach Gold rank", goal:RANKS[3].at, bc:120, val:worldsCleared },
    { id:"rank-platinum", name:"Rank Up: Platinum", desc:"Reach Platinum rank", goal:RANKS[4].at, bc:200, val:worldsCleared },
    { id:"rank-emerald", name:"Rank Up: Emerald", desc:"Reach Emerald rank", goal:RANKS[5].at, bc:300, val:worldsCleared },
    { id:"rank-diamond", name:"Rank Up: Diamond", desc:"Reach Diamond rank", goal:RANKS[6].at, bc:450, val:worldsCleared },
    { id:"journey-all", name:"Journey Complete", desc:"Claim every Journey gift", goal:10, bc:300, val:function () { return Object.keys(save.eco.journey).length; } },
    { id:"hunter-25", name:"Trophy Hunter", desc:"Claim 25 trophies", goal:25, bc:250, val:function () { return Object.keys(save.eco.trophies).length; } }
  ];
  function shopItems() {
    return save.eco.owned.filter(function (id) {
      return id !== "classic" && !!findCatalogItem(id);
    }).length;
  }
  function findCatalogItem(id) {
    var lists = [BALL_CATALOG, PORTAL_CATALOG], i, hit;
    for (i = 0; i < lists.length; i++) {
      hit = lists[i].find(function (it) { return it.id === id; });
      if (hit) return hit;
    }
    return null;
  }
  function trophyAlertCount() {
    var w = worldsCleared(), n = 0;
    JOURNEY.forEach(function (r) { if (!save.eco.journey[r.at] && w >= r.at) n++; });
    TROPHIES.forEach(function (t) { if (!save.eco.trophies[t.id] && t.val() >= t.goal) n++; });
    if (Number.isFinite(Number(save.rankSeen)) && rankIndex(w) > save.rankSeen) n++;
    return n;
  }
  function rewardIcon(r) {
    if (r.item) {
      var it = findCatalogItem(r.item) || { colors:["#fff", "#999", "#333"] };
      return '<span class="tr-orb" style="--oa:' + it.colors[0] + ';--ob:' + it.colors[1] + ';--oc:' + (it.colors[2] || it.colors[1]) + '"></span>';
    }
    if (r.icon === "coin") return '<span class="bc-coin" aria-hidden="true">BC</span>';
    return '<img src="' + r.icon + '" alt="">';
  }
  function claimJourney(at) {
    var r = JOURNEY.find(function (x) { return x.at === at; });
    if (!r || save.eco.journey[at] || worldsCleared() < at) return null;
    save.eco.journey[at] = Date.now();
    var key = "journey:" + at, note = r.label + " added";
    if (r.bc) grantOrSpend(key + ":bc", r.bc, "journey", { at:at });
    if (r.power) save.eco.power[r.power] += r.qty || 1;
    if (r.giftBox) earnGiftBox(key);
    if (r.item) {
      var it = findCatalogItem(r.item);
      if (save.eco.owned.indexOf(r.item) < 0) {
        save.eco.owned.push(r.item);
        note = r.label + " unlocked: find it in the Shop";
      } else {
        var back = Math.round((it ? it.price : 1000) / 2);
        grantOrSpend(key + ":dup", back, "journey", { at:at, duplicate:r.item });
        note = "You already own " + r.label + ", so you got +" + back + " BC instead";
      }
    }
    persist();
    updateBalances();
    track("journey_claim", { at: at });
    return note;
  }
  function claimTrophy(id) {
    var t = TROPHIES.find(function (x) { return x.id === id; });
    if (!t || save.eco.trophies[id] || t.val() < t.goal) return null;
    save.eco.trophies[id] = Date.now();
    grantOrSpend("trophy:" + id, t.bc, "trophy", { id:id });
    persist();
    track("trophy_claim", { id: id, bc: t.bc });
    return t.name + ": +" + t.bc + " BC";
  }
  function claimAllTrophies() {
    var count = 0, bc = 0, again = true;
    while (again) {
      again = false;
      TROPHIES.forEach(function (t) {
        if (!save.eco.trophies[t.id] && t.val() >= t.goal && claimTrophy(t.id)) {
          count++;
          bc += t.bc;
          again = true;
        }
      });
    }
    return count ? count + " trophies: +" + bc + " BC" : null;
  }
  function claimAllJourney() {
    var w = worldsCleared(), count = 0;
    JOURNEY.forEach(function (r) {
      if (!save.eco.journey[r.at] && w >= r.at && claimJourney(r.at)) count++;
    });
    return count ? count + " Journey gifts collected" : null;
  }
  var trTab = "journey";
  function fmtDuration(ms) {
    var m = Math.floor(ms / 60000), h = Math.floor(m / 60);
    return h > 0 ? h + "h " + (m % 60) + "m" : m + "m";
  }
  function renderTrophyRoom(scrollToNext) {
    var worlds = worldsCleared(), stars = totalStars(), html = "";
    $("tr-name").textContent = save.playerName || "Player";
    var ri = rankIndex(worlds), rank = RANKS[ri], nextRank = RANKS[ri + 1];
    paintRank($("tr-avatar"), rank);
    paintRank($("tr-rank"), rank);
    $("tr-rank").textContent = rank.tier + " · " + rank.name;
    $("tr-sum").textContent = worlds + " / " + MAX_LEVEL + " worlds · " + stars + " / " + MAX_LEVEL * 3 + " ★\n" +
      (nextRank
        ? "Next rank: " + nextRank.tier + " · " + (nextRank.at - worlds) + " more world" + (nextRank.at - worlds === 1 ? "" : "s")
        : "Top rank reached!");
    document.querySelectorAll(".tr-tab").forEach(function (b) {
      var on = b.dataset.tab === trTab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    if (trTab === "journey") {
      var jReady = JOURNEY.filter(function (r) { return !save.eco.journey[r.at] && worlds >= r.at; }).length;
      html = (jReady > 1 ? '<button class="btn tr-all" type="button" data-claimall="journey">Claim all (' + jReady + ')</button>' : "") +
        '<div class="tr-trail">' + JOURNEY.map(function (r) {
        var got = !!save.eco.journey[r.at],
          ready = !got && worlds >= r.at,
          state = got ? "claimed" : ready ? "ready" : "locked",
          left = r.at - worlds,
          action = got
            ? '<span class="tr-done">Claimed ✓</span>'
            : ready
              ? '<button class="btn tr-claim" type="button" data-journey="' + r.at + '">Claim</button>'
              : '<span class="tr-togo">' + left + ' more world' + (left === 1 ? "" : "s") + '</span>';
        return '<div class="tr-step is-' + state + '" data-state="' + state + '">' +
          '<span class="tr-node">' + rewardIcon(r) + '</span>' +
          '<span class="tr-info"><strong>Clear ' + r.at + ' world' + (r.at === 1 ? "" : "s") + '</strong><small>' + r.label + '</small></span>' +
          action + '</div>';
      }).join("") + '</div>';
    } else if (trTab === "trophies") {
      var list = TROPHIES.map(function (t) {
        var v = t.val(), got = !!save.eco.trophies[t.id], ready = !got && v >= t.goal;
        return { t:t, v:v, got:got, ready:ready, pct:Math.min(1, v / t.goal) };
      }).sort(function (a, b) {
        var ra = a.got ? 2 : a.ready ? 0 : 1, rb = b.got ? 2 : b.ready ? 0 : 1;
        return ra - rb || b.pct - a.pct;
      });
      var tReady = list.filter(function (x) { return x.ready; }).length,
        tDone = list.filter(function (x) { return x.got; }).length;
      html = '<div class="tr-toolbar"><span class="tr-count">' + tDone + ' / ' + TROPHIES.length + ' trophies claimed</span>' +
        (tReady > 1 ? '<button class="btn tr-all" type="button" data-claimall="trophies">Claim all (' + tReady + ')</button>' : "") + '</div>' +
        '<div class="tr-grid">' + list.map(function (x) {
        var t = x.t, shown = Math.min(x.v, t.goal),
          unit = t.unit ? " " + t.unit : "",
          action = x.got
            ? '<span class="tr-done">Claimed ✓</span>'
            : x.ready
              ? '<button class="btn tr-claim" type="button" data-trophy="' + t.id + '">Claim</button>'
              : "";
        return '<div class="tr-card' + (x.got ? " is-claimed" : x.ready ? " is-ready" : "") + '">' +
          '<span class="tr-badge"><img src="icons/trophy-star.png" alt=""></span>' +
          '<span class="tr-info"><strong>' + t.name + '</strong><small>' + t.desc + '</small></span>' +
          '<span class="tr-bar"><i style="width:' + Math.round(x.pct * 100) + '%"></i></span>' +
          '<span class="tr-foot"><span class="tr-prog">' + shown.toLocaleString("en-US") + ' / ' + t.goal.toLocaleString("en-US") + unit +
          ' · +' + t.bc + ' BC</span>' + action + '</span></div>';
      }).join("") + '</div>';
    } else {
      var tiles = [
        ["Worlds cleared", worlds + " / " + MAX_LEVEL],
        ["Stars earned", stars + " / " + MAX_LEVEL * 3],
        ["3-star worlds", perfectWorlds()],
        ["Daily challenges", dailiesDone()],
        ["Rings collected", save.stats.rings.toLocaleString("en-US")],
        ["Enemies stomped", save.stats.kills.toLocaleString("en-US")],
        ["Falls", save.stats.deaths.toLocaleString("en-US")],
        ["Time played", fmtDuration(save.stats.playMs)],
        ["Best login streak", save.stats.bestStreak + " / 7"]
      ];
      html = '<div class="tr-stats">' + tiles.map(function (x) {
        return '<div class="tr-stat"><small>' + x[0] + '</small><strong>' + x[1] + '</strong></div>';
      }).join("") + '</div>' +
        '<p class="tr-note">Rings, stomps, falls and time played are counted from the day this update arrived.</p>';
    }
    $("tr-body").innerHTML = html;
    if (scrollToNext) {
      var target = $("tr-body").querySelector('.tr-step[data-state="ready"]') ||
        $("tr-body").querySelector('.tr-step[data-state="locked"]');
      if (target) $("tr-body").scrollTop = Math.max(0, target.offsetTop - 70);
    }
    updateAlerts();
  }
  function openTrophyRoom() {
    trTab = "journey";
    ensureRankSeen();
    var ri = rankIndex(worldsCleared()), rankedUp = ri > save.rankSeen;
    if (rankedUp) {
      save.rankSeen = ri;
      persist();
    }
    renderTrophyRoom(true);
    $("tr-message").textContent = rankedUp
      ? "New rank unlocked: " + RANKS[ri].name + " (" + RANKS[ri].tier + ")!"
      : "";
    if (rankedUp) {
      sfx("claim");
      vibrate([30, 40, 60]);
    }
    show("trophym");
    $("tr-back").focus();
  }
  function renderGiftSlots() {
    if (!$("dashboard-gift-slots")) return;
    placePendingBox();
    $("dashboard-gift-slots").innerHTML = save.eco.boxes.map(function (box, i) {
      if (!box) return '<div class="gift-slot"><span>Gift Box Slot ' + (i + 1) + '<br><small>Empty</small></span></div>';
      var giftImage = '<img class="gift-box-image" src="icons/gift.png" alt="">';
      var remaining = box.unlockAt - Date.now();
      if (remaining <= 0)
        return '<button class="gift-slot ready has-box" type="button" data-box="' + i + '" aria-label="Open gift box in slot ' + (i + 1) + '">' +
          giftImage + '<span><small>Tap to open</small></span></button>';
      return '<div class="gift-slot has-box"><img class="gift-box-image" src="icons/gift.png" alt="Gift box">' +
        '<span><small>Unlocks in ' + formatTime(remaining) + '</small></span></div>';
    }).join("") +
      (save.eco.pendingBox ? '<p class="pending-box">Gift Box storage is full. ' +
        save.eco.pendingBox + ' box' + (save.eco.pendingBox === 1 ? '' : 'es') +
        ' pending; open a slot to receive ' + (save.eco.pendingBox === 1 ? 'it' : 'them') + '.</p>' : "");
  }
  function openGiftBox(index) {
    var box = save.eco.boxes[index];
    if (!box || box.unlockAt > Date.now()) return;
    if (!grantOrSpend("box:" + box.id, 500, "gift_box", { boxId:box.id })) return;
    save.stats.boxes++;
    track("box_open", {});
    sfx("gift");
    vibrate([30, 40, 30, 40, 90]);
    var commons = BALL_CATALOG.filter(function (skin) { return skin.rarity === "Common"; });
    var skin = commons.find(function (item) { return save.eco.owned.indexOf(item.id) < 0; });
    var extraTitle, extraCopy, extraIcon;
    if (skin) {
      save.eco.owned.push(skin.id);
      extraTitle = skin.name + " Ball";
      extraCopy = "New " + skin.rarity + " skin added to your collection";
      extraIcon = "●";
    } else {
      grantOrSpend("box-duplicate:" + box.id, 250, "duplicate_conversion", { boxId:box.id });
      extraTitle = "+250 BC duplicate conversion";
      extraCopy = "You already own every Common ball skin";
      extraIcon = "◯";
    }
    save.eco.boxes[index] = null;
    persist();
    placePendingBox();
    renderGiftSlots();
    $("gift-reveal-extra-title").textContent = extraTitle;
    $("gift-reveal-extra-copy").textContent = extraCopy;
    $("gift-reveal-extra-icon").textContent = extraIcon;
    $("gift-reveal-extra").classList.remove("hid");
    show("boxm");
    $("gift-reveal-close").focus();
  }
  var shopCategory = "ball";
  function shopCatalog(category) {
    if (category === "portal") return PORTAL_CATALOG;
    return BALL_CATALOG;
  }
  function renderShop() {
    updateBalances();
    var category = shopCategory,
      catalog = category === "power"
        ? [
            { id:"torch", name:"Streetlight", rarity:"Pack", price:4000, icon:"icons/street-light.png", colors:["#3f2508","#ffd23f"], quantity:3, duration:10 },
            { id:"shield", name:"Shield", rarity:"Pack", price:4000, icon:"icons/shield.png", colors:["#17345a","#78aaff"], quantity:4, duration:3 }
          ]
        : shopCatalog(category);
    $("shop-grid").className = "shop-grid shop-grid-" + category;
    $("shop-grid").innerHTML = catalog.map(function (item) {
      var owned = save.eco.owned.indexOf(item.id) >= 0,
        equipped = category === "ball"
          ? save.eco.equipped.ball === item.id
          : save.eco.equipped[category] === item.id,
        previewA = item.colors && item.colors[0] ? item.colors[0] : "#24304f",
        previewB = item.colors && item.colors[1] ? item.colors[1] : "#4d7cff",
        previewC = item.colors && item.colors[2] ? item.colors[2] : previewB,
        meta = category === "power"
          ? "Pack of " + item.quantity
          : category === "ball" && item.id === "classic"
            ? "Free"
            : item.rarity,
        detail = category === "power"
          ? item.duration + "s each · You have " + (save.eco.power[item.id] || 0)
          : owned
            ? "Owned"
            : "",
        preview = item.icon
          ? '<img src="' + item.icon + '" alt="">'
          : category === "portal"
            ? fxPreview(category, item.id)
            : item.preview,
        buttonText = owned
          ? equipped ? "Equipped" : "Equip"
          : Number(item.price).toLocaleString("en-US") + " BC";
      var buttonLabel = owned
        ? item.name + (equipped ? " equipped" : " equip")
        : "Buy " + item.name + " for " + Number(item.price).toLocaleString("en-US") + " BC";
      return '<article class="shop-item shop-item-' + category + (owned ? " is-owned" : "") +
        '" data-fx="' + (item.fx || "") + '" style="--preview-a:' + previewA + ';--preview-b:' + previewB + ';--preview-c:' + previewC + '">' +
        '<div class="shop-item-preview" aria-hidden="true">' + preview + '</div>' +
        '<strong class="shop-item-name">' + item.name + '</strong>' +
        '<span class="shop-item-meta">' + meta + '</span>' +
        (detail ? '<span class="shop-item-detail">' + detail + '</span>' : "") +
        '<button class="btn shop-item-action" data-category="' + category +
        '" data-item="' + item.id + '" aria-label="' + buttonLabel + '"' +
        (owned && equipped ? " disabled" : "") + '>' + buttonText + '</button></article>';
    }).join("");
  }
  function buyOrEquip(category, id) {
    if (category === "power") {
      var pack = id === "torch" ? { quantity:3, charges:"torch" } : { quantity:4, charges:"shield" };
      if (!grantOrSpend("power-pack:" + id + ":" + Date.now(), -4000, "shop_spend", { itemId:id })) {
        sfx("error");
        $("shop-message").textContent = "Insufficient BC. You need 4,000 BC.";
        return;
      }
      save.eco.power[pack.charges] += pack.quantity;
      track("purchase", { item: id, cat: "power", price: 4000 });
      sfx("buy");
      persist();
      $("shop-message").textContent = pack.quantity + " " + (id === "torch" ? "Streetlight" : "Shield") + " charges added.";
      renderShop();
      return;
    }
    var catalog = shopCatalog(category),
      item = catalog.find(function (entry) { return entry.id === id; });
    if (!item) return;
    if (category === "ball" && save.eco.owned.indexOf(id) >= 0) {
      save.eco.equipped.ball = id;
      persist();
      sfx("equip");
      $("shop-message").textContent = item.name + " equipped.";
      renderShop();
      return;
    }
    if (save.eco.owned.indexOf(id) >= 0) {
      save.eco.equipped[category] = id;
      persist();
      sfx("equip");
      $("shop-message").textContent = item.name + " equipped.";
      renderShop();
      return;
    }
    if (save.eco.balance < item.price) {
      sfx("error");
      $("shop-message").textContent = "Insufficient BC. Shortfall: " + (item.price - save.eco.balance) + " BC.";
      return;
    }
    if (!grantOrSpend("purchase:" + category + ":" + id + ":" + item.price, -item.price, "shop_spend", { itemId:id, category:category })) return;
    save.eco.owned.push(id);
    save.eco.equipped[category] = id;
    persist();
    track("purchase", { item: id, cat: category, price: item.price });
    sfx("buy");
    $("shop-message").textContent = item.name + " purchased and equipped.";
    renderShop();
  }
  function persist() {
    try {
      localStorage.setItem("bouncereborn", JSON.stringify(save));
    } catch (e) {}
  }

  function lockLandscape() {
    if (!matchMedia("(pointer:coarse)").matches) return;
    try {
      if (screen.orientation && screen.orientation.lock)
        screen.orientation.lock("landscape").catch(function () {});
    } catch (e) {}
  }
  addEventListener("orientationchange", lockLandscape);

  /* ---------- Mobile entry + orientation ----------
     Touch devices get a welcome screen and gameplay needs landscape. The dashboard, shop,
     Trophy Room and Login Trail still work in portrait. Orientation lock is never assumed to
     work: if landscape cannot be established a rotate-device overlay is shown instead. */
  var orient = { grace: false, timer: 0, mode: "", portraitOK: false, bound: false };
  function isCoarse() {
    return matchMedia("(pointer:coarse)").matches;
  }
  function isPortraitNow() {
    return matchMedia("(orientation: portrait)").matches;
  }
  function isStandalone() {
    return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  }
  function isIOS() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }
  function fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }
  // Only the top overlay is interactive; everything behind it is made inert.
  function refreshInert() {
    var rotateOpen = !$("rotate").classList.contains("hid"),
      welcomeOpen = !$("mwelcome").classList.contains("hid"),
      top = rotateOpen ? "rotate" : welcomeOpen ? "mwelcome" : "";
    document.querySelectorAll(".modal, #ctl, #js, #tj, #mwelcome").forEach(function (el) {
      if (top && el.id !== top) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
  }
  // Try fullscreen, then lock to landscape. Resolves true only if the screen ends up landscape.
  // Must be called from inside a tap/click handler (browsers require a user gesture).
  function enterLandscapeMode() {
    var steps = Promise.resolve();
    try {
      var el = document.documentElement,
        rf = el.requestFullscreen || el.webkitRequestFullscreen;
      if (!fsElement() && !isStandalone() && rf) {
        var r = rf.call(el, { navigationUI: "hide" });
        if (r && r.catch) steps = r.catch(function () {});
      }
    } catch (e) {}
    return steps
      .then(function () {
        try {
          if (screen.orientation && typeof screen.orientation.lock === "function")
            return screen.orientation.lock("landscape").then(
              function () { return true; },
              function () { return false; },
            );
        } catch (e) {}
        return false;
      })
      .then(function (locked) {
        return new Promise(function (resolve) {
          // give the browser a moment to rotate the viewport after a successful lock
          setTimeout(function () { resolve(!isPortraitNow()); }, locked ? 350 : 0);
        });
      });
  }
  // Runs enterLandscapeMode() and holds the orientation check until it has settled.
  function beginLandscapeAttempt(done) {
    clearTimeout(orient.timer);
    orient.grace = true;
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(orient.timer);
      orient.grace = false;
      if (done) done();
      else syncOrientation();
    }
    orient.timer = setTimeout(finish, 1800); // safety net if the browser never answers
    enterLandscapeMode().then(finish, finish);
  }
  function showRotate(mode) {
    orient.mode = mode;
    $("rot-msg").textContent =
      mode === "level"
        ? "Bounce Reborn is played in landscape. Rotate your device to get back to your run."
        : "Bounce Reborn plays best in landscape. Rotate your device for the full experience.";
    $("rotate-alt").textContent = mode === "level" ? "Back to dashboard" : "Continue in portrait";
    $("rot-tip").classList.toggle("hid", !isIOS());
    var r = $("rotate"),
      wasHidden = r.classList.contains("hid");
    r.classList.remove("hid");
    refreshInert();
    if (wasHidden) {
      try { $("rotate").focus({ preventScroll: true }); } catch (e) {}
    }
  }
  function hideRotate() {
    orient.mode = "";
    if ($("rotate").classList.contains("hid")) return;
    $("rotate").classList.add("hid");
    refreshInert();
  }
  // Idempotent: safe to call from resize, orientation and visibility events.
  function syncOrientation() {
    if (orient.grace) return;
    if (!(isCoarse() && isPortraitNow())) {
      hideRotate();
      return;
    }
    if (S === "play") {
      S = "pause"; // pause the run; the normal Paused menu waits underneath the overlay
      show("psm");
      showRotate("level");
    } else if (S === "pause") {
      showRotate("level");
    }
  }
  function openWelcome() {
    var name = save.playerName && save.playerName !== "Player" ? save.playerName : "";
    $("mw-greet").textContent = name ? "Welcome back, " + name + "!" : "30 worlds. Endless bounce.";
    $("mw-tip").classList.toggle("hid", !(isIOS() && !isStandalone()));
    $("mwelcome").classList.remove("hid", "leaving");
    refreshInert();
    try { $("mwelcome").focus({ preventScroll: true }); } catch (e) {}
  }
  function playNow() {
    try { sessionStorage.setItem("brWelcomed", "1"); } catch (e) {}
    ac(); // unlocks audio inside this tap
    beginLandscapeAttempt(function () {
      if (isCoarse() && isPortraitNow() && !orient.portraitOK) showRotate("entry");
    });
    var w = $("mwelcome");
    w.classList.add("leaving");
    setTimeout(function () {
      w.classList.add("hid");
      w.classList.remove("leaving");
      refreshInert();
    }, 320);
  }
  function rotateAlt() {
    if (orient.mode === "level") {
      hideRotate();
      menu(); // leave the paused level; the dashboard works in portrait
    } else {
      orient.portraitOK = true; // the player chose to browse the dashboard in portrait
      hideRotate();
    }
  }
  function initMobileEntry() {
    if (!orient.bound) {
      orient.bound = true;
      var mq = matchMedia("(orientation: portrait)");
      if (mq.addEventListener) mq.addEventListener("change", syncOrientation);
      else if (mq.addListener) mq.addListener(syncOrientation);
      addEventListener("resize", syncOrientation);
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden) syncOrientation();
      });
      $("mw-play").onclick = playNow;
      $("rotate-alt").onclick = rotateAlt;
    }
    if (!isCoarse()) return; // desktop: nothing changes
    try { if (sessionStorage.getItem("brWelcomed") === "1") return; } catch (e) {}
    openWelcome();
  }
  var AUD = null,
    MUS = { track: "" };
  function ac() {
    if (!AC) {
      try {
        AC = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {}
      if (AC) {
        var comp = AC.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 24;
        comp.ratio.value = 5;
        comp.attack.value = 0.004;
        comp.release.value = 0.2;
        var master = AC.createGain();
        master.gain.value = 0.92;
        master.connect(comp);
        comp.connect(AC.destination);
        var sfxBus = AC.createGain(),
          lobbyBus = AC.createGain(),
          gameBus = AC.createGain(),
          nb = AC.createBuffer(1, AC.sampleRate, AC.sampleRate),
          nd = nb.getChannelData(0);
        for (var i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
        sfxBus.connect(master);
        lobbyBus.gain.value = 0;
        lobbyBus.connect(master);
        gameBus.gain.value = 0;
        gameBus.connect(master);
        AUD = { master: master, sfx: sfxBus, lobby: lobbyBus, game: gameBus, noise: nb };
      }
    }
    if (AC && AC.state === "suspended") AC.resume();
    setupMusic();
  }
  function beep(f, d, t, v, f2, category, delay) {
    if (!AC || !AUD || muted) return;
    var volume = save.audio[category === "music" ? "music" : "effects"] / 100;
    if (volume <= 0) return;
    var n = AC.currentTime + (delay || 0),
      o = AC.createOscillator(),
      g = AC.createGain();
    o.type = t || "square";
    o.frequency.setValueAtTime(f, n);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d);
    g.gain.setValueAtTime((v || 0.05) * volume, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + d);
    o.connect(g);
    g.connect(AUD.sfx);
    o.start(n);
    o.stop(n + d + 0.02);
  }
  function noiseHit(d, v, freq, delay) {
    if (!AC || !AUD || muted) return;
    var volume = save.audio.effects / 100;
    if (volume <= 0) return;
    var n = AC.currentTime + (delay || 0),
      s = AC.createBufferSource(),
      f = AC.createBiquadFilter(),
      g = AC.createGain();
    s.buffer = AUD.noise;
    f.type = "bandpass";
    f.frequency.value = freq || 1800;
    g.gain.setValueAtTime(v * volume, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + d);
    s.connect(f);
    f.connect(g);
    g.connect(AUD.sfx);
    s.start(n);
    s.stop(n + d + 0.02);
  }
  function sfx(name) {
    if (!AC || !AUD || muted) return;
    var i;
    if (name === "click") beep(880, 0.05, "triangle", 0.05, 600);
    else if (name === "tab") {
      beep(620, 0.05, "triangle", 0.05, 900);
    } else if (name === "buy") {
      beep(988, 0.09, "square", 0.06);
      beep(1319, 0.2, "square", 0.06, null, null, 0.09);
      beep(1976, 0.3, "sine", 0.05, null, null, 0.16);
    } else if (name === "equip") {
      beep(520, 0.07, "triangle", 0.07, 780);
      beep(780, 0.1, "triangle", 0.06, null, null, 0.07);
    } else if (name === "error") {
      beep(190, 0.16, "sawtooth", 0.06, 130);
      beep(160, 0.2, "sawtooth", 0.06, 100, null, 0.14);
    } else if (name === "claim") {
      [659, 784, 988, 1319].forEach(function (f, k) {
        beep(f, 0.18, "triangle", 0.07, null, null, k * 0.08);
      });
    } else if (name === "go") {
      beep(180, 0.32, "sawtooth", 0.035, 900);
      noiseHit(0.3, 0.05, 2400, 0);
    } else if (name === "portal") {
      beep(440, 0.18, "sine", 0.08, 880);
      beep(880, 0.35, "sine", 0.09, 1760, null, 0.12);
    } else if (name === "power") {
      beep(560, 0.14, "triangle", 0.08, 1100);
      beep(1100, 0.2, "sine", 0.07, 1500, null, 0.1);
    } else if (name === "gift") {
      for (i = 0; i < 7; i++) {
        beep(170 + (i % 2) * 40, 0.05, "square", 0.045, null, null, i * 0.065);
        noiseHit(0.04, 0.05, 1500, i * 0.065);
      }
      beep(320, 0.16, "sine", 0.14, 900, null, 0.5);
      beep(90, 0.4, "sine", 0.16, 40, null, 0.5);
      noiseHit(0.35, 0.09, 3200, 0.5);
      [523, 659, 784, 1046, 1318, 1568, 2093].forEach(function (f, k) {
        beep(f, 0.3, "triangle", 0.07, null, null, 0.58 + k * 0.075);
        beep(f * 2, 0.25, "sine", 0.03, null, null, 0.6 + k * 0.075);
      });
    }
  }
  function vibrate(pattern) {
    if (navigator.vibrate && matchMedia("(pointer:coarse)").matches)
      navigator.vibrate(pattern);
  }
  var MUSIC_FILES = { lobby: "audio/dashboard.mp3", game: "audio/gameplay.mp3" },
    MUSIC_EL = {},
    MUSIC_STOP = { lobby: 0, game: 0 };
  function setupMusic() {
    if (!AC || !AUD || AUD.musicReady) return;
    AUD.musicReady = true;
    ["lobby", "game"].forEach(function (name) {
      var el = new Audio(MUSIC_FILES[name]);
      el.loop = true;
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      try {
        AC.createMediaElementSource(el).connect(AUD[name]);
      } catch (e) {}
      MUSIC_EL[name] = el;
    });
    // Unlock both players during this tap/key press (needed on iOS); buses are silent until music() fades them in
    MUSIC_EL.game.play().then(
      function () {
        if (MUS.track !== "game") MUSIC_EL.game.pause();
        MUSIC_EL.game.currentTime = 0;
      },
      function () {},
    );
  }
  function pauseMusic() {
    ["lobby", "game"].forEach(function (name) {
      if (MUSIC_EL[name] && !MUSIC_EL[name].paused) MUSIC_EL[name].pause();
      MUSIC_STOP[name] = 0;
    });
    MUS.track = "";
  }
  function music(dt) {
    if (!AC || !AUD || !AUD.musicReady) return;
    var want = muted ? "" : S === "menu" ? "lobby" : S === "play" ? "game" : "",
      vol = Math.max(0, Math.min(1, save.audio.music / 100)),
      t = AC.currentTime,
      now = performance.now();
    if (vol <= 0) want = "";
    AUD.lobby.gain.setTargetAtTime(want === "lobby" ? vol : 0, t, 0.3);
    AUD.game.gain.setTargetAtTime(want === "game" ? vol : 0, t, 0.12);
    MUS.track = want;
    ["lobby", "game"].forEach(function (name) {
      var el = MUSIC_EL[name];
      if (!el) return;
      if (name === want) {
        MUSIC_STOP[name] = 0;
        if (el.paused) {
          var pr = el.play();
          if (pr && pr.catch) pr.catch(function () {});
        }
      } else if (!el.paused) {
        // let the fade-out finish, then pause (position is kept for pause/resume)
        if (!MUSIC_STOP[name]) MUSIC_STOP[name] = now + 900;
        else if (now > MUSIC_STOP[name]) {
          el.pause();
          MUSIC_STOP[name] = 0;
        }
      }
    });
  }
  document.addEventListener(
    "click",
    function (e) {
      var b = e.target.closest && e.target.closest("button, .lobby-icon, .shop-tab, [role=button]");
      if (!b || b.disabled) return;
      ac();
      if (b.id === "tj" || b.id === "pb") return;
      sfx(b.classList.contains("shop-tab") ? "tab" : "click");
    },
    true,
  );
  addEventListener("pointerdown", ac, { once: true });
  addEventListener("keydown", ac, { once: true });

  var TH = [
    {
      n: "Sunny Meadow",
      s: ["#5db8ff", "#e6f7ff"],
      h: ["#8fd18a", "#62bb6c"],
      gt: "#58c25a",
      gd: "#8a5a34",
      pl: "#b6e07a",
      en: "#ff7a59",
      f: "#3aa0ff",
      g: 1800,
      a: "cloud",
      scene: "meadow",
      tip: "A short course to learn the basics.",
    },
    {
      n: "Dune Sea",
      s: ["#ff9f5a", "#ffe9bf"],
      h: ["#f0b46a", "#d99a52"],
      gt: "#e8c26b",
      gd: "#b9853f",
      pl: "#f3d58a",
      en: "#7a4bd1",
      f: "#d98f3a",
      g: 1800,
      wind: 1,
      a: "dust",
      scene: "redland",
      tip: "Desert winds push you around.",
    },
    {
      n: "Frost Peaks",
      s: ["#7fa9f5", "#eaf6ff"],
      h: ["#c8dcff", "#9bbbf0"],
      gt: "#f2fbff",
      gd: "#7aa0cf",
      pl: "#bfe3ff",
      en: "#2f6fd8",
      f: "#6fc3ff",
      g: 1800,
      ice: 1,
      a: "snow",
      scene: "moon",
      tip: "The ice is slippery!",
    },
    {
      n: "Crystal Cave",
      s: ["#0e0826", "#2a1a52"],
      h: ["#2b1d5c", "#3a2878"],
      gt: "#8a6cff",
      gd: "#2a1d4f",
      pl: "#9b86ff",
      en: "#ff4fa3",
      f: "#3b1d7a",
      g: 1800,
      dark: 1,
      a: "spark",
      scene: "dungeon",
      tip: "It is dark. Follow the glow.",
    },
    {
      n: "Magma Core",
      s: ["#2a0606", "#8a2a0a"],
      h: ["#4a130a", "#6a2410"],
      gt: "#6a5a5a",
      gd: "#2b1d1d",
      pl: "#9a7a6a",
      en: "#ffd23f",
      f: "#ff5a1a",
      g: 1800,
      lava: 1,
      a: "ember",
      scene: "redland",
      tip: "Do not touch the lava.",
    },
    {
      n: "Cloud Kingdom",
      s: ["#3d97ff", "#d6f0ff"],
      h: ["#ffffff", "#e6f3ff"],
      gt: "#ffffff",
      gd: "#bcd7f5",
      pl: "#ffffff",
      en: "#ff6fa8",
      f: "#9fd0ff",
      g: 1050,
      a: "cloud",
      scene: "cloud",
      tip: "Low gravity. Float!",
    },
  ];
  var MAX_LEVEL = 30;
  var DAILY_OBJECTIVES = [
    { id: "ring-rush", title: "Ring Rush" },
    { id: "stomp-no-death", title: "Enemy Hunt" },
    { id: "flawless", title: "Flawless Run" },
    { id: "two-lives", title: "Two Lives Left" },
    { id: "checkpoint-tour", title: "Checkpoint Tour" },
    { id: "powerup-hunt", title: "Power-up Hunt" },
    { id: "spring-run", title: "Spring Fling" },
  ];
  /*
  Ball skins are temporarily disabled.
  var SKINS = [
    {
      id: "classic",
      name: "Classic",
      stars: 0,
      colors: ["#ff9a8a", "#ff3b3b", "#a01616"],
    },
    {
      id: "ocean",
      name: "Ocean",
      stars: 5,
      colors: ["#a9eeff", "#28a9df", "#114b9b"],
    },
    {
      id: "sunset",
      name: "Sunset",
      stars: 15,
      colors: ["#fff0a0", "#ff9c32", "#bc3b2b"],
    },
    {
      id: "mint",
      name: "Mint",
      stars: 30,
      colors: ["#d0ffe1", "#43d69b", "#167359"],
    },
    {
      id: "violet",
      name: "Violet",
      stars: 50,
      colors: ["#f1cbff", "#a55be0", "#532080"],
    },
  ];
  function earnedStars() {
    return Object.keys(save.s).reduce(function (total, level) {
      return total + Math.min(3, Number(save.s[level]) || 0);
    }, 0);
  }
  function selectedSkin() {
    return (
      SKINS.find(function (skin) {
        return skin.id === save.skin;
      }) || SKINS[0]
    );
  }
  function buildSkins() {
    var total = earnedStars();
    $("star-total").textContent = "Stars earned: " + total;
    $("skins").innerHTML = SKINS.map(function (skin) {
      var unlocked = total >= skin.stars;
      return (
        '<button class="skin' +
        (save.skin === skin.id ? " selected" : "") +
        '" data-skin="' +
        skin.id +
        '"' +
        (unlocked ? "" : " disabled") +
        '><span class="skin-dot" style="--skin-color:' +
        skin.colors[1] +
        '"></span><span>' +
        skin.name +
        "<small>" +
        (unlocked
          ? save.skin === skin.id
            ? "Selected"
            : "Unlocked"
          : skin.stars + " stars to unlock") +
        "</small></span></button>"
      );
    }).join("");
  }
  */
  function makeTheme(n, s, h, colors, en, scene, block, a, tip, flags) {
    var t = {
      n: n,
      s: s,
      h: h,
      gt: colors[0],
      gd: colors[1],
      pl: colors[2],
      f: colors[3],
      en: en,
      g: 1800,
      scene: scene,
      block: block,
      a: a,
      tip: tip,
    };
    if (flags)
      Object.keys(flags).forEach(function (key) {
        t[key] = flags[key];
      });
    return t;
  }
  TH = TH.concat([
    makeTheme(
      "Wildwood Canopy",
      ["#87c9ee", "#d9f3d7"],
      ["#78ad72", "#39684a"],
      ["#69a95b", "#654c32", "#a9c978", "#4b8a64"],
      "#ff8b67",
      "forest",
      "wood",
      "firefly",
      "Vines and roots crowd the path.",
    ),
    makeTheme(
      "Sunken Keep",
      ["#123441", "#286b72"],
      ["#31565a", "#172e39"],
      ["#47716a", "#263642", "#668b7d", "#153944"],
      "#e8906e",
      "dungeon",
      "stone",
      "spark",
      "Mind the gaps between old stones.",
      { dark: 1 },
    ),
    makeTheme(
      "Scarlet Ridge",
      ["#ee9879", "#f7d1a3"],
      ["#c96955", "#744449"],
      ["#b94b3e", "#59342f", "#d07853", "#542f4c"],
      "#f5d166",
      "redland",
      "stone",
      "ember",
      "The brittle ridge narrows ahead.",
    ),
    makeTheme(
      "Verdant Depths",
      ["#285f69", "#a4c99c"],
      ["#376b54", "#183c37"],
      ["#3d7950", "#3b3028", "#72a667", "#173d48"],
      "#d98fff",
      "forest",
      "wood",
      "firefly",
      "Stay alert beneath the canopy.",
      { dark: 1 },
    ),
    makeTheme(
      "Azure Ruins",
      ["#3c9ac4", "#b9dbe0"],
      ["#578b91", "#31515e"],
      ["#477d78", "#41454a", "#8ba69a", "#306176"],
      "#ffcb68",
      "city",
      "ruin",
      "bird",
      "Broken towers hide narrow landings.",
    ),
    makeTheme(
      "Golden Borough",
      ["#e6a76c", "#f6dfaa"],
      ["#c9a16d", "#79604b"],
      ["#a97b52", "#59463a", "#c79a62", "#916044"],
      "#64c6b7",
      "ruins",
      "ruin",
      "dust",
      "Old rooftops crumble underfoot.",
    ),
    makeTheme(
      "Moonlit Glacier",
      ["#061738", "#367ba8"],
      ["#16345d", "#0b1c38"],
      ["#527f9d", "#24344a", "#9ac8de", "#0a344f"],
      "#8de8ff",
      "moon",
      "ice",
      "snow",
      "Keep your footing beneath the moon.",
      { ice: 1 },
    ),
    makeTheme(
      "Whispering Woods",
      ["#4c956c", "#c5e1a5"],
      ["#477b4c", "#254a35"],
      ["#447849", "#503724", "#ad7941", "#244937"],
      "#ee9a71",
      "forest",
      "wood",
      "firefly",
      "Wooden planks span the forest gaps.",
    ),
    makeTheme(
      "Hollow Bastion",
      ["#172c47", "#607886"],
      ["#40515e", "#202a36"],
      ["#59656a", "#32343b", "#858477", "#273d52"],
      "#d682c1",
      "dungeon",
      "stone",
      "spark",
      "The old bastion is full of traps.",
      { dark: 1 },
    ),
    makeTheme(
      "Crimson Expanse",
      ["#8b3342", "#e59671"],
      ["#b94f45", "#593040"],
      ["#a7473d", "#493139", "#d07855", "#582d3c"],
      "#ffda69",
      "redland",
      "stone",
      "ember",
      "Long jumps cross the scorched earth.",
      { lava: 1 },
    ),
    makeTheme(
      "Firefly Grove",
      ["#123a43", "#47856c"],
      ["#27634b", "#123a37"],
      ["#326d4a", "#40352a", "#739353", "#144850"],
      "#f3a268",
      "forest",
      "wood",
      "firefly",
      "Follow the lights through the dark.",
      { dark: 1 },
    ),
    makeTheme(
      "Drowned Skyline",
      ["#326b88", "#9cc6c6"],
      ["#526f75", "#263e51"],
      ["#456b69", "#39434a", "#84938a", "#24465a"],
      "#ffb76a",
      "city",
      "ruin",
      "rain",
      "The flooded streets are far below.",
    ),
    makeTheme(
      "Sunlit Citadel",
      ["#77b9d1", "#f8dfa3"],
      ["#a9b77d", "#6a5942"],
      ["#829457", "#65513b", "#c5a36a", "#578296"],
      "#d66c4e",
      "ruins",
      "ruin",
      "bird",
      "Leap between the broken towers.",
    ),
    makeTheme(
      "Dustfall Town",
      ["#c87555", "#f2c084"],
      ["#a77b5d", "#5c4540"],
      ["#89634b", "#483936", "#bb8659", "#764536"],
      "#f4d367",
      "ruins",
      "ruin",
      "dust",
      "Loose bricks and shifting sands.",
      { wind: 1 },
    ),
    makeTheme(
      "Ashen Catacombs",
      ["#251b30", "#604455"],
      ["#50404a", "#29252d"],
      ["#625052", "#322c31", "#8e7770", "#352a3e"],
      "#ff965e",
      "dungeon",
      "stone",
      "ember",
      "Ash dims the path through the halls.",
      { dark: 1 },
    ),
    makeTheme(
      "Stormwatch Peaks",
      ["#334e79", "#a8bac2"],
      ["#647c88", "#303d50"],
      ["#6e8689", "#424449", "#a1aaa0", "#3a526a"],
      "#ffcf74",
      "moon",
      "ice",
      "rain",
      "Cross the peaks as the storm builds.",
      { wind: 1 },
    ),
    makeTheme(
      "Frostfall Ruins",
      ["#547b9e", "#d3e8ec"],
      ["#8eaab0", "#485663"],
      ["#9ab6b8", "#4b5155", "#c6d9d4", "#526d83"],
      "#7bdaee",
      "ruins",
      "ice",
      "snow",
      "Ice coats every broken stone.",
      { ice: 1 },
    ),
    makeTheme(
      "Cinderworks",
      ["#321820", "#a94835"],
      ["#7d463b", "#3a2828"],
      ["#87483a", "#38282a", "#bd7250", "#4d2931"],
      "#ffd35c",
      "redland",
      "stone",
      "ember",
      "Hot vents make every landing risky.",
      { lava: 1 },
    ),
    makeTheme(
      "Thornwood",
      ["#315349", "#9ab57a"],
      ["#486348", "#293b32"],
      ["#486448", "#46352a", "#987247", "#273d3e"],
      "#e69c6d",
      "forest",
      "wood",
      "firefly",
      "Thorns guard the narrow wooden bridges.",
      { dark: 1 },
    ),
    makeTheme(
      "Neon Necropolis",
      ["#172849", "#5d4c83"],
      ["#435078", "#24283e"],
      ["#525b78", "#32303e", "#8a7f9d", "#342c63"],
      "#ff79bb",
      "city",
      "ruin",
      "spark",
      "Cracked rooftops glow in the night.",
      { dark: 1 },
    ),
    makeTheme(
      "Sunken Palace",
      ["#16404c", "#6a9c91"],
      ["#54746b", "#263d41"],
      ["#658074", "#3d4140", "#a5a58b", "#234b54"],
      "#ffbd6f",
      "dungeon",
      "stone",
      "rain",
      "The palace floor has nearly vanished.",
    ),
    makeTheme(
      "Obsidian Fields",
      ["#311c36", "#9b514d"],
      ["#6d414b", "#302735"],
      ["#70434a", "#302a30", "#a36355", "#39283c"],
      "#f3d169",
      "redland",
      "stone",
      "ember",
      "Black rock and fire leave little room.",
      { lava: 1 },
    ),
    makeTheme(
      "Last Light Citadel",
      ["#8b7896", "#f0c18c"],
      ["#9d876f", "#554b4d"],
      ["#86715d", "#4a4140", "#b38c68", "#5d4d69"],
      "#f3e080",
      "ruins",
      "ruin",
      "dust",
      "One final climb through the ruins.",
      { wind: 1 },
    ),
    makeTheme(
      "Eclipse Crown",
      ["#090e27", "#372a55"],
      ["#302c50", "#171b32"],
      ["#4c466a", "#252632", "#81749b", "#171c3a"],
      "#ff6d9c",
      "moon",
      "ice",
      "spark",
      "The last path waits in the eclipse.",
      { dark: 1 },
    ),
  ]);
  function th() {
    return TH[lvN - 1];
  }

  function rng(s) {
    return function () {
      s |= 0;
      s = (s + 0x6d2b79f5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function getDailyChallenge() {
    var date = utcDate(),
      hash = 2166136261;
    for (var i = 0; i < date.length; i++)
      hash = Math.imul(hash ^ date.charCodeAt(i), 16777619);
    var seed = hash >>> 0;
    return {
      date: date,
      seed: seed,
      level: (seed % MAX_LEVEL) + 1,
      objectiveId: DAILY_OBJECTIVES[seed % DAILY_OBJECTIVES.length].id,
    };
  }
  function gen(n, seedOverride) {
    var difficulty = (n - 1) / (MAX_LEVEL - 1);
    var r = rng(seedOverride === undefined ? n * 7919 + 13 : seedOverride),
      T = TL,
      gy = 560,
      xx = 0,
      len = Math.min(300, 62 + n * 8) * T,
      since = 0,
      t = TH[n - 1];
    sol = [];
    hz = [];
    en = [];
    rg = [];
    sp = [];
    pw = [];
    mv = [];
    fl = [];
    if (n === 1 && seedOverride === undefined) {
      sol = [
        { x: 0, y: 560, w: 650, h: 500 },
        { x: 700, y: 520, w: 180, h: 18 },
        { x: 920, y: 560, w: 420, h: 500 },
        { x: 1420, y: 560, w: 420, h: 500 },
        { x: 1920, y: 560, w: 480, h: 500 },
        { x: 2480, y: 560, w: 520, h: 500 },
        { x: 1640, y: 420, w: 160, h: 18 },
      ];
      rg = [
        180, 330, 590, 735, 820, 1010, 1260, 1460, 1620, 1780, 1980, 2160, 2340,
        2550, 2700, 2860,
      ].map(function (px, index) {
        return {
          x: px,
          y: index === 3 || index === 4 ? 480 : index === 8 ? 360 : 520,
          c: 0,
        };
      });
      hz = [
        { x: 485, y: 536, w: 40, h: 24 },
        { x: 1060, y: 536, w: 40, h: 24 },
      ];
      en = [];
      sp = [{ x: 1510, y: 548, w: 44, h: 12, t: 0 }];
      pw = [];
      mv = [];
      fl = [
        { x: 1220, y: 560, on: 0 },
        { x: 2040, y: 560, on: 0 },
      ];
      N = rg.length;
      Lw = 3000;
      goal = { x: 2870, y: 470, w: 60, h: 90, open: 0 };
      buildAmbient(t);
      return;
    }
    function ring(px, py) {
      rg.push({ x: px, y: py, c: 0 });
    }
    sol.push({ x: 0, y: gy, w: 10 * T, h: 500 });
    ring(5 * T, gy - 40);
    ring(7 * T, gy - 70);
    xx = 10 * T;
    while (xx < len) {
      if (r() < 0.24 + difficulty * 0.12) {
        var gw = Math.floor((2 + r() * (1.3 + difficulty * 0.55)) * T);
        if (gw >= 3 * T || t.lava || r() < 0.35)
          mv.push({
            x: xx + gw / 2 - 50,
            y: gy - 30,
            w: 100,
            h: 16,
            ox: xx + gw / 2 - 50,
            amp: Math.max(18, gw / 2 - 62),
            sp: 1.3 + r(),
            ph: r() * 6,
            dx: 0,
            dy: 0,
            mv: 1,
          });
        ring(xx + gw / 2, gy - 95);
        xx += gw;
      }
      if (r() < 0.32 + difficulty * 0.18)
        gy = Math.max(
          400,
          Math.min(
            600,
            gy + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2)) * T,
          ),
        );
      var w = Math.floor(4 + r() * (6 - difficulty * 2)) * T,
        sx = xx,
        nr = 2 + Math.floor(r() * 3);
      sol.push({ x: sx, y: gy, w: w, h: 500 });
      for (var k = 0; k < nr; k++)
        ring(sx + (w * (k + 1)) / (nr + 1), gy - 34 - (k % 2) * 30);
      if (r() < 0.2 + difficulty * 0.42 && w >= 5 * T)
        hz.push({
          x: sx + 2 * T + Math.floor(r() * Math.max(1, w - 4 * T - 80)),
          y: gy - 24,
          w: T * (r() < 0.5 ? 1 : 2),
          h: 24,
        });
      if (r() < 0.18 + difficulty * 0.36 && w >= 6 * T)
        en.push({
          x: sx + w / 2,
          y: gy - 14,
          r: 14,
          a: sx + T,
          b: sx + w - T,
          d: 1,
          sp: 50 + n * 3 + r() * 20,
        });
      if (r() < 0.3 + difficulty * 0.15) {
        var pwd = (3 + Math.floor(r() * 2)) * T,
          ppx = sx + (w - pwd) / 2;
        sol.push({ x: ppx, y: gy - 95, w: pwd, h: 18 });
        ring(ppx + pwd * 0.3, gy - 132);
        ring(ppx + pwd * 0.7, gy - 132);
      } else if (r() < 0.3 && w >= 7 * T) {
        sp.push({ x: sx + 1.5 * T, y: gy - 12, w: 40, h: 12, t: 0 });
        sol.push({ x: sx + 4 * T, y: gy - 235, w: 3 * T, h: 18 });
        ring(sx + 4.7 * T, gy - 272);
        ring(sx + 6.3 * T, gy - 272);
      }
      if (r() < 0.16 - difficulty * 0.08)
        pw.push({ x: sx + w / 2, y: gy - 70, t: r() < 0.5 ? "s" : "j" });
      if (since > (35 - difficulty * 8) * T) {
        fl.push({ x: sx + T, y: gy, on: 0 });
        since = 0;
      }
      since += w;
      xx += w;
    }
    sol.push({ x: xx, y: gy, w: 9 * T, h: 500 });
    goal = { x: xx + 5 * T, y: gy - 90, w: 60, h: 90, open: 0 };
    rg = rg.filter(function (q) {
      return (
        !hz.some(function (h) {
          return q.x > h.x - 34 && q.x < h.x + h.w + 34 && q.y > h.y - 90;
        }) &&
        !en.some(function (e) {
          return (
            q.x > e.a - 20 && q.x < e.b + 20 && q.y > e.y - 62 && q.y < e.y + 20
          );
        })
      );
    });
    N = rg.length;
    Lw = xx + 9 * T;
    buildAmbient(t);
  }
  function prepareDailyObjective(challenge) {
    var candidates = sol.filter(function (platform) {
      return (
        platform.h > 100 &&
        platform.w >= 4 * TL &&
        platform.x > 6 * TL &&
        platform.x + platform.w < goal.x - 120 &&
        !hz.some(function (hazard) {
          return (
            hazard.x < platform.x + platform.w &&
            hazard.x + hazard.w > platform.x
          );
        })
      );
    });
    var id = challenge.objectiveId,
      target,
      limit,
      label;
    if (id === "ring-rush") {
      target = Math.min(N, Math.max(12, Math.floor(N * 0.45)));
      limit = 40 + Math.round(lvN * 1.5);
      label = "Collect " + target + " rings in " + limit + " seconds";
      return {
        id: id,
        title: label,
        target: target,
        limit: limit,
        complete: false,
      };
    }
    if (id === "stomp-no-death") {
      target = 2 + ((challenge.seed >>> 4) % 3);
      for (var enemyIndex = 0; enemyIndex < candidates.length; enemyIndex++) {
        if (en.length >= target) break;
        var enemyPlatform = candidates[enemyIndex],
          enemyX = enemyPlatform.x + enemyPlatform.w / 2;
        if (
          en.some(function (enemy) {
            return Math.abs(enemy.x - enemyX) < 100;
          })
        )
          continue;
        en.push({
          x: enemyX,
          y: enemyPlatform.y - 14,
          r: 14,
          a: enemyPlatform.x + TL,
          b: enemyPlatform.x + enemyPlatform.w - TL,
          d: 1,
          sp: 70 + lvN * 2,
        });
      }
      target = Math.min(target, en.length);
      if (target > 0)
        return {
          id: id,
          title: "Stomp " + target + " enemies without dying",
          target: target,
        };
      id = "flawless";
    }
    if (id === "checkpoint-tour") {
      target = Math.min(1 + ((challenge.seed >>> 5) % 2), candidates.length);
      for (
        var checkpointIndex = 0;
        checkpointIndex < target;
        checkpointIndex++
      ) {
        var checkpointPlatform = candidates[checkpointIndex],
          checkpointX = checkpointPlatform.x + checkpointPlatform.w * 0.65;
        if (
          !fl.some(function (flag) {
            return Math.abs(flag.x - checkpointX) < 100;
          })
        )
          fl.push({ x: checkpointX, y: checkpointPlatform.y, on: 0 });
      }
      target = Math.min(target, fl.length);
      if (target > 0)
        return {
          id: id,
          title: "Activate " + target + " checkpoints",
          target: target,
        };
      id = "flawless";
    }
    if (id === "powerup-hunt") {
      target = 2 + ((challenge.seed >>> 6) % 2);
      for (var powerIndex = 0; powerIndex < candidates.length; powerIndex++) {
        if (pw.length >= target) break;
        var powerPlatform = candidates[powerIndex],
          powerX = powerPlatform.x + powerPlatform.w * 0.55;
        if (
          pw.some(function (power) {
            return Math.abs(power.x - powerX) < 90;
          })
        )
          continue;
        pw.push({
          x: powerX,
          y: powerPlatform.y - 70,
          t: powerIndex % 2 ? "s" : "j",
        });
      }
      target = Math.min(target, pw.length);
      if (target > 0)
        return {
          id: id,
          title: "Collect " + target + " power-ups",
          target: target,
        };
      id = "flawless";
    }
    if (id === "spring-run") {
      target = 2 + ((challenge.seed >>> 7) % 2);
      for (
        var springIndex = 0;
        springIndex < candidates.length;
        springIndex++
      ) {
        if (sp.length >= target) break;
        var springPlatform = candidates[springIndex],
          springX = springPlatform.x + springPlatform.w * 0.6;
        if (
          sp.some(function (spring) {
            return Math.abs(spring.x - springX) < 90;
          })
        )
          continue;
        sp.push({
          x: springX,
          y: springPlatform.y - 12,
          w: 44,
          h: 12,
          t: 0,
        });
      }
      target = Math.min(target, sp.length);
      if (target > 0)
        return {
          id: id,
          title: "Activate " + target + " different jump pads",
          target: target,
        };
      id = "flawless";
    }
    if (id === "two-lives")
      return { id: id, title: "Finish with exactly 2 lives" };
    return {
      id: "flawless",
      title: "Finish without losing a life",
    };
  }

  function newBall(px, py) {
    return {
      x: px,
      y: py,
      vx: 0,
      vy: 0,
      r: 16,
      gr: false,
      coy: 0,
      jb: 0,
      dj: 0,
      sq: 0,
      rot: 0,
    };
  }
  function show(id) {
    ["stm", "welcomem", "lvm", "shopm", "loginm", "trophym", "psm", "stgm", "wnm", "boxm", "ovm", "installm"].forEach(function (m) {
      $(m).classList.toggle("hid", m !== id);
    });
  }
  function hud(on) {
    ["ctl", "js", "tj"].forEach(function (i) {
      if (!on) $(i).classList.add("hid");
    });
  }
  function start(n, fresh, challenge) {
    ac();
    lockLandscape();
    if (isCoarse() && isPortraitNow() && !orient.grace) beginLandscapeAttempt();
    var sc = G && !fresh ? G.score : 0,
      lv = G && !fresh ? G.lives : 3;
    dailyMode = !!challenge;
    dailyDate = challenge ? challenge.date : null;
    dailySeed = challenge ? challenge.seed : null;
    if (challenge) n = challenge.level;
    lvN = n;
    if (!challenge) track("level_start", { l: n });
    gen(n, dailyMode ? dailySeed : undefined);
    dailyObjective = challenge ? prepareDailyObjective(challenge) : null;
    G = {
      t: 0,
      mt: 0,
      score: sc,
      lives: lv,
      rings: 0,
      cp: { x: 100, y: 480 },
      inv: 0,
      sh: 0,
      pj: 0,
      intro: 2.4,
      msg: 0,
      deaths: 0,
      kills: 0,
      powerups: 0,
      checkpoints: 0,
      springHits: 0,
      ringEarned: 0,
      torchActive: 0,
      shieldActive: 0,
      trailTimer: 0,
      bounceEffectTimer: 0,
      fxr: [],
      runId: Date.now() + "-" + Math.random().toString(36).slice(2),
    };
    B = newBall(100, 480);
    P = [];
    cam = 0;
    if (MUSIC_EL.game) MUSIC_EL.game.currentTime = 0;
    S = "play";
    sfx("go");
    show(null);
    $("ctl").classList.remove("hid");
    updatePowerHud();
    if (touchControls)
      ["js", "tj"].forEach(function (i) {
        $(i).classList.remove("hid");
      });
    $("rt").textContent = dailyMode ? "Retry challenge" : "Try again";
    keys.ax = 0;
    syncOrientation(); // portrait on a touch device: pause behind the rotate overlay (waits while a landscape attempt settles)
  }
  function menu() {
    if (orient.mode === "level") hideRotate();
    lockLandscape();
    if ((S === "play" || S === "pause") && !dailyMode) track("level_quit", { l: lvN });
    S = "menu";
    hud(false);
    dailyMode = false;
    dailyDate = null;
    dailySeed = null;
    dailyObjective = null;
    lvN = 1;
    gen(1);
    G = {
      t: 0,
      mt: 0,
      score: 0,
      lives: 3,
      rings: 0,
      cp: { x: 100, y: 480 },
      inv: 0,
      sh: 0,
      pj: 0,
      intro: 0,
      msg: 0,
    };
    B = newBall(100, 480);
    P = [];
    show("stm");
    updateBalances();
    updateDashboard();
    renderGiftSlots();
    var challenge = getDailyChallenge(),
      dailyBest = Number(save.daily[challenge.date]) || 0,
      dailyCompleted = dailyBest > 0;
    $("daily").classList.toggle("completed", dailyCompleted);
    $("daily-completed-stamp").classList.toggle("hid", !dailyCompleted);
    $("daily-card-status").textContent = dailyCompleted
      ? "COMPLETED TODAY"
      : "NEW CHALLENGE";
    $("daily-card-title").textContent = dailyCompleted
      ? "Daily · Best " + dailyBest
      : "Daily Challenge";
    $("daily-card-copy").textContent = dailyCompleted
      ? "Tap to replay and beat your best"
      : "Complete it to earn a Gift Box";
    $("daily").setAttribute(
      "aria-label",
      dailyCompleted
        ? "Daily challenge completed. Best score " + dailyBest + ". Tap to replay."
        : "Daily challenge. Complete it to earn a Gift Box.",
    );
    if (!save.playerName) {
      $("welcome-name").value = "";
      $("welcome-error").textContent = "";
      show("welcomem");
      $("welcome-name").focus();
    } else maybeOpenLoginTrail();
  }
  function pause() {
    if (S === "play") {
      S = "pause";
      show("psm");
    } else if (S === "pause") {
      if (isCoarse() && isPortraitNow()) {
        showRotate("level");
        return;
      }
      S = "play";
      show(null);
    }
  }
  var selectedLevel = null,
    levelParTimes = {};
  function parTimeForLevel(level) {
    if (levelParTimes[level]) return levelParTimes[level];
    var previousLevel = lvN;
    gen(level);
    var parTime = Lw / TL / 3.2;
    gen(previousLevel);
    levelParTimes[level] = parTime;
    return parTime;
  }
  function selectLevel(level, button) {
    selectedLevel = level;
    document.querySelectorAll(".lv").forEach(function (item) {
      item.classList.toggle("selected", item === button);
    });
    $("level-prompt").classList.add("hid");
    $("level-details").classList.remove("hid");
    $("level-objective-title").textContent =
      "3-star objectives · World " + level + ": " + TH[level - 1].n;
    $("level-par-time").textContent =
      Number(parTimeForLevel(level).toFixed(4)) + " seconds";
    $("start-level").textContent = "Start " + TH[level - 1].n;
    $("level-details").scrollIntoView({ behavior:"smooth", block:"nearest" });
  }
  function buildLevels() {
    var h = "";
    selectedLevel = null;
    $("level-prompt").classList.remove("hid");
    $("level-details").classList.add("hid");
    for (var i = 1; i <= MAX_LEVEL; i++) {
      var s = save.s[i] || 0,
        st = "";
      for (var j = 0; j < 3; j++) st += j < s ? "★" : "☆";
      h +=
        '<button class="lv" data-n="' +
        i +
        '"' +
        (i > save.u ? " disabled" : "") +
        "><b>" +
        i +
        "</b><small>" +
        TH[i - 1].n +
        "</small><em>" +
        st +
        "</em></button>";
    }
    $("lvs").innerHTML = h;
  }
  $("lvs").addEventListener("click", function (e) {
    var b = e.target.closest(".lv");
    if (b && !b.disabled) selectLevel(+b.dataset.n, b);
  });
  $("start-level").onclick = function () {
    if (selectedLevel && selectedLevel <= save.u)
      start(selectedLevel, true);
  };
  $("play").onclick = function () {
    start(Math.min(save.u, MAX_LEVEL), true);
  };
  $("daily").onclick = function () {
    var challenge = getDailyChallenge();
    start(challenge.level, true, challenge);
  };
  $("levels").onclick = function () {
    buildLevels();
    show("lvm");
  };
  $("shop").onclick = function () {
    shopCategory = "ball";
    $("shop-message").textContent = "";
    renderShop();
    show("shopm");
  };
  $("login-trail-open").onclick = function () {
    $("login-trail-result").textContent = "";
    renderLoginTrail();
    show("loginm");
  };
  $("login-trail-claim").onclick = function () {
    var claim = awardLogin();
    if (!claim) return;
    sfx("claim");
    vibrate([30, 40, 60]);
    renderLoginTrail();
    renderGiftSlots();
    updateAlerts();
    $("login-trail-result").textContent = "Day " + claim.day + " reward claimed: " + claim.reward.label + " ✓";
  };
  $("login-trail-back").onclick = function () {
    show("stm");
    updateAlerts();
  };
  $("player-card-open").onclick = openTrophyRoom;
  $("tr-back").onclick = function () {
    show("stm");
    updateAlerts();
  };
  $("tr-tabs").addEventListener("click", function (e) {
    var tab = e.target.closest(".tr-tab");
    if (!tab) return;
    trTab = tab.dataset.tab;
    $("tr-message").textContent = "";
    renderTrophyRoom(trTab === "journey");
    $("tr-body").scrollTop = trTab === "journey" ? $("tr-body").scrollTop : 0;
  });
  $("tr-body").addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-journey], button[data-trophy], button[data-claimall]");
    if (!btn || btn.disabled) return;
    var note = btn.dataset.claimall
      ? btn.dataset.claimall === "journey" ? claimAllJourney() : claimAllTrophies()
      : btn.dataset.journey ? claimJourney(Number(btn.dataset.journey)) : claimTrophy(btn.dataset.trophy);
    if (!note) return;
    sfx("claim");
    vibrate([30, 40, 60]);
    var top = $("tr-body").scrollTop;
    renderTrophyRoom(false);
    $("tr-body").scrollTop = top;
    renderGiftSlots();
    $("tr-message").textContent = "Claimed — " + note;
  });
  $("shop-back").onclick = function () {
    show("stm");
  };
  $("shop-tabs").addEventListener("click", function (e) {
    var tab = e.target.closest(".shop-tab");
    if (!tab) return;
    document.querySelectorAll(".shop-tab").forEach(function (button) {
      button.classList.toggle("active", button === tab);
    });
    shopCategory = tab.dataset.category;
    $("shop-message").textContent = "";
    renderShop();
  });
  $("shop-grid").addEventListener("click", function (e) {
    var button = e.target.closest("button[data-item]");
    if (!button || button.disabled) return;
    buyOrEquip(button.dataset.category, button.dataset.item);
  });
  $("dashboard-gift-slots").addEventListener("click", function (e) {
    var slot = e.target.closest("[data-box]");
    if (slot) openGiftBox(Number(slot.dataset.box));
  });
  function closeGiftReveal() {
    show("stm");
    var nextBox = $("dashboard-gift-slots").querySelector("[data-box]");
    (nextBox || $("shop")).focus();
  }
  $("gift-reveal-dismiss").onclick = closeGiftReveal;
  $("gift-reveal-close").onclick = closeGiftReveal;
  $("boxm").addEventListener("click", function (e) {
    if (e.target === $("boxm")) closeGiftReveal();
  });
  setInterval(function () {
    if (S === "menu") {
      renderGiftSlots();
      updateAlerts();
    }
    if (!$("loginm").classList.contains("hid")) updateLoginTrailCountdown();
  }, 1000);
  $("back").onclick = function () {
    show("stm");
  };
  $("welcome-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = normalizePlayerName($("welcome-name").value);
    if (!name) {
      $("welcome-error").textContent = "Enter a name to continue.";
      $("welcome-name").focus();
      return;
    }
    save.playerName = name;
    persist();
    updateDashboard();
    if (window.BRTrack) window.BRTrack.flush();
    show("stm");
    maybeOpenLoginTrail();
  });
  $("welcome-cancel").onclick = function () {
    save.playerName = "Player";
    persist();
    updateDashboard();
    show("stm");
    maybeOpenLoginTrail();
  };
  function openSettings(returnModal) {
    ac();
    settingsReturn = returnModal;
    $("settings-player-name").value = save.playerName || "Player";
    $("player-name-message").textContent = "";
    $("music-volume").value = save.audio.music;
    $("effects-volume").value = save.audio.effects;
    $("music-volume-value").value = save.audio.music + "%";
    $("effects-volume-value").value = save.audio.effects + "%";
    $("analytics-toggle").checked = !window.BRTrack || window.BRTrack.enabled();
    show("stgm");
  }
  $("menu-settings").onclick = function () {
    openSettings("stm");
  };
  $("pause-settings").onclick = function () {
    openSettings("psm");
  };
  $("sg").onclick = function () {
    if (S === "play") S = "pause";
    openSettings(S === "pause" ? "psm" : "stm");
  };
  $("settings-back").onclick = function () {
    persist();
    show(settingsReturn);
  };
  $("change-player-name").onclick = function () {
    var name = normalizePlayerName($("settings-player-name").value);
    if (!name) {
      $("player-name-message").textContent = "Enter a name first.";
      return;
    }
    if (name === save.playerName) {
      $("player-name-message").textContent = "That is already your name.";
      return;
    }
    save.playerName = name;
    persist();
    updateDashboard();
    $("settings-player-name").value = name;
    $("player-name-message").textContent = "Name changed for free.";
  };
  $("music-volume").addEventListener("input", function (e) {
    save.audio.music = Number(e.target.value);
    $("music-volume-value").value = save.audio.music + "%";
    persist();
  });
  $("effects-volume").addEventListener("input", function (e) {
    save.audio.effects = Number(e.target.value);
    $("effects-volume-value").value = save.audio.effects + "%";
    persist();
  });
  /*
  Ball skin menu is temporarily disabled.
  $("open-skins").onclick = function () {
    buildSkins();
    show("skinm");
  };
  $("skin-back").onclick = function () {
    show("stm");
  };
  $("skins").addEventListener("click", function (e) {
    var button = e.target.closest(".skin");
    if (!button || button.disabled) return;
    save.skin = button.dataset.skin;
    persist();
    buildSkins();
  });
  */
  $("rs").onclick = pause;
  $("pb").onclick = pause;
  $("mn").onclick = menu;
  $("mn2").onclick = menu;
  $("mb").onclick = function () {
    muted = !muted;
    $("mb").textContent = muted ? "✕" : "♪";
  };
  function updatePowerHud() {
    var torch = save.eco.power.torch || 0,
      shield = save.eco.power.shield || 0;
    $("torch-count").textContent = torch;
    $("shield-count").textContent = shield;
    $("torch-button").classList.toggle("hid", S !== "play" || torch <= 0);
    $("shield-button").classList.toggle("hid", S !== "play" || shield <= 0);
    $("torch-button").classList.toggle("active", !!G && G.torchActive > 0);
    $("shield-button").classList.toggle("active", !!G && G.shieldActive > 0);
  }
  $("torch-button").onclick = function () {
    if (S !== "play" || !G || G.torchActive > 0 || save.eco.power.torch <= 0) return;
    save.eco.power.torch--;
    G.torchActive = 10;
    sfx("power");
    persist();
    updatePowerHud();
  };
  $("shield-button").onclick = function () {
    if (S !== "play" || !G || G.shieldActive > 0 || save.eco.power.shield <= 0) return;
    save.eco.power.shield--;
    G.shieldActive = 3;
    sfx("power");
    persist();
    updatePowerHud();
  };
  $("nx").onclick = function () {
    if (lvN < MAX_LEVEL) start(lvN + 1, false);
  };
  $("rp").onclick = function () {
    start(
      lvN,
      true,
      dailyMode
        ? {
            date: dailyDate,
            seed: dailySeed,
            level: lvN,
            objectiveId: dailyObjective.id,
          }
        : null,
    );
  };
  $("daily-continue").onclick = menu;
  $("rt").onclick = function () {
    start(
      lvN,
      true,
      dailyMode
        ? {
            date: dailyDate,
            seed: dailySeed,
            level: lvN,
            objectiveId: dailyObjective.id,
          }
        : null,
    );
  };

  function burst(px, py, n, c) {
    for (var i = 0; i < n && P.length < 300; i++) {
      var a = Math.random() * PI2,
        s = 60 + Math.random() * 220;
      P.push({
        x: px,
        y: py,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 60,
        l: 0.4 + Math.random() * 0.4,
        c: c,
        s: 2 + Math.random() * 3,
      });
    }
  }
  function dailyObjectiveComplete() {
    if (!dailyMode || !dailyObjective) return false;
    switch (dailyObjective.id) {
      case "ring-rush":
        return dailyObjective.complete;
      case "stomp-no-death":
        return G.kills >= dailyObjective.target && G.deaths === 0;
      case "flawless":
        return G.deaths === 0 && B.x >= goal.x - 50;
      case "two-lives":
        return G.lives === 2;
      case "checkpoint-tour":
        return G.checkpoints >= dailyObjective.target;
      case "powerup-hunt":
        return G.powerups >= dailyObjective.target;
      case "spring-run":
        return G.springHits >= dailyObjective.target;
      default:
        return false;
    }
  }
  function dailyObjectiveStatus() {
    if (!dailyMode || !dailyObjective) return "";
    var status;
    switch (dailyObjective.id) {
      case "ring-rush":
        status =
          G.rings +
          "/" +
          dailyObjective.target +
          " rings · " +
          (dailyObjective.complete
            ? "time target met"
            : Math.max(0, Math.ceil(dailyObjective.limit - G.t)) + "s left");
        break;
      case "stomp-no-death":
        status = G.kills + "/" + dailyObjective.target + " enemies · no deaths";
        break;
      case "flawless":
        status = "Reach the portal without losing a life";
        break;
      case "two-lives":
        status = "Lives: " + G.lives + " · finish with exactly 2";
        break;
      case "checkpoint-tour":
        status =
          G.checkpoints +
          "/" +
          dailyObjective.target +
          " checkpoints activated";
        break;
      case "powerup-hunt":
        status =
          G.powerups + "/" + dailyObjective.target + " power-ups collected";
        break;
      case "spring-run":
        status =
          G.springHits + "/" + dailyObjective.target + " different jump pads activated";
        break;
    }
    return dailyObjective.title + ": " + status;
  }
  function failDaily(reason) {
    if (!dailyMode || !dailyObjective || dailyObjective.failed) return;
    dailyObjective.failed = true;
    S = "over";
    hud(false);
    $("os").textContent =
      "Daily challenge failed: " +
      reason +
      ". Retry today’s challenge to try again.";
    $("rt").textContent = "Retry challenge";
    show("ovm");
  }
  function lose() {
    if (G.inv > 0 || S !== "play") return;
    if (G.shieldActive > 0) {
      G.shieldActive = 0;
      G.inv = 1.2;
      vibrate(18);
      beep(300, 0.2, "triangle", 0.08, 150);
      burst(B.x, B.y, 14, "#78aaff");
      return;
    }
    if (G.sh > 0) {
      G.sh = 0;
      G.inv = 1;
      vibrate(18);
      beep(300, 0.2, "triangle", 0.08, 150);
      burst(B.x, B.y, 14, "#9fd0ff");
      return;
    }
    vibrate(55);
    G.lives--;
    G.deaths++;
    save.stats.deaths++;
    persist();
    if (!dailyMode) track("level_death", { l: lvN, x: B.x });
    burst(B.x, B.y, 24, "#ff4d4d");
    beep(260, 0.4, "sawtooth", 0.08, 50);
    if (
      dailyMode &&
      dailyObjective &&
      (dailyObjective.id === "stomp-no-death" ||
        dailyObjective.id === "flawless" ||
        (dailyObjective.id === "two-lives" && G.lives < 2))
    ) {
      failDaily(
        dailyObjective.id === "two-lives"
          ? "you lost the required two-life finish"
          : "you lost a life",
      );
      return;
    }
    if (G.lives <= 0) {
      S = "over";
      hud(false);
      $("os").textContent = dailyMode
        ? "Daily challenge failed: you ran out of lives. Retry today’s challenge."
        : "Score " +
          G.score +
          ". Level " +
          lvN +
          " is waiting for another try.";
      $("rt").textContent = dailyMode ? "Retry challenge" : "Try again";
      show("ovm");
      return;
    }
    B = newBall(G.cp.x, G.cp.y - 40);
    G.inv = 1.6;
  }
  function win() {
    S = "win";
    hud(false);
    save.stats.wins++;
    if (G.deaths === 0) save.stats.flawless++;
    var levelEarned = 0,
      firstEarned = 0,
      giftBoxAwarded = false;
    var par = Lw / TL / 3.2,
      st = 1 + (G.deaths === 0 ? 1 : 0) + (G.t < par ? 1 : 0),
      bonus = Math.max(0, Math.floor((par * 1.5 - G.t) * 10)) + st * 100;
    G.score += bonus;
    G.lives = Math.min(5, G.lives + 1);
    if (dailyMode) track("daily_complete", {});
    else track("level_win", { l: lvN, st: st, t: G.t, d: G.deaths, r: G.rings });
    if (dailyMode) {
      save.daily[dailyDate] = Math.max(
        Number(save.daily[dailyDate]) || 0,
        G.score,
      );
      giftBoxAwarded = earnGiftBox("challenge:" + dailyDate);
    } else {
      save.u = Math.min(MAX_LEVEL, Math.max(save.u, lvN + 1));
      var existingStars = save.s[lvN] || 0;
      save.s[lvN] = Math.max(existingStars, st);
      if (st === 3)
        giftBoxAwarded = earnGiftBox("level-three-stars:" + lvN);
      var levelState = save.eco.levels[lvN] || {
        firstPaid:false,
        paidTier:0,
      };
      var priorRecord = levelState.paidTier > 0 || existingStars > 0;
      var tierReward = st === 1 ? 50 : st === 2 ? 150 : 250;
      var oldExistingTier = existingStars === 1 ? 50 : existingStars === 2 ? 150 : existingStars === 3 ? 250 : 0;
      var alreadyPaidTier = levelState.paidTier || oldExistingTier;
      var completedKey = "level:" + lvN + ":run:" + G.runId;
      if (!save.eco.ledger.some(function (entry) { return entry.key === "bc:" + completedKey; })) {
        var tierDelta = tierReward > alreadyPaidTier ? tierReward - alreadyPaidTier : 0;
        if (tierDelta > 0 && grantOrSpend(completedKey + ":tier", tierDelta, "level_reward", { levelId:lvN, stars:st }))
          levelEarned = tierDelta;
        if (!levelState.firstPaid && !priorRecord) {
          if (grantOrSpend(completedKey + ":first", 50, "first_completion", { levelId:lvN })) {
            firstEarned = 50;
            levelState.firstPaid = true;
          }
        }
        levelState.paidTier = Math.max(alreadyPaidTier, tierReward);
        save.eco.levels[lvN] = levelState;
      }
    }
    persist();
    var s = "";
    for (var j = 0; j < 3; j++) s += j < st ? "★" : "☆";
    $("st").textContent = s;
    $("st").classList.toggle("hid", dailyMode);
    $("ws").classList.toggle("hid", dailyMode);
    $("daily-gift-result").classList.toggle("hid", !dailyMode && !giftBoxAwarded);
    $("rp").classList.toggle("hid", dailyMode);
    $("daily-continue").classList.toggle("hid", !dailyMode);
    $("wt").textContent = dailyMode
      ? "Congratulations!"
      : th().n + " cleared!";
    $("daily-gift-title").textContent = giftBoxAwarded
      ? "Gift Box earned!"
      : "Today's Gift Box already claimed";
    $("daily-gift-copy").textContent = giftBoxAwarded
      ? save.eco.pendingBox
        ? "Your box is pending storage. Its 1 hour 30 minute unlock timer starts when a slot opens."
        : "Your box is in storage. Its 1 hour 30 minute unlock timer has started."
      : "Check your dashboard storage for today's reward.";
    $("ws").textContent = dailyMode
      ? dailyDate +
        " · Level " +
        lvN +
        " · Score " +
        G.score +
        " · Best today " +
        save.daily[dailyDate] +
        (giftBoxAwarded
          ? "\nGift Box earned! Check your dashboard storage."
          : "\nToday's Gift Box was already claimed.")
      : "Time " +
        Math.floor(G.t) +
        "s · Bonus +" +
        bonus +
        " · Score " +
        G.score +
        " · Extra life earned\nLevel completion: +" +
        levelEarned +
        " BC" +
        (firstEarned ? "\nFirst completion bonus: +" + firstEarned + " BC" : "") +
        (G.ringEarned ? "\nRings collected: +" + G.ringEarned + " BC" : "") +
        "\nTotal reward: +" +
        (levelEarned + firstEarned + G.ringEarned) +
        " BC";
    $("nx").classList.toggle("hid", dailyMode || lvN >= MAX_LEVEL);
    show("wnm");
    [523, 659, 784, 1046].forEach(function (f, i) {
      setTimeout(function () {
        beep(f, 0.2, "triangle", 0.07);
      }, i * 110);
    });
  }

  function col(r) {
    if (r.x > B.x + 140 || r.x + r.w < B.x - 140) return;
    var cx = Math.max(r.x, Math.min(B.x, r.x + r.w)),
      cy = Math.max(r.y, Math.min(B.y, r.y + r.h)),
      dx = B.x - cx,
      dy = B.y - cy,
      d = Math.hypot(dx, dy);
    if (d >= B.r) return;
    var nx, ny;
    if (d > 0.001) {
      nx = dx / d;
      ny = dy / d;
      B.x += nx * (B.r - d);
      B.y += ny * (B.r - d);
    } else {
      nx = 0;
      ny = -1;
      B.y = r.y - B.r;
    }
    var vn = B.vx * nx + B.vy * ny;
    if (vn < 0) {
      var e = -vn < 150 ? 0 : ny < -0.7 ? 0.4 : 0.25;
      B.vx -= (1 + e) * vn * nx;
      B.vy -= (1 + e) * vn * ny;
      if (-vn > 260) {
        B.sq = Math.min(0.35, -vn / 2400);
        if (save.eco.equipped.bounce && bounceFx(B.x, B.y + B.r, Math.min(1, -vn / 900))) G.bounceEffectTimer = 0.32;
        else burst(B.x, B.y + B.r, 5, "#ffffff");
        vibrate(12);
        beep(140 + -vn / 10, 0.07, "sine", 0.05);
      }
    }
    if (ny < -0.7) {
      B.gr = true;
      B.coy = 0.1;
      B.dj = 0;
      if (r.mv) {
        B.x += r.dx;
        B.y += r.dy;
      }
    }
  }
  function phys(dt) {
    var t = th(),
      ax = keys.ax || (keys.r ? 1 : 0) - (keys.l ? 1 : 0),
      acc = t.ice ? 520 : 2300,
      cap = keys.ax ? 275 * Math.max(0.5, Math.abs(keys.ax)) : 275;
    G.mt += dt;
    mv.forEach(function (p) {
      var o = p.x;
      p.x = p.ox + Math.sin(G.mt * p.sp + p.ph) * p.amp;
      p.dx = p.x - o;
    });
    if (ax) B.vx += ax * acc * dt;
    else if (B.gr) {
      var f = (t.ice ? 110 : 1500) * dt;
      B.vx = Math.abs(B.vx) <= f ? 0 : B.vx - Math.sign(B.vx) * f;
    } else B.vx *= 1 - dt * 0.4;
    B.vx = Math.max(-cap, Math.min(cap, B.vx));
    if (t.wind) B.vx += Math.sin(G.mt * 0.6) * 150 * dt;
    B.vy = Math.min(1300, B.vy + t.g * dt);
    B.coy -= dt;
    B.jb -= dt;
    if (B.jb > 0) {
      if (B.coy > 0) {
        B.vy = -640;
        B.coy = 0;
        B.jb = 0;
        B.dj = 0;
        beep(380, 0.12, "square", 0.05, 760);
      } else if (G.pj > 0 && !B.dj) {
        B.vy = -600;
        B.dj = 1;
        B.jb = 0;
        burst(B.x, B.y + B.r, 8, "#ffffff");
        beep(520, 0.12, "square", 0.05, 900);
      }
    }
    B.x += B.vx * dt;
    B.y += B.vy * dt;
    B.gr = false;
    B.rot += (B.vx * dt) / B.r;
    B.sq *= 1 - dt * 9;
    if (B.x < B.r) {
      B.x = B.r;
      B.vx = Math.max(0, B.vx);
    }
    sol.forEach(col);
    mv.forEach(col);
  }
  function near(o, rad) {
    return Math.hypot(B.x - o.x, B.y - o.y) < rad;
  }
  function hitRect(h) {
    var cx = Math.max(h.x, Math.min(B.x, h.x + h.w)),
      cy = Math.max(h.y, Math.min(B.y, h.y + h.h));
    return Math.hypot(B.x - cx, B.y - cy) < B.r * 0.82;
  }
  function logic(dt) {
    G.t += dt;
    var torchWasActive = G.torchActive > 0,
      shieldWasActive = G.shieldActive > 0;
    if (G.torchActive > 0) G.torchActive -= dt;
    if (G.shieldActive > 0) G.shieldActive -= dt;
    if (G.trailTimer > 0) G.trailTimer -= dt;
    if (G.bounceEffectTimer > 0) G.bounceEffectTimer -= dt;
    var trailId = save.eco.equipped.trail;
    if (trailId && TRAIL_RATE[trailId] && G.trailTimer <= 0 && Math.abs(B.vx) + Math.abs(B.vy) > 100 && P.length < 320) {
      G.trailTimer = TRAIL_RATE[trailId];
      spawnTrail(trailId);
    }
    if (G.fxr) {
      G.fxr.forEach(function (r) {
        r.l -= dt;
      });
      G.fxr = G.fxr.filter(function (r) {
        return r.l > 0;
      });
    }
    if ((torchWasActive && G.torchActive <= 0) || (shieldWasActive && G.shieldActive <= 0))
      updatePowerHud();
    if (G.inv > 0) G.inv -= dt;
    if (G.sh > 0) G.sh -= dt;
    if (G.pj > 0) G.pj -= dt;
    if (G.intro > 0) G.intro -= dt;
    if (G.msg > 0) G.msg -= dt;
    rg.forEach(function (q, ringIndex) {
      if (!q.c && near(q, B.r + 13)) {
        q.c = 1;
        G.rings++;
        save.stats.rings++;
        G.score += 50;
        var ringKey = "level-" + lvN + "-ring-" + ringIndex;
        if (!save.eco.rings[ringKey]) {
          if (grantOrSpend(ringKey, 5, "ring", { levelId:lvN, ringIndex:ringIndex }))
            G.ringEarned += 5;
        }
        save.eco.rings[ringKey] = true;
        persist();
        burst(q.x, q.y, 8, "#ffd23f");
        beep(1200, 0.1, "sine", 0.07, 1800);
      }
    });
    if (dailyMode && dailyObjective.id === "ring-rush") {
      if (G.rings >= dailyObjective.target && G.t <= dailyObjective.limit)
        dailyObjective.complete = true;
      if (G.t > dailyObjective.limit && !dailyObjective.complete) {
        failDaily("time ran out before enough rings were collected");
        return;
      }
    }
    hz.forEach(function (h) {
      if (hitRect(h)) lose();
    });
    en.forEach(function (e) {
      if (e.dead) return;
      e.x += e.d * e.sp * dt;
      if (e.x < e.a || e.x > e.b) e.d *= -1;
      if (near(e, e.r + B.r * 0.9)) {
        if (B.vy > 60 && B.y < e.y - 4) {
          e.dead = 1;
          G.kills++;
          save.stats.kills++;
          B.vy = -520;
          G.score += 100;
          burst(e.x, e.y, 12, th().en);
          beep(500, 0.12, "square", 0.07, 200);
          vibrate(12);
        } else lose();
      }
    });
    sp.forEach(function (s) {
      if (s.t > 0) s.t -= dt;
      if (B.vy >= 0 && hitRect(s) && B.y < s.y) {
        B.vy = -1050;
        B.coy = 0;
        s.t = 0.25;
        B.sq = 0.3;
        if (bounceFx(B.x, B.y + B.r, 1.2)) G.bounceEffectTimer = 0.35;
        if (
          dailyMode &&
          dailyObjective &&
          dailyObjective.id === "spring-run" &&
          !s.dailyObjectiveCounted
        ) {
          s.dailyObjectiveCounted = true;
          G.springHits++;
        }
        vibrate(20);
        beep(300, 0.3, "sine", 0.09, 1300);
      }
    });
    pw.forEach(function (p) {
      if (!p.c && near(p, B.r + 16)) {
        p.c = 1;
        G.powerups++;
        if (p.t === "s") G.sh = 12;
        else G.pj = 12;
        beep(700, 0.15, "triangle", 0.08, 1400);
      }
    });
    fl.forEach(function (f) {
      if (!f.on && B.x > f.x) {
        f.on = 1;
        G.cp = { x: f.x, y: f.y };
        G.checkpoints++;
        beep(660, 0.15, "triangle", 0.07);
      }
    });
    goal.open = dailyMode ? dailyObjectiveComplete() : G.rings >= N;
    if (goal.open && !goal.snd) {
      goal.snd = 1;
      sfx("portal");
      vibrate([20, 40, 20]);
    }
    if (near({ x: goal.x + 30, y: goal.y + 45 }, 60)) {
      if (goal.open) win();
      else G.msg = 1.5;
    }
    if (S === "play" && B.y > 760) lose();
    P.forEach(function (q) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.vy += (q.g === undefined ? 500 : q.g) * dt;
      q.l -= dt;
    });
    P = P.filter(function (q) {
      return q.l > 0;
    });
    var cameraOffset = matchMedia("(orientation: landscape)").matches
      ? 0.28
      : 0.38;
    var tg = Math.max(0, Math.min(Lw - VW, B.x - VW * cameraOffset));
    cam += (tg - cam) * Math.min(1, dt * 6);
  }

  function rr(px, py, w, h, r) {
    x.beginPath();
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
  }
  function drawInstructionCard(lines, y, width, height, fontSize) {
    var left = (VW - width) / 2,
      gradient = x.createLinearGradient(0, y, 0, y + height),
      lineHeight = fontSize + 4,
      textY =
        y + (height - (lines.length - 1) * lineHeight) / 2 + fontSize * 0.35;
    gradient.addColorStop(0, "rgba(255,255,255,.18)");
    gradient.addColorStop(1, "rgba(120,155,230,.08)");
    x.shadowColor = "rgba(5,12,30,.32)";
    x.shadowBlur = 18;
    x.shadowOffsetY = 5;
    x.fillStyle = gradient;
    rr(left, y, width, height, 17);
    x.fill();
    x.shadowBlur = 0;
    x.shadowOffsetY = 0;
    x.lineWidth = 1.2;
    x.strokeStyle = "rgba(255,255,255,.3)";
    x.stroke();
    x.fillStyle = "#fff";
    x.textAlign = "center";
    x.font = "500 " + fontSize + "px Fredoka,sans-serif";
    lines.forEach(function (line, index) {
      x.fillText(line, VW / 2, textY + index * lineHeight, width - 24);
    });
  }
  /* ================= Upgraded renderer ================= */
  var WS = [
    { far: [["hill", 0.14, 480, 0, 300, 90], ["tree", 0.34, 560, 1, 110, 42]], sun: "sun", gk: "soil", tk: "grass", uk: "soil" },
    { far: [["pyr", 0.14, 490, 0, 420, 110], ["dune", 0.34, 570, 1, 340, 46]], sun: "bigsun", gk: "sand", tk: "sand", uk: "sand" },
    { far: [["mount", 0.12, 500, 0, 340, 190, "cap"], ["mount", 0.3, 570, 1, 230, 110, "cap"]], sun: "sun", gk: "ice", tk: "snow", uk: "snow" },
    { far: [["stal", 0.1, 0, 0, 210, 170], ["crys", 0.34, 610, 1, 160, 64]], sun: "none", gk: "rock", tk: "crys", uk: "crys", stars: 1 },
    { far: [["volc", 0.12, 520, 0, 440, 210], ["jag", 0.3, 580, 1, 250, 80]], sun: "redsun", gk: "lavarock", tk: "lava", uk: "lava" },
    { far: [["isl", 0.1, 330, 0, 400, 40], ["isl", 0.28, 470, 1, 320, 32]], sun: "sun", gk: "cloud", tk: "cloud", uk: "cloud" },
    { far: [["pine", 0.1, 560, 0, 100, 130], ["trunk", 0.26, 600, 1, 190, 300]], sun: "sun", gk: "soil", tk: "moss", uk: "soil", rays: 1 },
    { far: [["brick", 0.08, 0, 0, 96, 62], ["arch", 0.22, 610, 1, 270, 330]], sun: "none", gk: "brick", tk: "stone", uk: "brick", torch: 1 },
    { far: [["jag", 0.12, 500, 0, 300, 180], ["jag", 0.3, 570, 1, 220, 100]], sun: "redsun", gk: "rock", tk: "stone", uk: "rock" },
    { far: [["trunk", 0.12, 560, 0, 200, 340], ["trunk", 0.3, 610, 1, 150, 300]], sun: "none", gk: "soil", tk: "glowmoss", uk: "soil", stars: 1, fog: 1 },
    { far: [["city", 0.1, 545, 0, 110, 210, "plain"], ["ruin", 0.3, 595, 1, 230, 160]], sun: "sun", gk: "ruin", tk: "ruin", uk: "brick" },
    { far: [["ruin", 0.12, 545, 0, 250, 230], ["tower", 0.3, 595, 1, 260, 150, "bright"]], sun: "bigsun", gk: "ruin", tk: "ruin", uk: "brick" },
    { far: [["mount", 0.1, 520, 0, 330, 200, "cap"], ["mount", 0.28, 580, 1, 230, 120, "cap"]], sun: "moon", gk: "ice", tk: "snow", uk: "snow", stars: 1, aurora: 1 },
    { far: [["pine", 0.1, 545, 0, 110, 150], ["pine", 0.28, 600, 1, 80, 110], ["trunk", 0.46, 640, 1, 210, 260]], sun: "sun", gk: "soil", tk: "moss", uk: "soil", rays: 1, fog: 1 },
    { far: [["brick", 0.08, 0, 0, 96, 62], ["tower", 0.2, 640, 1, 300, 340, "dark"]], sun: "none", gk: "brick", tk: "stone", uk: "brick", torch: 1 },
    { far: [["volc", 0.12, 520, 0, 420, 230], ["jag", 0.3, 580, 1, 230, 90]], sun: "redsun", gk: "lavarock", tk: "lava", uk: "lava" },
    { far: [["trunk", 0.1, 545, 0, 220, 340], ["pine", 0.3, 610, 1, 90, 110]], sun: "moon", gk: "soil", tk: "glowmoss", uk: "soil", stars: 1 },
    { far: [["city", 0.1, 565, 0, 100, 270, "drowned"], ["city", 0.3, 625, 1, 130, 200, "drowned"]], sun: "none", gk: "ruin", tk: "ruin", uk: "brick", fog: 1 },
    { far: [["tower", 0.1, 545, 0, 280, 270, "bright"], ["ruin", 0.3, 595, 1, 230, 150]], sun: "bigsun", gk: "ruin", tk: "ruin", uk: "brick" },
    { far: [["ruin", 0.1, 545, 0, 260, 180], ["dune", 0.3, 595, 1, 330, 50]], sun: "bigsun", gk: "sand", tk: "sand", uk: "sand", fog: 1 },
    { far: [["brick", 0.08, 0, 0, 96, 62], ["arch", 0.2, 615, 1, 230, 300]], sun: "none", gk: "brick", tk: "stone", uk: "brick", torch: 1 },
    { far: [["jag", 0.1, 505, 0, 320, 230], ["jag", 0.28, 575, 1, 230, 130]], sun: "none", gk: "ice", tk: "snow", uk: "snow", light: 1, fog: 1 },
    { far: [["ruin", 0.1, 545, 0, 260, 200, "frost"], ["mount", 0.3, 585, 1, 230, 100, "cap"]], sun: "moon", gk: "ice", tk: "snow", uk: "snow", stars: 1 },
    { far: [["chim", 0.1, 545, 0, 260, 270], ["chim", 0.3, 595, 1, 200, 170]], sun: "redsun", gk: "lavarock", tk: "lava", uk: "lava" },
    { far: [["trunk", 0.1, 545, 0, 200, 320, "thorn"], ["jag", 0.3, 595, 1, 160, 70]], sun: "moon", gk: "soil", tk: "thorn", uk: "soil", stars: 1, fog: 1 },
    { far: [["city", 0.1, 545, 0, 100, 270, "neon"], ["city", 0.28, 595, 1, 130, 190, "neon"]], sun: "none", gk: "ruin", tk: "glow", uk: "brick", stars: 1 },
    { far: [["tower", 0.1, 545, 0, 260, 270, "sea"], ["crys", 0.3, 615, 1, 160, 60]], sun: "none", gk: "brick", tk: "moss", uk: "brick", rays: 1 },
    { far: [["spire", 0.12, 545, 0, 230, 270], ["spire", 0.3, 595, 1, 160, 160]], sun: "redsun", gk: "lavarock", tk: "lava", uk: "lava" },
    { far: [["tower", 0.1, 565, 0, 300, 310, "dark"], ["dune", 0.3, 595, 1, 330, 50]], sun: "bigsun", sunY: 330, gk: "ruin", tk: "ruin", uk: "brick", fog: 1 },
    { far: [["spire", 0.1, 535, 0, 250, 300, "crown"], ["mount", 0.3, 585, 1, 230, 120, "cap"]], sun: "eclipse", gk: "ice", tk: "snow", uk: "snow", stars: 1, aurora: 1 },
  ];
  function hsh(i) {
    var v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return v - Math.floor(v);
  }
  function hexRgb(h) {
    var n = parseInt(h.slice(1), 16);
    return [n >> 16, (n >> 8) & 255, n & 255];
  }
  function shade(h, a) {
    if (typeof h !== "string" || h.charAt(0) !== "#" || h.length !== 7) return h;
    var c = hexRgb(h),
      f = a < 0 ? 0 : 255,
      p = Math.abs(a);
    return "rgb(" + Math.round((f - c[0]) * p + c[0]) + "," + Math.round((f - c[1]) * p + c[1]) + "," + Math.round((f - c[2]) * p + c[2]) + ")";
  }
  function rgba(h, a) {
    if (typeof h !== "string" || h.charAt(0) !== "#" || h.length !== 7) return h;
    var c = hexRgb(h);
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }
  var GTEX = {};
  function groundTex(ti, kind) {
    var key = ti + kind;
    if (GTEX[key]) return GTEX[key];
    var t = TH[ti],
      c = document.createElement("canvas"),
      g,
      i,
      j,
      base = t.gd;
    c.width = c.height = 128;
    g = c.getContext("2d");
    g.fillStyle = shade(base, 0.05);
    g.fillRect(0, 0, 128, 128);
    if (kind === "brick" || kind === "ruin") {
      var bw = kind === "ruin" ? 64 : 32,
        bh = kind === "ruin" ? 32 : 16;
      for (j = 0; j < 128 / bh; j++)
        for (i = 0; i < 128 / bw; i++) {
          var ox = (j % 2) * bw * 0.5,
            vr = (hsh(i * 7 + j * 13 + ti) - 0.5) * 0.16;
          g.fillStyle = shade(base, 0.04 + vr);
          g.fillRect(i * bw + ox, j * bh, bw, bh);
          g.fillRect(i * bw + ox - 128, j * bh, bw, bh);
          g.fillStyle = "rgba(255,255,255,.08)";
          g.fillRect(i * bw + ox + 1, j * bh + 1, bw - 2, 2);
          g.strokeStyle = shade(base, -0.4);
          g.lineWidth = 2;
          g.strokeRect(i * bw + ox, j * bh, bw, bh);
          g.strokeRect(i * bw + ox - 128, j * bh, bw, bh);
        }
      if (kind === "ruin") {
        g.strokeStyle = shade(base, -0.45);
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(20, 6);
        g.lineTo(30, 20);
        g.lineTo(24, 30);
        g.moveTo(90, 70);
        g.lineTo(100, 84);
        g.lineTo(94, 94);
        g.stroke();
      }
    } else if (kind === "sand") {
      for (i = 0; i < 6; i++) {
        g.strokeStyle = i % 2 ? "rgba(255,255,255,.1)" : "rgba(0,0,0,.09)";
        g.lineWidth = 5;
        g.beginPath();
        for (j = 0; j <= 128; j += 8) g.lineTo(j, 12 + i * 20 + Math.sin(j * 0.1 * Math.PI + i) * 3);
        g.stroke();
      }
      for (i = 0; i < 60; i++) {
        g.fillStyle = "rgba(255,255,255,.18)";
        g.fillRect(hsh(i * 3 + ti) * 128, hsh(i * 5 + ti) * 128, 2, 2);
      }
    } else if (kind === "ice") {
      var ig = g.createLinearGradient(0, 0, 128, 128);
      ig.addColorStop(0, shade(base, 0.18));
      ig.addColorStop(1, shade(base, -0.08));
      g.fillStyle = ig;
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = "rgba(255,255,255,.35)";
      g.lineWidth = 1.5;
      g.beginPath();
      for (i = 0; i < 6; i++) {
        var sx = hsh(i * 11 + ti) * 128,
          sy = hsh(i * 17 + ti) * 128;
        g.moveTo(sx, sy);
        g.lineTo(sx + 26, sy + 18);
        g.lineTo(sx + 44, sy + 12);
      }
      g.stroke();
      g.fillStyle = "rgba(255,255,255,.14)";
      for (i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(i * 50 - 10, 0);
        g.lineTo(i * 50 + 6, 0);
        g.lineTo(i * 50 - 54, 128);
        g.lineTo(i * 50 - 70, 128);
        g.fill();
      }
    } else if (kind === "rock" || kind === "lavarock") {
      for (i = 0; i < 16; i++) {
        var cx = 6 + hsh(i * 5 + ti) * 116,
          cy = 6 + hsh(i * 9 + ti) * 116,
          s = 8 + hsh(i * 3 + ti) * 14;
        g.fillStyle = shade(base, (hsh(i + ti) - 0.5) * 0.22);
        g.beginPath();
        g.moveTo(cx - s, cy);
        g.lineTo(cx - s * 0.3, cy - s * 0.8);
        g.lineTo(cx + s * 0.7, cy - s * 0.5);
        g.lineTo(cx + s, cy + s * 0.2);
        g.lineTo(cx, cy + s * 0.8);
        g.closePath();
        g.fill();
        g.strokeStyle = "rgba(0,0,0,.28)";
        g.lineWidth = 1.5;
        g.stroke();
      }
      if (kind === "lavarock") {
        g.save();
        g.shadowColor = "#ff6a1a";
        g.shadowBlur = 6;
        g.strokeStyle = "rgba(255,140,40,.85)";
        g.lineWidth = 2;
        g.beginPath();
        for (i = 0; i < 4; i++) {
          var lx = 10 + i * 30;
          g.moveTo(lx, 0);
          g.lineTo(lx + 8, 22);
          g.lineTo(lx - 4, 44);
          g.lineTo(lx + 10, 70);
          g.lineTo(lx, 96);
          g.lineTo(lx + 6, 128);
        }
        g.stroke();
        g.restore();
      }
    } else if (kind === "cloud") {
      g.fillStyle = shade(base, 0.12);
      g.fillRect(0, 0, 128, 128);
      for (i = 0; i < 18; i++) {
        g.fillStyle = i % 2 ? "rgba(255,255,255,.55)" : rgba("#9fc3ea", 0.3);
        g.beginPath();
        g.arc(hsh(i * 7 + ti) * 128, hsh(i * 11 + ti) * 128, 8 + hsh(i * 3) * 14, 0, PI2);
        g.fill();
      }
    } else {
      for (i = 0; i < 4; i++) {
        g.fillStyle = "rgba(0,0,0," + (0.06 + hsh(i + ti) * 0.06) + ")";
        g.fillRect(0, 18 + i * 32 + hsh(i * 3 + ti) * 10, 128, 9);
      }
      for (i = 0; i < 22; i++) {
        var px = 8 + hsh(i * 5 + ti * 17) * 112,
          py = 8 + hsh(i * 9 + ti * 7) * 112,
          r = 2 + hsh(i * 3 + ti) * 5;
        g.fillStyle = shade(base, -0.28);
        g.beginPath();
        g.ellipse(px, py, r * 1.3, r, 0, 0, PI2);
        g.fill();
        g.fillStyle = "rgba(255,255,255,.14)";
        g.beginPath();
        g.ellipse(px - 1, py - 1.5, r * 0.8, r * 0.4, 0, 0, PI2);
        g.fill();
      }
    }
    GTEX[key] = x.createPattern(c, "repeat");
    return GTEX[key];
  }
  function buildAmbient(t) {
    var a = t.a,
      n = a === "cloud" ? 8 : a === "bird" ? 4 : a === "rain" ? 90 : a === "firefly" ? 36 : 40,
      i;
    AM = [];
    for (i = 0; i < n; i++)
      AM.push({
        x: Math.random() * 1100,
        y: a === "bird" ? 70 + Math.random() * 190 : Math.random() * 720,
        z: a === "cloud" ? 0.15 + Math.random() * 0.3 : a === "rain" ? 1 : 0.5 + Math.random() * 0.6,
        v: a === "ember" ? -30 - Math.random() * 40 : a === "snow" ? 25 + Math.random() * 30 : a === "rain" ? 700 + Math.random() * 200 : a === "dust" ? 4 : a === "bird" ? 0 : 8,
        vx: a === "dust" ? 60 + Math.random() * 50 : a === "snow" ? -10 : a === "bird" ? 90 + Math.random() * 50 : a === "rain" ? -90 : 0,
        s: a === "cloud" ? 40 + Math.random() * 40 : a === "rain" ? 10 + Math.random() * 8 : a === "bird" ? 9 + Math.random() * 6 : 1.5 + Math.random() * 2.5,
        ph: Math.random() * 6.28,
      });
  }
  function sunDraw(w, ti) {
    var k = w.sun;
    if (k === "none") return;
    var sx = VW * 0.74 - cam * 0.02,
      sy = w.sunY || 140,
      r = k === "bigsun" ? 80 : k === "redsun" ? 70 : k === "eclipse" ? 54 : k === "moon" ? 42 : 46,
      col = k === "bigsun" ? "#ffd08a" : k === "redsun" ? "#ff7a3a" : k === "moon" ? "#e8eeff" : k === "eclipse" ? "#ffe9b8" : "#fff3b0",
      sg = x.createRadialGradient(sx, sy, 2, sx, sy, r * 3.4);
    sg.addColorStop(0, rgba(col, 0.85));
    sg.addColorStop(0.3, rgba(col, 0.32));
    sg.addColorStop(1, rgba(col, 0));
    x.fillStyle = sg;
    x.fillRect(sx - r * 3.4, sy - r * 3.4, r * 6.8, r * 6.8);
    if (k === "eclipse") {
      x.save();
      x.strokeStyle = "rgba(255,230,170,.9)";
      x.shadowColor = "#ffcf70";
      x.shadowBlur = 30;
      x.lineWidth = 5;
      x.beginPath();
      x.arc(sx, sy, r, 0, PI2);
      x.stroke();
      x.restore();
      x.fillStyle = "#05030c";
      x.beginPath();
      x.arc(sx, sy, r - 1, 0, PI2);
      x.fill();
      return;
    }
    x.fillStyle = col;
    x.beginPath();
    x.arc(sx, sy, r, 0, PI2);
    x.fill();
    if (k === "moon") {
      x.fillStyle = "rgba(120,130,170,.28)";
      [[-12, -8, 9], [10, 6, 7], [-4, 16, 5]].forEach(function (c) {
        x.beginPath();
        x.arc(sx + c[0], sy + c[1], c[2], 0, PI2);
        x.fill();
      });
    }
  }
  function skyExtras(t, w, ti) {
    var i;
    if (w.stars || w.sun === "moon" || w.sun === "eclipse") {
      for (i = 0; i < 70; i++) {
        var sx = (((hsh(i * 3 + ti) * (VW + 60) - cam * 0.03) % (VW + 60)) + VW + 60) % (VW + 60) - 30,
          sy = hsh(i * 7 + ti) * 330,
          tw = 0.4 + 0.6 * Math.abs(Math.sin(G.t * (0.8 + hsh(i) * 1.6) + i));
        x.fillStyle = "rgba(235,242,255," + tw * 0.9 + ")";
        x.beginPath();
        x.arc(sx, sy, i % 5 === 0 ? 1.8 : 1.1, 0, PI2);
        x.fill();
      }
    }
    if (w.aurora) {
      x.save();
      x.globalCompositeOperation = "lighter";
      var cols = ["rgba(90,255,190,", "rgba(90,170,255,", "rgba(190,110,255,"];
      for (i = 0; i < 3; i++) {
        for (var pass = 0; pass < 3; pass++) {
          x.strokeStyle = cols[i] + (0.05 + pass * 0.03) + ")";
          x.lineWidth = 70 - pass * 22;
          x.beginPath();
          for (var px = -20; px <= VW + 20; px += 24)
            x[px < 0 ? "moveTo" : "lineTo"](px, 120 + i * 34 + Math.sin(px * 0.008 + G.t * 0.5 + i * 1.7) * 34);
          x.stroke();
        }
      }
      x.restore();
    }
    if (w.rays) {
      x.save();
      x.globalCompositeOperation = "lighter";
      for (i = 0; i < 6; i++) {
        var bx = ((i * 230 - cam * 0.08 + Math.sin(G.t * 0.3 + i) * 30) % (VW + 300)) - 100;
        x.fillStyle = "rgba(255,248,200," + (0.05 + 0.025 * Math.sin(G.t * 0.7 + i)) + ")";
        x.beginPath();
        x.moveTo(bx, 0);
        x.lineTo(bx + 70, 0);
        x.lineTo(bx - 120, 720);
        x.lineTo(bx - 250, 720);
        x.fill();
      }
      x.restore();
    }
  }
  function farLayer(L, t, ti, w) {
    var k = L[0],
      f = L[1],
      base = L[2],
      col = typeof L[3] === "string" ? L[3] : t.h[L[3]],
      cell = L[4],
      h = L[5],
      opt = L[6],
      i,
      j,
      px,
      r1,
      r2,
      top;
    if (k === "brick") {
      x.fillStyle = "rgba(8,15,28,.38)";
      x.fillRect(0, 0, VW, 720);
      for (j = 0; j < 12; j++) {
        var yy = j * 62 - 20,
          off = j % 2 ? 48 : 0;
        for (i = -1; i < VW / 96 + 2; i++) {
          var bx = i * 96 + off - ((cam * f) % 96);
          x.fillStyle = j % 2 ? "rgba(106,137,145,.10)" : "rgba(5,14,28,.20)";
          rr(bx + 2, yy + 2, 91, 56, 5);
          x.fill();
          x.strokeStyle = "rgba(177,220,218,.09)";
          x.lineWidth = 2;
          x.stroke();
        }
      }
      return;
    }
    var i0 = Math.floor((cam * f) / cell) - 1,
      i1 = i0 + Math.ceil(VW / cell) + 3;
    for (i = i0; i <= i1; i++) {
      px = i * cell - cam * f;
      r1 = hsh(i * 7 + L[3] * 31 + ti * 5 + base);
      r2 = hsh(i * 13 + ti + 3);
      top = base - h * (0.55 + r1 * 0.6);
      x.fillStyle = col;
      x.beginPath();
      if (k === "hill" || k === "dune") {
        var pk = base - h * (0.45 + r1 * 0.5) * (k === "dune" ? 0.7 : 1);
        x.moveTo(px - cell * 0.3, 720);
        x.quadraticCurveTo(px + cell * 0.5, 2 * pk - 720, px + cell * 1.3, 720);
        x.fill();
      } else if (k === "tree") {
        var cy = base - h * (0.3 + r1 * 0.6),
          rd = 16 + r2 * 14;
        x.fillStyle = shade(col, -0.3);
        x.fillRect(px - 3, cy, 6, 720 - cy);
        x.fillStyle = col;
        x.arc(px, cy, rd, 0, PI2);
        x.arc(px - rd * 0.7, cy + rd * 0.4, rd * 0.7, 0, PI2);
        x.arc(px + rd * 0.7, cy + rd * 0.4, rd * 0.7, 0, PI2);
        x.fill();
      } else if (k === "pine") {
        var ph = h * (0.7 + r1 * 0.6);
        x.fillStyle = shade(col, -0.35);
        x.fillRect(px - 3, base - ph * 0.2, 6, ph * 0.2 + 200);
        x.fillStyle = col;
        for (j = 0; j < 3; j++) {
          var ty = base - ph + j * ph * 0.26,
            half = ph * (0.3 - j * 0.04);
          x.beginPath();
          x.moveTo(px, ty);
          x.lineTo(px - half, ty + ph * 0.42);
          x.lineTo(px + half, ty + ph * 0.42);
          x.closePath();
          x.fill();
        }
      } else if (k === "trunk") {
        var tw = 26 + r1 * 22,
          tx = px + r2 * cell * 0.5;
        x.fillStyle = shade(col, -0.25);
        x.fillRect(tx - tw / 2, 0, tw, 720);
        x.fillStyle = "rgba(255,255,255,.07)";
        x.fillRect(tx - tw / 2, 0, tw * 0.25, 720);
        if (opt === "thorn") {
          x.fillStyle = shade(col, -0.45);
          for (j = 0; j < 14; j++) {
            var sy2 = 40 + j * 46 + r1 * 20,
              sd = j % 2 ? 1 : -1;
            x.beginPath();
            x.moveTo(tx + sd * tw * 0.5, sy2);
            x.lineTo(tx + sd * (tw * 0.5 + 18), sy2 + 6);
            x.lineTo(tx + sd * tw * 0.5, sy2 + 14);
            x.fill();
          }
        } else {
          x.fillStyle = rgba(t.h[0], 0.55);
          for (j = 0; j < 5; j++) {
            x.beginPath();
            x.arc(tx + (j - 2) * 34, 30 + (j % 2) * 26, 46 + r2 * 20, 0, PI2);
            x.fill();
          }
        }
      } else if (k === "pyr") {
        x.moveTo(px, 720);
        x.lineTo(px + cell * 0.45, top);
        x.lineTo(px + cell * 0.95, 720);
        x.fill();
        x.fillStyle = "rgba(0,0,0,.14)";
        x.beginPath();
        x.moveTo(px + cell * 0.45, top);
        x.lineTo(px + cell * 0.95, 720);
        x.lineTo(px + cell * 0.45, 720);
        x.fill();
      } else if (k === "mount") {
        var ax = px + cell * 0.45;
        x.moveTo(px - cell * 0.2, 720);
        x.lineTo(ax, top);
        x.lineTo(px + cell * 1.1, 720);
        x.fill();
        if (opt === "cap" || t.ice) {
          var y1 = top + (720 - top) * 0.28,
            dx = cell * 0.65 * 0.28;
          x.fillStyle = "rgba(255,255,255,.92)";
          x.beginPath();
          x.moveTo(ax, top);
          x.lineTo(ax + dx, y1);
          x.lineTo(ax + dx * 0.45, y1 - 8);
          x.lineTo(ax, y1 + 6);
          x.lineTo(ax - dx * 0.45, y1 - 8);
          x.lineTo(ax - dx, y1);
          x.fill();
        }
      } else if (k === "jag") {
        x.moveTo(px, 720);
        x.lineTo(px, base - h * (0.3 + r1 * 0.7));
        x.lineTo(px + cell * 0.3, base - h * (0.6 + r2 * 0.6));
        x.lineTo(px + cell * 0.55, base - h * (0.2 + r1 * 0.5));
        x.lineTo(px + cell * 0.8, base - h * (0.5 + r2 * 0.5));
        x.lineTo(px + cell, base - h * (0.3 + r1 * 0.6));
        x.lineTo(px + cell, 720);
        x.fill();
      } else if (k === "stal") {
        x.moveTo(px, 0);
        x.lineTo(px + cell * 0.5, 0);
        x.lineTo(px + cell * 0.25, h * (0.35 + r1 * 0.7));
        x.fill();
      } else if (k === "crys") {
        for (j = 0; j < 3; j++) {
          var bx2 = px + j * cell * 0.28,
            bh = h * (0.5 + hsh(i * 3 + j) * 0.9),
            by = base + 50;
          x.beginPath();
          x.moveTo(bx2, by);
          x.lineTo(bx2 + cell * 0.05, by - bh);
          x.lineTo(bx2 + cell * 0.11, by);
          x.fillStyle = col;
          x.fill();
          x.save();
          x.globalCompositeOperation = "lighter";
          x.globalAlpha = 0.28;
          x.fillStyle = t.gt;
          x.fill();
          x.restore();
        }
      } else if (k === "volc") {
        x.moveTo(px, 720);
        x.lineTo(px + cell * 0.35, top);
        x.lineTo(px + cell * 0.65, top);
        x.lineTo(px + cell, 720);
        x.fill();
        var vg = x.createRadialGradient(px + cell * 0.5, top, 2, px + cell * 0.5, top, 90);
        vg.addColorStop(0, "rgba(255,140,50,.75)");
        vg.addColorStop(1, "rgba(255,90,20,0)");
        x.fillStyle = vg;
        x.fillRect(px + cell * 0.5 - 90, top - 90, 180, 180);
        x.fillStyle = "rgba(60,50,50,.28)";
        for (j = 0; j < 4; j++) {
          x.beginPath();
          x.arc(px + cell * 0.5 + Math.sin(G.t * 0.5 + j) * 14, top - 30 - j * 28 - ((G.t * 8) % 28), 12 + j * 6, 0, PI2);
          x.fill();
        }
      } else if (k === "isl") {
        var iy = base + Math.sin(G.t * 0.6 + i) * 8,
          iw = cell * 0.18 + r1 * 60,
          ex = px + cell * 0.5;
        x.ellipse(ex, iy, iw, 11, 0, 0, PI2);
        x.fill();
        x.fillStyle = shade(col, -0.2);
        x.beginPath();
        x.moveTo(ex - iw, iy);
        x.lineTo(ex, iy + iw * 0.85);
        x.lineTo(ex + iw, iy);
        x.fill();
      } else if (k === "city") {
        var bw2 = cell * 0.82,
          bh2 = h * (0.5 + r1 * 0.6),
          by2 = base - bh2,
          neon = opt === "neon",
          dr = opt === "drowned";
        x.fillStyle = dr ? shade(col, -0.15) : col;
        x.fillRect(px, by2, bw2, 720);
        x.fillStyle = "rgba(255,255,255,.06)";
        x.fillRect(px, by2, bw2 * 0.18, 720);
        if (r2 > 0.55) {
          x.fillStyle = shade(col, -0.2);
          x.fillRect(px + bw2 * 0.4, by2 - 26, 4, 26);
          if (neon) {
            x.fillStyle = "#ff3fa8";
            x.fillRect(px + bw2 * 0.4 - 1, by2 - 30, 6, 4);
          }
        }
        for (j = 0; j < bh2 - 22; j += 24)
          for (var wx = 0; wx < 3; wx++) {
            var lit = hsh(i * 17 + j + wx * 5) > (dr ? 0.8 : 0.45);
            if (!lit) continue;
            x.fillStyle = neon ? (hsh(i + j + wx) > 0.5 ? "rgba(255,70,190,.9)" : "rgba(60,230,255,.9)") : dr ? "rgba(140,200,230,.35)" : "rgba(255,226,150,.5)";
            x.fillRect(px + 10 + wx * ((bw2 - 20) / 3), by2 + 14 + j, 10, 11);
          }
        if (neon && i % 2 === 0) {
          x.save();
          x.shadowColor = "#ff3fa8";
          x.shadowBlur = 14;
          x.strokeStyle = "#ff6ac8";
          x.lineWidth = 3;
          x.strokeRect(px + bw2 * 0.16, by2 + 40, bw2 * 0.68, 26);
          x.restore();
        }
      } else if (k === "ruin") {
        var ch2 = h * (0.5 + r1 * 0.5);
        x.fillStyle = col;
        x.fillRect(px + cell * 0.2, base - ch2, cell * 0.13, ch2 + 200);
        x.fillRect(px + cell * 0.16, base - ch2 - 8, cell * 0.21, 12);
        if (i % 2 === 0) {
          x.fillRect(px + cell * 0.33, base - ch2 + 10, cell * 0.5, 16);
          x.fillRect(px + cell * 0.76, base - ch2 + 10, cell * 0.13, ch2 * 0.55 + 100);
        } else {
          x.beginPath();
          x.moveTo(px + cell * 0.2, base - ch2);
          x.lineTo(px + cell * 0.26, base - ch2 - 14);
          x.lineTo(px + cell * 0.33, base - ch2);
          x.fill();
        }
        if (opt === "frost") {
          x.fillStyle = "rgba(255,255,255,.85)";
          x.beginPath();
          x.ellipse(px + cell * 0.265, base - ch2 - 8, cell * 0.12, 7, 0, 0, PI2);
          x.fill();
        }
      } else if (k === "tower") {
        var tw2 = cell * 0.3,
          th2 = h * (0.6 + r1 * 0.5),
          tx2 = px + cell * 0.2,
          ty2 = base - th2,
          bright = opt === "bright",
          sea = opt === "sea";
        x.fillStyle = col;
        x.fillRect(tx2, ty2, tw2, th2 + 200);
        for (j = 0; j < 4; j++) x.fillRect(tx2 + j * (tw2 / 3.4), ty2 - 12, tw2 / 5, 14);
        x.fillStyle = shade(col, bright ? 0.1 : -0.15);
        x.beginPath();
        if (sea) {
          x.arc(tx2 + tw2 / 2, ty2 - 2, tw2 * 0.5, Math.PI, 0);
        } else {
          x.moveTo(tx2 - 6, ty2 - 12);
          x.lineTo(tx2 + tw2 / 2, ty2 - 54);
          x.lineTo(tx2 + tw2 + 6, ty2 - 12);
        }
        x.fill();
        x.fillStyle = bright ? "rgba(255,230,150,.7)" : opt === "dark" ? "rgba(255,170,70,.6)" : "rgba(160,255,230,.5)";
        x.fillRect(tx2 + tw2 * 0.4, ty2 + 22, tw2 * 0.2, 28);
        if (r2 > 0.5) {
          x.strokeStyle = shade(col, -0.3);
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(tx2 + tw2 / 2, ty2 - 54);
          x.lineTo(tx2 + tw2 / 2, ty2 - 74);
          x.stroke();
          x.fillStyle = bright ? "#ffcf4d" : "#c0392b";
          x.beginPath();
          x.moveTo(tx2 + tw2 / 2, ty2 - 74);
          x.lineTo(tx2 + tw2 / 2 + 18 + Math.sin(G.t * 3 + i) * 3, ty2 - 68);
          x.lineTo(tx2 + tw2 / 2, ty2 - 62);
          x.fill();
        }
      } else if (k === "arch") {
        x.strokeStyle = col;
        x.lineWidth = cell * 0.09;
        x.lineCap = "butt";
        x.beginPath();
        x.moveTo(px + cell * 0.1, 720);
        x.lineTo(px + cell * 0.1, base - h * 0.55);
        x.quadraticCurveTo(px + cell * 0.1, base - h, px + cell * 0.5, base - h);
        x.quadraticCurveTo(px + cell * 0.9, base - h, px + cell * 0.9, base - h * 0.55);
        x.lineTo(px + cell * 0.9, 720);
        x.stroke();
      } else if (k === "chim") {
        var cw = 26 + r1 * 20,
          chh = h * (0.5 + r2 * 0.6),
          cx2 = px + cell * 0.4;
        x.fillStyle = col;
        x.fillRect(cx2, base - chh, cw, chh + 200);
        x.fillStyle = shade(col, 0.1);
        x.fillRect(cx2 - 4, base - chh - 8, cw + 8, 10);
        x.fillStyle = "rgba(255,110,40,.55)";
        x.fillRect(cx2 + cw * 0.3, base - chh * 0.3, cw * 0.4, 16);
        x.fillStyle = "rgba(60,50,50,.32)";
        for (j = 0; j < 4; j++) {
          x.beginPath();
          x.arc(cx2 + cw / 2 + Math.sin(G.t * 0.6 + j + i) * 14, base - chh - 30 - j * 30 - ((G.t * 10) % 30), 14 + j * 7, 0, PI2);
          x.fill();
        }
      } else if (k === "spire") {
        var sw = cell * 0.22,
          sh = h * (0.6 + r1 * 0.6),
          sx3 = px + cell * 0.3,
          crown = opt === "crown";
        x.moveTo(sx3 - sw, 720);
        if (crown) {
          x.lineTo(sx3 - sw * 0.7, base - sh * 0.7);
          x.lineTo(sx3 - sw * 0.5, base - sh);
          x.lineTo(sx3 - sw * 0.2, base - sh * 0.8);
          x.lineTo(sx3, base - sh * 1.12);
          x.lineTo(sx3 + sw * 0.2, base - sh * 0.8);
          x.lineTo(sx3 + sw * 0.5, base - sh);
          x.lineTo(sx3 + sw * 0.7, base - sh * 0.7);
        } else {
          x.lineTo(sx3, base - sh);
        }
        x.lineTo(sx3 + sw, 720);
        x.fill();
        x.strokeStyle = "rgba(255,255,255,.22)";
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(sx3 - sw * 0.4, base - sh * 0.3);
        x.lineTo(sx3 - sw * 0.1, base - sh * 0.85);
        x.stroke();
        x.save();
        x.globalCompositeOperation = "lighter";
        var sg2 = x.createLinearGradient(0, base - 40, 0, 720);
        sg2.addColorStop(0, "rgba(255,70,40,0)");
        sg2.addColorStop(1, crown ? "rgba(255,200,90,.35)" : "rgba(255,70,40,.4)");
        x.fillStyle = sg2;
        x.fillRect(sx3 - sw, base - 40, sw * 2, 800);
        x.restore();
      }
    }
    if (k !== "stal" && k !== "isl" && k !== "arch" && k !== "trunk" && k !== "brick") {
      x.fillStyle = col;
      x.fillRect(0, base + 45, VW, 720);
    }
  }
  function topDecor(tk, t, s, a, b) {
    var y = s.y,
      px,
      h;
    if (tk === "grass" || tk === "moss" || tk === "thorn" || tk === "glowmoss") {
      var gcol = tk === "thorn" ? shade(t.gt, -0.3) : tk === "glowmoss" ? shade(t.gt, -0.1) : t.gt;
      for (px = Math.floor(a / 9) * 9; px < b; px += 9) {
        h = (tk === "thorn" ? 8 : 6) + hsh(px * 0.37) * (tk === "thorn" ? 14 : 10);
        x.fillStyle = Math.abs((px / 9) | 0) % 2 ? shade(gcol, 0.18) : shade(gcol, -0.12);
        x.beginPath();
        x.moveTo(px, y - 2);
        x.lineTo(px + (tk === "thorn" ? 2 : 4), y - 2 - h);
        x.lineTo(px + 8, y - 2);
        x.fill();
      }
      for (px = Math.floor(a / 140) * 140; px < b; px += 140) {
        var fx = px + hsh(px) * 100;
        if (fx < s.x + 10 || fx > s.x + s.w - 10) continue;
        if (tk === "grass") {
          x.strokeStyle = "#3c9a45";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(fx, y - 2);
          x.lineTo(fx, y - 14);
          x.stroke();
          x.fillStyle = ["#ffffff", "#ffd23f", "#ff7aa8"][Math.abs((px / 140) | 0) % 3];
          x.beginPath();
          x.arc(fx, y - 15, 4.5, 0, PI2);
          x.fill();
        } else if (tk === "moss") {
          x.fillStyle = "#f2e9d0";
          x.fillRect(fx - 2, y - 10, 4, 9);
          x.fillStyle = "#d9533f";
          x.beginPath();
          x.arc(fx, y - 10, 7, Math.PI, 0);
          x.fill();
          x.fillStyle = "#fff";
          x.fillRect(fx - 3, y - 13, 2, 2);
          x.fillRect(fx + 2, y - 12, 2, 2);
        } else if (tk === "glowmoss") {
          var gl = 0.6 + 0.4 * Math.sin(G.t * 2 + px);
          x.save();
          x.globalCompositeOperation = "lighter";
          var mg = x.createRadialGradient(fx, y - 12, 1, fx, y - 12, 26);
          mg.addColorStop(0, "rgba(90,255,200," + 0.5 * gl + ")");
          mg.addColorStop(1, "rgba(90,255,200,0)");
          x.fillStyle = mg;
          x.fillRect(fx - 26, y - 38, 52, 52);
          x.restore();
          x.fillStyle = "#e8fff6";
          x.fillRect(fx - 1.5, y - 10, 3, 9);
          x.fillStyle = "#5affc8";
          x.beginPath();
          x.arc(fx, y - 10, 6, Math.PI, 0);
          x.fill();
        } else {
          x.fillStyle = "#c0395a";
          x.beginPath();
          x.moveTo(fx - 3, y - 2);
          x.lineTo(fx, y - 18);
          x.lineTo(fx + 3, y - 2);
          x.fill();
        }
      }
    } else if (tk === "sand") {
      x.strokeStyle = shade(t.gt, -0.18);
      x.lineWidth = 2;
      for (px = Math.floor(a / 40) * 40; px < b; px += 40) {
        x.beginPath();
        x.arc(px + hsh(px) * 20, y + 5, 10, Math.PI * 1.1, Math.PI * 1.9);
        x.stroke();
      }
      for (px = Math.floor(a / 420) * 420; px < b; px += 420) {
        var cx = px + hsh(px + 9) * 300;
        if (cx < s.x + 20 || cx > s.x + s.w - 20) continue;
        x.fillStyle = "#4fa66a";
        rr(cx - 5, y - 34, 10, 36, 5);
        x.fill();
        rr(cx - 14, y - 24, 9, 6, 3);
        x.fill();
        rr(cx - 14, y - 30, 6, 12, 3);
        x.fill();
        rr(cx + 5, y - 20, 9, 6, 3);
        x.fill();
        rr(cx + 8, y - 26, 6, 12, 3);
        x.fill();
      }
    } else if (tk === "snow") {
      x.fillStyle = "#ffffff";
      for (px = Math.floor(a / 16) * 16; px < b; px += 16) {
        x.beginPath();
        x.arc(px + 8, y, 9 + hsh(px) * 4, Math.PI, 0);
        x.fill();
      }
      x.fillStyle = "#bfe3ff";
      for (px = Math.floor(a / 22) * 22; px < b; px += 22) {
        h = 6 + hsh(px + 4) * 12;
        x.beginPath();
        x.moveTo(px, y + 12);
        x.lineTo(px + 5, y + 12 + h);
        x.lineTo(px + 10, y + 12);
        x.fill();
      }
    } else if (tk === "crys") {
      for (px = Math.floor(a / 38) * 38; px < b; px += 38) {
        h = 8 + hsh(px) * 22;
        x.fillStyle = shade(t.gt, 0.2);
        x.beginPath();
        x.moveTo(px, y);
        x.lineTo(px + 5, y - h);
        x.lineTo(px + 10, y);
        x.fill();
        x.save();
        x.globalCompositeOperation = "lighter";
        x.globalAlpha = 0.25;
        x.fillStyle = t.gt;
        x.fill();
        x.restore();
      }
    } else if (tk === "lava") {
      x.save();
      x.shadowColor = "#ff6a1a";
      x.shadowBlur = 8;
      x.strokeStyle = "rgba(255,140,40,.95)";
      x.lineWidth = 2;
      x.beginPath();
      for (px = Math.floor(a / 30) * 30; px < b; px += 30) x.lineTo(px, y + 5 + (hsh(px) > 0.5 ? 5 : -1));
      x.stroke();
      x.restore();
    } else if (tk === "stone" || tk === "ruin") {
      for (px = Math.floor(a / 26) * 26; px < b; px += 26) {
        var rk = hsh(px * 1.3);
        if (rk > 0.45) {
          x.fillStyle = shade(t.gt, (rk - 0.7) * 0.4);
          x.beginPath();
          x.ellipse(px + 8, y - 1, 6 + rk * 6, 3 + rk * 4, 0, Math.PI, 0);
          x.fill();
        }
        if (tk === "ruin" && rk > 0.82) {
          x.strokeStyle = "#5fa45a";
          x.lineWidth = 2;
          x.beginPath();
          x.moveTo(px + 6, y - 1);
          x.lineTo(px + 3, y - 9);
          x.moveTo(px + 6, y - 1);
          x.lineTo(px + 10, y - 8);
          x.stroke();
        }
      }
    } else if (tk === "glow") {
      x.save();
      x.globalCompositeOperation = "lighter";
      x.shadowColor = "#3ee6ff";
      x.shadowBlur = 12;
      x.strokeStyle = Math.sin(G.t * 2) > 0.2 ? "rgba(70,230,255,.95)" : "rgba(255,70,190,.95)";
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(a, y + 2);
      x.lineTo(b, y + 2);
      x.stroke();
      x.restore();
    } else {
      x.fillStyle = "#ffffff";
      for (px = Math.floor(a / 26) * 26; px < b; px += 26) {
        x.beginPath();
        x.arc(px + 13, y, 16 + hsh(px) * 8, Math.PI, 0);
        x.fill();
      }
    }
  }
  function under(uk, t, s, a, b) {
    var y = s.y + s.h,
      px;
    if (uk === "snow") {
      x.fillStyle = "#d6efff";
      for (px = Math.floor(a / 20) * 20; px < b; px += 20) {
        x.beginPath();
        x.moveTo(px, y - 2);
        x.lineTo(px + 5, y + 6 + hsh(px) * 12);
        x.lineTo(px + 10, y - 2);
        x.fill();
      }
    } else if (uk === "cloud") {
      x.fillStyle = "#f2f8ff";
      for (px = Math.floor(a / 30) * 30; px < b; px += 30) {
        x.beginPath();
        x.arc(px + 15, y - 3, 12, 0, Math.PI);
        x.fill();
      }
    } else if (uk === "crys") {
      x.fillStyle = shade(t.gt, -0.1);
      for (px = Math.floor(a / 30) * 30; px < b; px += 30) {
        x.beginPath();
        x.moveTo(px, y - 2);
        x.lineTo(px + 6, y + 8 + hsh(px) * 12);
        x.lineTo(px + 12, y - 2);
        x.fill();
      }
    } else if (uk === "lava") {
      for (px = Math.floor(a / 40) * 40; px < b; px += 40) {
        var dl = 4 + hsh(px) * 10 + Math.sin(G.t * 2 + px) * 2;
        x.fillStyle = "rgba(255,120,40,.85)";
        x.beginPath();
        x.moveTo(px + 6, y - 2);
        x.lineTo(px + 10, y + dl);
        x.lineTo(px + 14, y - 2);
        x.fill();
      }
    } else if (uk === "brick" || uk === "rock") {
      x.fillStyle = shade(t.gd, -0.2);
      for (px = Math.floor(a / 24) * 24; px < b; px += 24) x.fillRect(px + 3, y - 1, 18, 4 + hsh(px) * 4);
    } else {
      x.fillStyle = shade(t.gd, -0.1);
      for (px = Math.floor(a / 22) * 22; px < b; px += 22) {
        x.beginPath();
        x.arc(px + 11, y - 2, 8 + hsh(px) * 3, 0, Math.PI);
        x.fill();
      }
    }
  }
  function platBody(s, t, w, a, b) {
    var blk = t.block;
    x.fillStyle = "rgba(0,0,0,.14)";
    x.beginPath();
    x.ellipse(s.x + s.w / 2, s.y + s.h + 14, s.w * 0.45, 6, 0, 0, PI2);
    x.fill();
    if (blk === "wood") {
      under("soil", t, s, a, b);
      var wg = x.createLinearGradient(0, s.y, 0, s.y + s.h);
      wg.addColorStop(0, "#c08a52");
      wg.addColorStop(1, "#5a3a20");
      x.fillStyle = wg;
      rr(s.x, s.y, s.w, s.h, 6);
      x.fill();
      x.strokeStyle = "rgba(60,36,16,.55)";
      x.lineWidth = 2;
      for (var seam = s.x + 56; seam < s.x + s.w; seam += 56) {
        x.beginPath();
        x.moveTo(seam, s.y + 2);
        x.lineTo(seam, s.y + s.h - 2);
        x.stroke();
      }
      x.strokeStyle = "rgba(255,225,170,.18)";
      x.lineWidth = 1;
      for (var gr = s.x + 12; gr < s.x + s.w; gr += 28) {
        x.beginPath();
        x.moveTo(gr, s.y + 5);
        x.lineTo(gr + 18, s.y + 5);
        x.stroke();
      }
      x.fillStyle = "rgba(255,230,180,.5)";
      x.fillRect(s.x + 5, s.y + 2, Math.max(0, s.w - 10), 2);
      x.fillStyle = "#3b2a18";
      x.fillRect(s.x + 5, s.y + s.h / 2 - 1, 3, 3);
      x.fillRect(s.x + s.w - 8, s.y + s.h / 2 - 1, 3, 3);
      return;
    }
    if (blk === "ice") {
      under("snow", t, s, a, b);
      var ig = x.createLinearGradient(0, s.y, 0, s.y + s.h);
      ig.addColorStop(0, "#f2fbff");
      ig.addColorStop(1, "#8fc6ee");
      x.fillStyle = ig;
      rr(s.x, s.y, s.w, s.h, 9);
      x.fill();
      x.fillStyle = "rgba(255,255,255,.65)";
      rr(s.x + 6, s.y + 2, s.w - 12, 4, 2);
      x.fill();
      x.strokeStyle = "rgba(255,255,255,.7)";
      x.lineWidth = 2;
      x.beginPath();
      for (var gl = s.x + 18; gl < s.x + s.w - 10; gl += 46) {
        x.moveTo(gl, s.y + s.h - 3);
        x.lineTo(gl + 10, s.y + 4);
      }
      x.stroke();
      return;
    }
    under(w.uk, t, s, a, b);
    var pg = x.createLinearGradient(0, s.y, 0, s.y + s.h);
    pg.addColorStop(0, shade(t.pl, 0.25));
    pg.addColorStop(1, shade(t.pl, -0.28));
    x.fillStyle = pg;
    rr(s.x, s.y, s.w, s.h, 9);
    x.fill();
    x.fillStyle = "rgba(255,255,255,.4)";
    rr(s.x + 5, s.y + 2, s.w - 10, 4, 2);
    x.fill();
    x.strokeStyle = "rgba(0,0,0,.2)";
    x.lineWidth = 1.5;
    rr(s.x, s.y, s.w, s.h, 9);
    x.stroke();
    if (blk === "stone" || blk === "ruin") {
      x.strokeStyle = "rgba(25,25,30,.4)";
      x.lineWidth = 2;
      x.beginPath();
      for (var sm = s.x + 52; sm < s.x + s.w; sm += 52) {
        x.moveTo(sm, s.y + 2);
        x.lineTo(sm, s.y + s.h - 2);
      }
      x.stroke();
      if (blk === "ruin") {
        x.fillStyle = "#5fa45a";
        for (var mo = s.x + 10; mo < s.x + s.w - 10; mo += 38) {
          x.beginPath();
          x.arc(mo, s.y + 1, 4 + hsh(mo) * 3, Math.PI, 0);
          x.fill();
        }
      }
    }
  }
  /* ---- effects: trails, bounces, portals ---- */
  var TRAIL_RATE = { bubble: 0.06, ember: 0.035, starlight: 0.04, frost: 0.036, rainbow: 0.012 },
    BOUNCE_COL = { pop: "255,255,255", spark: "255,111,168", starburst: "255,210,63", shockwave: "150,215,255", confetti: "255,255,255" };
  function fxRand() {
    return Math.random();
  }
  function spawnTrail(id) {
    var bx = B.x - B.vx * 0.02,
      by = B.y - B.vy * 0.02,
      q = { x: bx, y: by, vx: -B.vx * 0.06, vy: -B.vy * 0.06, l: 0.5, c: "#fff", s: 5, trail: true };
    if (id === "bubble") {
      q.k = "bubble";
      q.x += (fxRand() - 0.5) * 10;
      q.y += (fxRand() - 0.5) * 10;
      q.vy = -26 - fxRand() * 34;
      q.g = -40;
      q.l = 0.95;
      q.s = 5 + fxRand() * 7;
      q.c = "#bfe9ff";
    } else if (id === "ember") {
      q.k = "ember";
      q.vx += (fxRand() - 0.5) * 40;
      q.vy = -50 - fxRand() * 60;
      q.g = -60;
      q.l = 0.6;
      q.s = 5 + fxRand() * 5;
      q.c = fxRand() > 0.5 ? "#ff9a3c" : "#ffd23f";
    } else if (id === "starlight") {
      q.k = "star";
      q.c = "#ffd23f";
      q.s = 9 + fxRand() * 6;
      q.l = 0.8;
      q.g = 30;
      q.rot = fxRand() * 3;
    } else if (id === "frost") {
      q.k = "shard";
      q.c = "#cfeeff";
      q.s = 9 + fxRand() * 5;
      q.l = 0.65;
      q.g = 70;
      q.rot = fxRand() * 3;
    } else if (id === "rainbow") {
      q.k = "rainbow";
      q.s = 13;
      q.l = 0.6;
      q.g = 0;
      q.vx *= 0.3;
      q.vy *= 0.3;
      q.hue = (G.t * 320) % 360;
    } else return;
    P.push(q);
  }
  function bounceFx(px, py, power) {
    var id = save.eco.equipped.bounce,
      i,
      a;
    if (!id || !BOUNCE_COL[id]) return false;
    G.fxr = G.fxr || [];
    if (id === "pop") {
      G.fxr.push({ x: px, y: py, mr: 38 + power * 36, l: 0.38, ml: 0.38, c: "255,255,255", k: "ring" });
      burst(px, py, 6, "#ffffff");
    } else if (id === "spark") {
      G.fxr.push({ x: px, y: py, mr: 46 + power * 36, l: 0.4, ml: 0.4, c: "255,111,168", k: "ring" });
      for (i = 0; i < 10; i++) {
        a = Math.PI * (1 + i / 9);
        P.push({ x: px, y: py, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190 - 20, g: 360, l: 0.4, c: "#ff6fa8", s: 4, k: "spark", rot: a });
      }
    } else if (id === "starburst") {
      for (i = 0; i < 9; i++) {
        a = Math.PI * (1 + i / 8);
        P.push({ x: px, y: py, vx: Math.cos(a) * (150 + fxRand() * 80), vy: Math.sin(a) * (170 + fxRand() * 80), g: 300, l: 0.75, c: i % 2 ? "#ffd23f" : "#fff2a8", s: 9 + fxRand() * 5, k: "star", rot: fxRand() * 3 });
      }
    } else if (id === "shockwave") {
      G.fxr.push({ x: px, y: py, mr: 120 + power * 90, l: 0.5, ml: 0.5, c: "150,215,255", k: "ground" });
      G.fxr.push({ x: px, y: py, mr: 70 + power * 50, l: 0.38, ml: 0.38, c: "255,255,255", k: "ground" });
      for (i = 0; i < 10; i++) P.push({ x: px + (fxRand() - 0.5) * 20, y: py - 2, vx: (fxRand() - 0.5) * 320, vy: -40 - fxRand() * 90, g: 500, l: 0.5, c: "#c9d4e8", s: 3 + fxRand() * 3 });
    } else if (id === "confetti") {
      var cols = ["#ff4d6d", "#ffd23f", "#4dffd2", "#4d9bff", "#c77dff", "#ff9a3c"];
      for (i = 0; i < 22; i++) P.push({ x: px, y: py, vx: (fxRand() - 0.5) * 300, vy: -120 - fxRand() * 200, g: 420, l: 0.9 + fxRand() * 0.4, c: cols[i % cols.length], s: 5 + fxRand() * 3, k: "conf", rot: fxRand() * 6 });
    }
    return true;
  }
  function drawParticle(q) {
    var al = Math.min(1, q.l * 2.5),
      k = q.k;
    x.globalAlpha = al;
    if (k === "bubble") {
      x.strokeStyle = "rgba(200,238,255,.9)";
      x.fillStyle = "rgba(190,230,255,.18)";
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(q.x, q.y, q.s / 2, 0, PI2);
      x.fill();
      x.stroke();
      x.fillStyle = "rgba(255,255,255,.8)";
      x.fillRect(q.x - q.s * 0.2, q.y - q.s * 0.28, 2, 2);
    } else if (k === "ember") {
      x.save();
      x.globalCompositeOperation = "lighter";
      var eg = x.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.s * 2);
      eg.addColorStop(0, q.c);
      eg.addColorStop(1, "rgba(255,120,30,0)");
      x.fillStyle = eg;
      x.fillRect(q.x - q.s * 2, q.y - q.s * 2, q.s * 4, q.s * 4);
      x.restore();
    } else if (k === "star" || k === "shard") {
      x.save();
      x.translate(q.x, q.y);
      x.rotate((q.rot || 0) + G.t * 4);
      x.fillStyle = q.c;
      x.shadowColor = q.c;
      x.shadowBlur = 8;
      x.beginPath();
      if (k === "star") {
        for (var i = 0; i < 8; i++) {
          var rad = i % 2 ? q.s * 0.3 : q.s * 0.8;
          x.lineTo(Math.cos((i * Math.PI) / 4) * rad, Math.sin((i * Math.PI) / 4) * rad);
        }
      } else {
        x.moveTo(0, -q.s * 0.9);
        x.lineTo(q.s * 0.45, 0);
        x.lineTo(0, q.s * 0.9);
        x.lineTo(-q.s * 0.45, 0);
      }
      x.closePath();
      x.fill();
      x.restore();
    } else if (k === "rainbow") {
      x.save();
      x.globalCompositeOperation = "lighter";
      x.fillStyle = "hsla(" + Math.floor(q.hue + (0.5 - q.l) * 120) + ",95%,60%," + al * 0.8 + ")";
      x.beginPath();
      x.arc(q.x, q.y, q.s * (0.4 + q.l), 0, PI2);
      x.fill();
      x.restore();
    } else if (k === "spark") {
      x.strokeStyle = q.c;
      x.lineWidth = 2.5;
      x.lineCap = "round";
      x.beginPath();
      x.moveTo(q.x, q.y);
      x.lineTo(q.x - Math.cos(q.rot) * 8, q.y - Math.sin(q.rot) * 8);
      x.stroke();
    } else if (k === "conf") {
      x.save();
      x.translate(q.x, q.y);
      x.rotate((q.rot || 0) + G.t * 9);
      x.fillStyle = q.c;
      x.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2);
      x.restore();
    } else if (q.trail) {
      x.fillStyle = q.c;
      x.beginPath();
      x.arc(q.x, q.y, q.s / 2, 0, PI2);
      x.fill();
    } else {
      x.fillStyle = q.c;
      x.beginPath();
      x.arc(q.x, q.y, q.s * 0.6, 0, PI2);
      x.fill();
    }
    x.globalAlpha = 1;
  }
  function drawPortal(open, fxid, remaining) {
    var i,
      tt = G.t,
      rx = 28,
      ry = 46;
    x.save();
    if (!open) {
      var cg = x.createRadialGradient(0, 0, 2, 0, 0, 46);
      cg.addColorStop(0, "rgba(120,120,130,.5)");
      cg.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = cg;
      x.beginPath();
      x.ellipse(0, 0, rx, ry, 0, 0, PI2);
      x.fill();
      x.lineWidth = 5;
      for (i = 0; i < 3; i++) {
        x.setLineDash([12 - i, 8]);
        x.lineDashOffset = -tt * (24 + i * 10) * (i % 2 ? 1 : -1);
        x.strokeStyle = "rgba(150,155,170," + (0.6 - i * 0.15) + ")";
        x.beginPath();
        x.ellipse(0, 0, rx - i * 6, ry - i * 9, 0, 0, PI2);
        x.stroke();
      }
      x.setLineDash([]);
      x.fillStyle = "#fff";
      x.font = "700 20px Fredoka,sans-serif";
      x.textAlign = "center";
      x.fillText(remaining, 0, 7);
      x.restore();
      return;
    }
    var pal = { aurora: ["#78e6c2", "#4d9bff"], sungate: ["#ffd23f", "#ff9a3c"], blossom: ["#ff9ac8", "#ff6fa8"], void: ["#a46bff", "#4d2a9a"], neon: ["#3ee6ff", "#ff46be"] }[fxid] || ["#4dffd2", "#4d9bff"];
    x.save();
    x.globalCompositeOperation = "lighter";
    var bm = x.createLinearGradient(0, -330, 0, 0);
    bm.addColorStop(0, "rgba(255,255,255,0)");
    bm.addColorStop(1, rgba(pal[0], 0.28));
    x.fillStyle = bm;
    x.fillRect(-22, -330, 44, 330);
    x.restore();
    var ig = x.createRadialGradient(0, 0, 2, 0, 0, 48);
    ig.addColorStop(0, fxid === "void" ? "rgba(2,0,10,.95)" : rgba(pal[0], 0.55));
    ig.addColorStop(1, rgba(pal[1], 0));
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(0, 0, rx, ry, 0, 0, PI2);
    x.fill();
    x.save();
    x.beginPath();
    x.ellipse(0, 0, rx - 3, ry - 3, 0, 0, PI2);
    x.clip();
    x.globalCompositeOperation = "lighter";
    if (fxid === "aurora") {
      for (i = -4; i <= 4; i++) {
        var bx2 = i * 8 + Math.sin(tt * 1.6 + i) * 6,
          ag = x.createLinearGradient(0, -46, 0, 46);
        ag.addColorStop(0, "rgba(120,255,200,0)");
        ag.addColorStop(0.35, "rgba(120,255,200,.55)");
        ag.addColorStop(0.7, "rgba(110,150,255,.5)");
        ag.addColorStop(1, "rgba(190,110,255,0)");
        x.fillStyle = ag;
        x.fillRect(bx2 - 4, -46 + Math.sin(tt * 2 + i * 1.3) * 8, 8, 92);
      }
    } else if (fxid === "sungate") {
      x.rotate(tt * 0.7);
      for (i = 0; i < 12; i++) {
        x.rotate(Math.PI / 6);
        x.fillStyle = "rgba(255,225,120,.38)";
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(-5, -56);
        x.lineTo(5, -56);
        x.fill();
      }
    } else if (fxid === "blossom") {
      x.fillStyle = "rgba(255,170,215,.5)";
      for (i = 0; i < 6; i++) {
        var pa = tt * 1.2 + (i * PI2) / 6;
        x.save();
        x.translate(Math.cos(pa) * 13, Math.sin(pa) * 22);
        x.rotate(pa * 2);
        x.beginPath();
        x.ellipse(0, 0, 8, 4, 0, 0, PI2);
        x.fill();
        x.restore();
      }
    } else if (fxid === "void") {
      for (i = 0; i < 14; i++) {
        var ph = (tt * 0.6 + i / 14) % 1,
          ang = i * 2.4;
        x.fillStyle = "rgba(190,150,255," + (1 - ph) + ")";
        x.beginPath();
        x.arc(Math.cos(ang) * 26 * (1 - ph), Math.sin(ang) * 44 * (1 - ph), 1.8, 0, PI2);
        x.fill();
      }
      x.fillStyle = "rgba(0,0,8,.9)";
      x.beginPath();
      x.ellipse(0, 0, 9, 15, 0, 0, PI2);
      x.fill();
    } else if (fxid === "neon") {
      x.strokeStyle = "rgba(60,230,255,.55)";
      x.lineWidth = 1.5;
      for (i = -2; i <= 2; i++) {
        x.beginPath();
        x.moveTo(i * 10, -46);
        x.lineTo(i * 10, 46);
        x.stroke();
      }
      var sy = ((tt * 60) % 100) - 50;
      x.fillStyle = "rgba(255,70,190,.55)";
      x.fillRect(-30, sy, 60, 4);
    } else {
      for (i = 0; i < 6; i++) {
        var q2 = (tt * 0.5 + i / 6) % 1;
        x.fillStyle = "rgba(255,255,255," + (1 - q2) * 0.8 + ")";
        x.beginPath();
        x.arc(Math.sin(tt * 2 + i * 2) * 16, 40 - q2 * 80, 2, 0, PI2);
        x.fill();
      }
    }
    x.restore();
    x.shadowColor = pal[0];
    x.shadowBlur = 22;
    x.lineWidth = 5;
    var glitch = fxid === "neon" && Math.sin(tt * 30) > 0.93 ? 3 : 0;
    for (i = 0; i < 4; i++) {
      x.setLineDash([12 - i, 8]);
      x.lineDashOffset = -tt * (30 + i * 12) * (i % 2 ? 1 : -1);
      x.strokeStyle = i % 2 ? pal[1] : pal[0];
      x.globalAlpha = 0.95 - i * 0.15;
      x.beginPath();
      x.ellipse(glitch, 0, rx - i * 5, ry - i * 8, 0, 0, PI2);
      x.stroke();
    }
    x.setLineDash([]);
    x.globalAlpha = 1;
    x.shadowBlur = 0;
    if (fxid === "blossom") {
      x.fillStyle = "rgba(255,170,215,.85)";
      for (i = 0; i < 4; i++) {
        var fy = ((tt * 30 + i * 40) % 120) - 70;
        x.beginPath();
        x.ellipse(Math.sin(tt + i * 1.7) * 34, fy, 4, 2, tt + i, 0, PI2);
        x.fill();
      }
    }
    x.restore();
  }
  function ballFxDraw(skin, r) {
    var id = skin.fx,
      i;
    if (!id) return;
    x.save();
    x.beginPath();
    x.arc(0, 0, r - 1, 0, PI2);
    x.clip();
    x.globalCompositeOperation = "lighter";
    if (id === "sparkle") {
      var ng = x.createRadialGradient(-4, 3, 1, 0, 0, r);
      ng.addColorStop(0, "rgba(190,120,255,.35)");
      ng.addColorStop(1, "rgba(60,40,200,0)");
      x.fillStyle = ng;
      x.fillRect(-r, -r, r * 2, r * 2);
      for (i = 0; i < 7; i++) {
        var tw = 0.5 + 0.5 * Math.sin(G.t * 6 + i * 1.9);
        x.fillStyle = "rgba(255,255,255," + tw + ")";
        x.fillRect(Math.cos(i * 2.4) * r * 0.62 - 1, Math.sin(i * 1.7) * r * 0.62 - 1, 2.4, 2.4);
      }
    } else if (id === "pulse") {
      x.strokeStyle = "rgba(255,170,60," + (0.45 + 0.45 * Math.sin(G.t * 4)) + ")";
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-r, -3);
      x.lineTo(-5, 1);
      x.lineTo(1, -5);
      x.lineTo(7, 3);
      x.lineTo(r, 0);
      x.moveTo(-2, 1);
      x.lineTo(-4, r);
      x.moveTo(4, -5);
      x.lineTo(6, -r);
      x.stroke();
    } else if (id === "swirl") {
      x.strokeStyle = "rgba(170,190,255,.55)";
      x.lineWidth = 3;
      x.beginPath();
      x.arc(0, 0, r * 0.55, G.t * 2, G.t * 2 + 3.2);
      x.stroke();
      x.strokeStyle = "rgba(255,255,255,.4)";
      x.lineWidth = 2;
      x.beginPath();
      x.arc(0, 0, r * 0.8, -G.t * 1.6, -G.t * 1.6 + 2.4);
      x.stroke();
    } else if (id === "shine") {
      var sx = ((G.t * 60) % 90) - 45,
        sg = x.createLinearGradient(sx - 8, 0, sx + 8, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.5, "rgba(255,255,255,.55)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = sg;
      x.rotate(-0.5);
      x.fillRect(sx - 8, -r * 1.4, 16, r * 2.8);
    } else if (id === "glass") {
      x.strokeStyle = "rgba(255,255,255,.4)";
      x.lineWidth = 1.5;
      for (i = 0; i < 3; i++) {
        x.beginPath();
        x.arc(Math.cos(G.t * 1.5 + i * 2.1) * r * 0.4, Math.sin(G.t * 1.2 + i * 2.1) * r * 0.4, 2.5 + i, 0, PI2);
        x.stroke();
      }
    }
    x.restore();
  }
  function pill(px, py, w, h) {
    x.save();
    x.shadowColor = "rgba(0,0,0,.35)";
    x.shadowBlur = 10;
    x.fillStyle = "rgba(12,18,44,.62)";
    rr(px, py, w, h, 16);
    x.fill();
    x.restore();
    x.strokeStyle = "rgba(255,255,255,.2)";
    x.lineWidth = 1.5;
    rr(px, py, w, h, 16);
    x.stroke();
  }
  function heart(cx, cy, s, col) {
    x.fillStyle = col;
    x.beginPath();
    x.moveTo(cx, cy + s * 0.9);
    x.bezierCurveTo(cx - s * 1.6, cy - s * 0.1, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.35);
    x.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.6, cy - s * 0.1, cx, cy + s * 0.9);
    x.fill();
  }
  function amb(front, t) {
    var a = t.a;
    if (!AM.length) return;
    var isBack = a === "cloud" || a === "spark";
    if (isBack === front) return;
    AM.forEach(function (q) {
      var px = ((((q.x - cam * q.z + (q.vx || 0) * G.t) % 1100) + 1100) % 1100) - 50,
        py = ((((q.y + G.t * q.v) % 780) + 780) % 780) - 30;
      if (a !== "bird") {
        var margin = q.s * (a === "firefly" ? 5 : a === "ember" || a === "spark" ? 3 : 2);
        if (px < -margin || px > VW + margin || py < -margin || py > 720 + margin) return;
      }
      if (a === "cloud") {
        x.fillStyle = "rgba(255,255,255,.8)";
        x.beginPath();
        x.arc(px, py * 0.5, q.s * 0.7, 0, PI2);
        x.arc(px + q.s * 0.7, py * 0.5 + 6, q.s * 0.55, 0, PI2);
        x.arc(px - q.s * 0.7, py * 0.5 + 8, q.s * 0.5, 0, PI2);
        x.fill();
        x.fillStyle = "rgba(150,180,220,.18)";
        x.beginPath();
        x.ellipse(px, py * 0.5 + q.s * 0.62, q.s * 1.2, q.s * 0.14, 0, 0, PI2);
        x.fill();
      } else if (a === "rain") {
        x.strokeStyle = "rgba(190,210,235,.5)";
        x.lineWidth = 1.5;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px - q.s * 0.15, py + q.s);
        x.stroke();
      } else if (a === "bird") {
        var bx = ((((q.x + G.t * q.vx) % 1500) + 1500) % 1500) - 150,
          by = q.y + Math.sin(G.t * 1.5 + q.ph) * 14,
          fl = Math.sin(G.t * 8 + q.ph) * q.s * 0.45;
        x.strokeStyle = "rgba(30,36,60,.7)";
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(bx - q.s, by - fl);
        x.quadraticCurveTo(bx - q.s * 0.4, by + 2, bx, by);
        x.quadraticCurveTo(bx + q.s * 0.4, by + 2, bx + q.s, by - fl);
        x.stroke();
      } else if (a === "firefly") {
        var gl = 0.5 + 0.5 * Math.sin(G.t * 2 + q.ph * 3),
          fx = px + Math.sin(G.t + q.ph) * 14,
          fy = py + Math.cos(G.t * 0.8 + q.ph) * 10;
        x.save();
        x.globalCompositeOperation = "lighter";
        var fg = x.createRadialGradient(fx, fy, 0, fx, fy, q.s * 5);
        fg.addColorStop(0, "rgba(220,255,140," + 0.9 * gl + ")");
        fg.addColorStop(1, "rgba(220,255,140,0)");
        x.fillStyle = fg;
        x.fillRect(fx - q.s * 5, fy - q.s * 5, q.s * 10, q.s * 10);
        x.restore();
      } else {
        var c = a === "ember" ? "255,170,60" : a === "spark" ? "200,170,255" : a === "dust" ? "255,240,200" : "255,255,255",
          tw = a === "spark" ? 0.5 + 0.5 * Math.sin(G.t * 3 + q.x) : 1;
        x.save();
        if (a === "ember" || a === "spark") x.globalCompositeOperation = "lighter";
        x.fillStyle = "rgba(" + c + "," + 0.8 * tw + ")";
        x.beginPath();
        x.arc(px, py, q.s, 0, PI2);
        x.fill();
        if (a === "ember" || a === "spark") {
          x.fillStyle = "rgba(" + c + ",.15)";
          x.beginPath();
          x.arc(px, py, q.s * 3, 0, PI2);
          x.fill();
        }
        x.restore();
      }
    });
  }
  function groundBelow() {
    var best = 9999;
    function chk(r) {
      if (B.x >= r.x && B.x <= r.x + r.w && r.y >= B.y - 4 && r.y < best) best = r.y;
    }
    sol.forEach(chk);
    mv.forEach(chk);
    return best;
  }
  function draw() {
    var ti = Math.max(0, Math.min(TH.length - 1, lvN - 1)),
      t = TH[ti],
      w = WS[ti] || WS[0],
      vis0 = cam - 90,
      vis1 = cam + VW + 90,
      i,
      torch = G && G.torchActive > 0;
    x.setTransform(DPR * SC, 0, 0, DPR * SC, 0, 0);
    var g = x.createLinearGradient(0, 0, 0, 720);
    g.addColorStop(0, t.s[0]);
    g.addColorStop(1, t.s[1]);
    x.fillStyle = g;
    x.fillRect(0, 0, VW, 720);
    sunDraw(w, ti);
    skyExtras(t, w, ti);
    amb(false, t);
    w.far.forEach(function (L) {
      farLayer(L, t, ti, w);
    });
    if (w.torch) {
      for (i = Math.floor(cam * 0.2 / 260) - 1; i < Math.floor(cam * 0.2 / 260) + VW / 260 + 2; i++) {
        var tx = i * 260 - cam * 0.2 + 130,
          flick = 0.75 + 0.25 * Math.sin(G.t * 9 + i * 2);
        x.fillStyle = "#3a2f2a";
        x.fillRect(tx - 3, 300, 6, 26);
        x.save();
        x.globalCompositeOperation = "lighter";
        var tg = x.createRadialGradient(tx, 288, 1, tx, 288, 90 * flick);
        tg.addColorStop(0, "rgba(255,170,70,.55)");
        tg.addColorStop(1, "rgba(255,110,30,0)");
        x.fillStyle = tg;
        x.fillRect(tx - 100, 190, 200, 200);
        x.restore();
        x.fillStyle = "#ffb347";
        x.beginPath();
        x.moveTo(tx - 7, 296);
        x.quadraticCurveTo(tx - 9, 278, tx, 266 - 4 * flick);
        x.quadraticCurveTo(tx + 9, 278, tx + 7, 296);
        x.fill();
        x.fillStyle = "#fff2b0";
        x.beginPath();
        x.ellipse(tx, 290, 3, 6, 0, 0, PI2);
        x.fill();
      }
    }
    var hz2 = x.createLinearGradient(0, 380, 0, 720);
    hz2.addColorStop(0, "rgba(255,255,255,0)");
    hz2.addColorStop(1, rgba(t.s[1], 0.4));
    x.fillStyle = hz2;
    x.fillRect(0, 380, VW, 340);
    if (w.fog) {
      for (i = 0; i < 3; i++) {
        var fx0 = ((i * 560 - cam * (0.18 + i * 0.06) + G.t * (8 + i * 4)) % (VW + 700)) - 300;
        var fg2 = x.createRadialGradient(fx0 + 280, 520 + i * 28, 10, fx0 + 280, 520 + i * 28, 300);
        fg2.addColorStop(0, "rgba(235,242,250,.17)");
        fg2.addColorStop(1, "rgba(235,242,250,0)");
        x.fillStyle = fg2;
        x.fillRect(fx0 - 40, 380, 640, 300);
      }
    }
    x.save();
    x.translate(-cam, 0);
    /* fluid */
    var fw = [],
      fxp;
    for (fxp = cam - 10; fxp <= cam + VW + 10; fxp += 16) fw.push([fxp, 700 + Math.sin(fxp * 0.03 + G.t * 2.2) * 4 + Math.sin(fxp * 0.011 + G.t) * 3]);
    x.beginPath();
    x.moveTo(cam - 10, 790);
    fw.forEach(function (p) {
      x.lineTo(p[0], p[1]);
    });
    x.lineTo(cam + VW + 10, 790);
    x.closePath();
    var fg = x.createLinearGradient(0, 690, 0, 790);
    fg.addColorStop(0, t.scene === "cloud" || t.sky ? "#ffffff" : shade(t.f, 0.25));
    fg.addColorStop(1, t.scene === "cloud" || t.sky ? "#bcd7f5" : shade(t.f, -0.45));
    x.fillStyle = fg;
    x.fill();
    x.strokeStyle = "rgba(255,255,255,.4)";
    x.lineWidth = 2;
    x.beginPath();
    fw.forEach(function (p, k) {
      x[k ? "lineTo" : "moveTo"](p[0], p[1]);
    });
    x.stroke();
    if (t.lava || w.tk === "lava") {
      x.save();
      x.globalCompositeOperation = "lighter";
      var lg = x.createLinearGradient(0, 600, 0, 705);
      lg.addColorStop(0, "rgba(255,90,20,0)");
      lg.addColorStop(1, "rgba(255,120,40,.4)");
      x.fillStyle = lg;
      x.fillRect(cam, 600, VW, 105);
      x.restore();
    }
    /* solids */
    var dpat = groundTex(ti, w.gk),
      sh = x.createLinearGradient(0, 380, 0, 720);
    sh.addColorStop(0, "rgba(0,0,0,0)");
    sh.addColorStop(1, "rgba(0,0,0,.5)");
    sol.forEach(function (s) {
      if (s.x > vis1 || s.x + s.w < vis0) return;
      var a = Math.max(s.x, vis0),
        b = Math.min(s.x + s.w, vis1);
      if (s.h > 100) {
        x.fillStyle = dpat;
        x.fillRect(s.x, s.y + 8, s.w, 720 - s.y);
        x.fillStyle = sh;
        x.fillRect(s.x, s.y + 8, s.w, 720 - s.y);
        x.fillStyle = "rgba(0,0,0,.2)";
        x.fillRect(s.x, s.y + 8, 5, 720 - s.y);
        x.fillRect(s.x + s.w - 5, s.y + 8, 5, 720 - s.y);
        x.fillStyle = t.gt;
        for (var px = Math.floor(a / 18) * 18; px < b; px += 18) {
          x.beginPath();
          x.arc(px + 9, s.y + 8, 9, 0, Math.PI);
          x.fill();
        }
        x.fillStyle = t.gt;
        rr(s.x, s.y - 6, s.w, 16, 6);
        x.fill();
        x.fillStyle = "rgba(255,255,255,.28)";
        x.fillRect(s.x + 6, s.y - 5, s.w - 12, 3);
        x.fillStyle = "rgba(0,0,0,.18)";
        x.fillRect(s.x + 6, s.y + 6, s.w - 12, 3);
        topDecor(w.tk, t, s, a, b);
      } else platBody(s, t, w, a, b);
    });
    mv.forEach(function (s) {
      var pg = x.createLinearGradient(0, s.y, 0, s.y + s.h);
      pg.addColorStop(0, "#e8eefc");
      pg.addColorStop(1, "#7f8db0");
      x.fillStyle = pg;
      rr(s.x, s.y, s.w, s.h, 8);
      x.fill();
      x.fillStyle = t.lava ? "#ff7a2a" : "#4dffd2";
      x.fillRect(s.x + 10, s.y + s.h - 5, s.w - 20, 3);
      x.save();
      x.globalCompositeOperation = "lighter";
      var tg3 = x.createRadialGradient(s.x + s.w / 2, s.y + s.h + 4, 2, s.x + s.w / 2, s.y + s.h + 4, 34);
      tg3.addColorStop(0, t.lava ? "rgba(255,150,60,.45)" : "rgba(120,255,220,.45)");
      tg3.addColorStop(1, "rgba(120,255,220,0)");
      x.fillStyle = tg3;
      x.fillRect(s.x, s.y + s.h - 20, s.w, 60);
      x.restore();
    });
    /* hazards */
    var spk = t.lava ? ["#ffb060", "#d9501a"] : t.ice || t.block === "ice" ? ["#e8f8ff", "#8fc0e6"] : t.block === "wood" ? ["#7a5a32", "#4a3320"] : ["#f4f8ff", "#8d9bb8"];
    hz.forEach(function (h) {
      if (h.x > vis1 || h.x + h.w < vis0) return;
      for (var sx2 = h.x; sx2 < h.x + h.w; sx2 += 20) {
        x.fillStyle = spk[0];
        x.beginPath();
        x.moveTo(sx2, h.y + h.h);
        x.lineTo(sx2 + 10, h.y);
        x.lineTo(sx2 + 10, h.y + h.h);
        x.fill();
        x.fillStyle = spk[1];
        x.beginPath();
        x.moveTo(sx2 + 10, h.y);
        x.lineTo(sx2 + 20, h.y + h.h);
        x.lineTo(sx2 + 10, h.y + h.h);
        x.fill();
      }
      x.fillStyle = "rgba(0,0,0,.35)";
      x.fillRect(h.x, h.y + h.h - 3, h.w, 3);
    });
    sp.forEach(function (s) {
      var k = s.t > 0 ? 0.55 : 1,
        top = s.y + s.h * (1 - k);
      x.fillStyle = "#3a4160";
      rr(s.x, s.y + s.h - 4, s.w, 5, 2);
      x.fill();
      x.strokeStyle = "#cfd6ea";
      x.lineWidth = 3;
      x.beginPath();
      for (var z = 0; z < 5; z++) x.lineTo(s.x + 6 + (z % 2) * (s.w - 12), top + z * ((s.y + s.h - 4 - top) / 4));
      x.stroke();
      var pg = x.createLinearGradient(0, top - 6, 0, top);
      pg.addColorStop(0, "#ff8a8a");
      pg.addColorStop(1, "#d92b2b");
      x.fillStyle = pg;
      rr(s.x - 2, top - 6, s.w + 4, 7, 3);
      x.fill();
    });
    fl.forEach(function (f) {
      x.fillStyle = "#e8eefc";
      x.fillRect(f.x, f.y - 52, 4, 52);
      x.fillStyle = f.on ? "#4cd964" : "#ff4d4d";
      x.beginPath();
      x.moveTo(f.x + 4, f.y - 52);
      for (var z = 0; z <= 8; z++) x.lineTo(f.x + 4 + z * 3.5, f.y - 52 + Math.sin(G.t * 4 + z * 0.7) * 3 + z * 0.6);
      for (z = 8; z >= 0; z--) x.lineTo(f.x + 4 + z * 3.5, f.y - 34 + Math.sin(G.t * 4 + z * 0.7) * 3 + z * 0.18);
      x.fill();
      x.fillStyle = "#ffd23f";
      x.beginPath();
      x.arc(f.x + 2, f.y - 54, 4, 0, PI2);
      x.fill();
    });
    x.save();
    x.translate(goal.x + 30, goal.y + 45);
    drawPortal(goal.open, save.eco.equipped.portal, Math.max(0, N - G.rings));
    x.restore();
    en.forEach(function (e) {
      if (e.dead || e.x > vis1 || e.x < vis0) return;
      var bob = Math.sin(G.t * 8 + e.a) * 2,
        lk = Math.max(-1, Math.min(1, (B.x - e.x) / 60)) * 2.5,
        ly = Math.max(-1, Math.min(1, (B.y - e.y) / 60)) * 2;
      x.fillStyle = "rgba(0,0,0,.22)";
      x.beginPath();
      x.ellipse(e.x, e.y + e.r + 1, e.r * 0.9, 3.5, 0, 0, PI2);
      x.fill();
      x.fillStyle = shade(t.en, -0.25);
      for (var z = -1; z <= 1; z += 2) {
        x.beginPath();
        x.ellipse(e.x + z * 7, e.y + e.r - 1, 5, 3, 0, 0, PI2);
        x.fill();
      }
      var bg2 = x.createRadialGradient(e.x - 4, e.y - 6, 2, e.x, e.y, e.r + 4);
      bg2.addColorStop(0, shade(t.en, 0.4));
      bg2.addColorStop(0.6, t.en);
      bg2.addColorStop(1, shade(t.en, -0.35));
      x.fillStyle = bg2;
      x.beginPath();
      x.ellipse(e.x, e.y + bob * 0.5, e.r + bob, e.r - bob, 0, 0, PI2);
      x.fill();
      x.fillStyle = shade(t.en, -0.2);
      for (z = -1; z <= 1; z++) {
        x.beginPath();
        x.moveTo(e.x + z * 7 - 3, e.y - e.r + 3);
        x.lineTo(e.x + z * 7, e.y - e.r - 5);
        x.lineTo(e.x + z * 7 + 3, e.y - e.r + 3);
        x.fill();
      }
      x.fillStyle = "#fff";
      x.beginPath();
      x.arc(e.x - 5, e.y - 3, 5, 0, PI2);
      x.arc(e.x + 5, e.y - 3, 5, 0, PI2);
      x.fill();
      x.fillStyle = "#1b1b2b";
      x.beginPath();
      x.arc(e.x - 5 + lk, e.y - 3 + ly, 2.6, 0, PI2);
      x.arc(e.x + 5 + lk, e.y - 3 + ly, 2.6, 0, PI2);
      x.fill();
      x.strokeStyle = "#1b1b2b";
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(e.x - 9, e.y - 10);
      x.lineTo(e.x - 2, e.y - 7);
      x.moveTo(e.x + 9, e.y - 10);
      x.lineTo(e.x + 2, e.y - 7);
      x.stroke();
    });
    pw.forEach(function (p) {
      if (p.c) return;
      var by = p.y + Math.sin(G.t * 4) * 4,
        col = p.t === "s" ? "120,200,255" : "255,225,110";
      x.save();
      x.globalCompositeOperation = "lighter";
      var pg2 = x.createRadialGradient(p.x, by, 2, p.x, by, 32);
      pg2.addColorStop(0, "rgba(" + col + ",.7)");
      pg2.addColorStop(1, "rgba(" + col + ",0)");
      x.fillStyle = pg2;
      x.fillRect(p.x - 32, by - 32, 64, 64);
      x.restore();
      var bb = x.createRadialGradient(p.x - 4, by - 5, 2, p.x, by, 15);
      bb.addColorStop(0, "rgba(255,255,255,.95)");
      bb.addColorStop(1, "rgba(" + col + ",.95)");
      x.fillStyle = bb;
      x.beginPath();
      x.arc(p.x, by, 15, 0, PI2);
      x.fill();
      x.strokeStyle = "#123";
      x.lineWidth = 2.5;
      x.lineCap = "round";
      x.lineJoin = "round";
      x.beginPath();
      if (p.t === "s") {
        x.moveTo(p.x, by - 8);
        x.lineTo(p.x + 7, by - 5);
        x.lineTo(p.x + 6, by + 3);
        x.lineTo(p.x, by + 9);
        x.lineTo(p.x - 6, by + 3);
        x.lineTo(p.x - 7, by - 5);
        x.closePath();
      } else {
        x.moveTo(p.x - 6, by + 1);
        x.lineTo(p.x, by - 5);
        x.lineTo(p.x + 6, by + 1);
        x.moveTo(p.x - 6, by + 7);
        x.lineTo(p.x, by + 1);
        x.lineTo(p.x + 6, by + 7);
      }
      x.stroke();
    });
    function rings(glow) {
      rg.forEach(function (q) {
        if (q.c || q.x > vis1 || q.x < vis0) return;
        var ww = Math.abs(Math.cos(G.t * 3 + q.x * 0.01)) * 11 + 2,
          by = q.y + Math.sin(G.t * 3 + q.x) * 2;
        if (glow) {
          x.strokeStyle = "#ffd23f";
          x.lineWidth = 4;
          x.beginPath();
          x.ellipse(q.x, by, ww, 13, 0, 0, PI2);
          x.stroke();
          return;
        }
        x.save();
        x.shadowColor = "#ffd23f";
        x.shadowBlur = 10;
        x.strokeStyle = "#c98a0b";
        x.lineWidth = 6;
        x.beginPath();
        x.ellipse(q.x, by, ww, 13, 0, 0, PI2);
        x.stroke();
        x.restore();
        x.strokeStyle = "#ffd23f";
        x.lineWidth = 4;
        x.beginPath();
        x.ellipse(q.x, by, ww, 13, 0, 0, PI2);
        x.stroke();
        x.strokeStyle = "#fff6b8";
        x.lineWidth = 1.5;
        x.beginPath();
        x.ellipse(q.x, by, Math.max(1, ww - 1.5), 11.5, 0, Math.PI * 1.1, Math.PI * 1.7);
        x.stroke();
      });
    }
    rings();
    (G.fxr || []).forEach(function (r) {
      var u = 1 - r.l / r.ml,
        rad = r.mr * (0.15 + 0.85 * u);
      x.strokeStyle = "rgba(" + r.c + "," + (1 - u) * 0.9 + ")";
      x.lineWidth = 4 * (1 - u) + 1;
      x.beginPath();
      if (r.k === "ground") x.ellipse(r.x, r.y, rad, rad * 0.22, 0, 0, PI2);
      else x.arc(r.x, r.y, rad, 0, PI2);
      x.stroke();
    });
    P.forEach(drawParticle);
    if (torch && S !== "menu") {
      var tg2 = x.createRadialGradient(B.x, B.y, 10, B.x, B.y, 240);
      tg2.addColorStop(0, "rgba(255,235,160,.5)");
      tg2.addColorStop(1, "rgba(255,235,160,0)");
      x.fillStyle = tg2;
      x.fillRect(B.x - 240, B.y - 240, 480, 480);
    }
    if (S !== "menu" && !(G.inv > 0 && Math.floor(G.t * 14) % 2)) {
      var gb = groundBelow();
      if (gb < 9999) {
        var dh = Math.max(0, gb - (B.y + B.r)),
          ss = Math.max(0.35, 1 - dh / 260);
        x.fillStyle = "rgba(0,0,0," + 0.3 * ss + ")";
        x.beginPath();
        x.ellipse(B.x, gb, B.r * ss * 1.1, B.r * 0.26 * ss, 0, 0, PI2);
        x.fill();
      }
      x.save();
      x.translate(B.x, B.y + B.r);
      x.scale(1 + B.sq, 1 - B.sq + Math.min(Math.abs(B.vy) / 6000, 0.15));
      x.translate(0, -B.r);
      if (G.sh > 0) {
        x.strokeStyle = "rgba(130,210,255,.9)";
        x.lineWidth = 3;
        x.beginPath();
        x.arc(0, 0, B.r + 7, 0, PI2);
        x.stroke();
      }
      if (G.shieldActive > 0) {
        x.save();
        x.strokeStyle = "rgba(120,170,255,.95)";
        x.fillStyle = "rgba(120,170,255,.14)";
        x.lineWidth = 4;
        x.shadowColor = "#7aa8ff";
        x.shadowBlur = 14;
        x.beginPath();
        x.arc(0, 0, B.r + 10 + Math.sin(G.t * 8) * 1.5, 0, PI2);
        x.fill();
        x.stroke();
        x.restore();
      }
      if (G.bounceEffectTimer > 0) {
        var bc = BOUNCE_COL[save.eco.equipped.bounce] || "255,111,168";
        x.strokeStyle = "rgba(" + bc + ",.95)";
        x.lineWidth = 3;
        x.beginPath();
        x.arc(0, 0, B.r + 8 + (0.35 - G.bounceEffectTimer) * 40, 0, PI2);
        x.stroke();
      }
      var ballSkin = BALL_CATALOG.find(function (skin) {
        return skin.id === save.eco.equipped.ball;
      }) || BALL_CATALOG[0];
      if (ballSkin.fx === "pulse") {
        x.save();
        x.globalCompositeOperation = "lighter";
        var pgl = x.createRadialGradient(0, 0, B.r * 0.6, 0, 0, B.r * 2.1);
        pgl.addColorStop(0, "rgba(255,110,30," + (0.3 + 0.2 * Math.sin(G.t * 4)) + ")");
        pgl.addColorStop(1, "rgba(255,110,30,0)");
        x.fillStyle = pgl;
        x.fillRect(-B.r * 2.2, -B.r * 2.2, B.r * 4.4, B.r * 4.4);
        x.restore();
      }
      x.save();
      x.rotate(B.rot);
      var bg = x.createRadialGradient(-5, -6, 2, 0, 0, B.r);
      bg.addColorStop(0, ballSkin.colors[0]);
      bg.addColorStop(0.55, ballSkin.colors[1]);
      bg.addColorStop(1, ballSkin.colors[2]);
      x.fillStyle = bg;
      x.beginPath();
      x.arc(0, 0, B.r, 0, PI2);
      x.fill();
      x.strokeStyle = "rgba(255,255,255,.3)";
      x.lineWidth = 3;
      x.beginPath();
      x.arc(0, 0, B.r - 4, 0.3, 1.6);
      x.stroke();
      x.strokeStyle = "rgba(0,0,0,.22)";
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(-B.r, 0);
      x.quadraticCurveTo(0, B.r * 0.5, B.r, 0);
      x.stroke();
      ballFxDraw(ballSkin, B.r);
      x.restore();
      var hg = x.createRadialGradient(-6, -7, 1, -6, -7, 9);
      hg.addColorStop(0, "rgba(255,255,255,.95)");
      hg.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = hg;
      x.beginPath();
      x.arc(-6, -7, 9, 0, PI2);
      x.fill();
      x.strokeStyle = "rgba(255,255,255,.35)";
      x.lineWidth = 2;
      x.beginPath();
      x.arc(0, 0, B.r - 1.5, 0.2, 1.1);
      x.stroke();
      x.strokeStyle = "rgba(0,0,0,.35)";
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(0, 0, B.r, 0, PI2);
      x.stroke();
      x.restore();
    }
    x.restore();
    amb(true, t);
    if (w.light && S !== "menu") {
      var ph = G.t % 7.3,
        fl2 = ph < 0.1 ? 0.4 : ph > 0.24 && ph < 0.3 ? 0.55 : 0;
      if (fl2) {
        x.fillStyle = "rgba(235,240,255," + fl2 + ")";
        x.fillRect(0, 0, VW, 720);
      }
    }
    if (t.dark && S !== "menu" && !torch) {
      var lightScaleX = lightCv.width / VW,
        lightScaleY = lightCv.height / 720;
      lightX.setTransform(lightScaleX, 0, 0, lightScaleY, 0, 0);
      lightX.clearRect(0, 0, VW, 720);
      var dg = lightX.createRadialGradient(B.x - cam, B.y, 40, B.x - cam, B.y, 290);
      dg.addColorStop(0, "rgba(3,4,16,0)");
      dg.addColorStop(1, "rgba(3,4,16,.84)");
      lightX.fillStyle = dg;
      lightX.fillRect(0, 0, VW, 720);
      x.drawImage(lightCv, 0, 0, VW, 720);
      x.save();
      x.translate(-cam, 0);
      x.globalCompositeOperation = "lighter";
      rings(true);
      x.restore();
    }
    var vg2 = x.createRadialGradient(VW / 2, 360, Math.min(VW, 720) * 0.35, VW / 2, 360, Math.hypot(VW, 720) * 0.62);
    vg2.addColorStop(0, "rgba(0,0,0,0)");
    vg2.addColorStop(1, "rgba(0,0,20,.38)");
    x.fillStyle = vg2;
    x.fillRect(0, 0, VW, 720);
    if (S === "menu") return;
    /* HUD */
    var hearts = Math.max(3, G.lives),
      lw = Math.max(150, hearts * 30 + 28),
      cardShown = (lvN === 1 && !dailyMode && S === "play") || (dailyMode && dailyObjective);
    pill(12, 12, lw, 76);
    for (i = 0; i < hearts; i++) {
      heart(34 + i * 30, 38, 10, i < G.lives ? "#ff4d6d" : "rgba(255,255,255,.18)");
      if (i < G.lives) {
        x.fillStyle = "rgba(255,255,255,.55)";
        x.beginPath();
        x.arc(30 + i * 30, 32, 2.5, 0, PI2);
        x.fill();
      }
    }
    x.strokeStyle = "#ffd23f";
    x.lineWidth = 4;
    x.beginPath();
    x.ellipse(34, 68, 7, 10, 0, 0, PI2);
    x.stroke();
    x.fillStyle = "#fff";
    x.font = "700 22px Fredoka,sans-serif";
    x.textAlign = "left";
    x.fillText(G.rings + " / " + N, 52, 76);
    var cw = Math.min(250, Math.max(190, VW - 2 * (lw + 24)));
    cw = VW < 620 ? 190 : 230;
    var cx0 = VW < 620 ? Math.max(lw + 24, VW / 2 - cw / 2) : VW / 2 - cw / 2;
    pill(cx0, 12, cw, 62);
    x.textAlign = "center";
    x.font = "700 26px Fredoka,sans-serif";
    x.fillStyle = "#fff";
    x.fillText("Score " + G.score, cx0 + cw / 2, 44);
    x.font = "500 16px Fredoka,sans-serif";
    x.fillStyle = "#c9d4f5";
    x.fillText("Level " + lvN + " · " + Math.floor(G.t) + "s", cx0 + cw / 2, 65);
    var ps = [];
    if (G.sh > 0) ps.push("Shield " + Math.ceil(G.sh) + "s");
    if (G.pj > 0) ps.push("Double jump " + Math.ceil(G.pj) + "s");
    if (G.torchActive > 0) ps.push("Streetlight " + Math.ceil(G.torchActive) + "s");
    if (G.shieldActive > 0) ps.push("Shield " + Math.ceil(G.shieldActive) + "s");
    var chy = cardShown ? 176 : 100;
    x.font = "700 16px Fredoka,sans-serif";
    x.textAlign = "left";
    ps.forEach(function (s2, k) {
      var cwd = x.measureText(s2).width + 24;
      pill(12, chy + k * 34, cwd, 28);
      x.fillStyle = "#ffd23f";
      x.fillText(s2, 24, chy + k * 34 + 20);
    });
    if (lvN === 1 && !dailyMode && S === "play") {
      var hint =
        B.x < 360
          ? touchControls
            ? "Drag the joystick to roll."
            : "Press A/D or ←/→ to roll."
          : B.x < 920
            ? touchControls
              ? "Tap the jump button to leap."
              : "Press Space, W, or ↑ to jump."
            : B.x < 1400
              ? "Collect every ring to open the portal."
              : B.x < 2180
                ? touchControls
                  ? "Springs boost you. Flags save progress."
                  : "Springs launch you higher. Flags save progress."
                : G.rings < N
                  ? touchControls
                    ? "Missed a ring? Roll back to collect it."
                    : "Look back—you still need every ring."
                  : touchControls
                    ? "Portal open! Roll into it to finish."
                    : "Portal open! Reach it to finish.";
      drawInstructionCard(
        [hint],
        116,
        Math.max(1, Math.min(VW - 32, 540)),
        46,
        16,
      );
    }
    if (dailyMode && dailyObjective) {
      var objectiveText = dailyObjectiveStatus(),
        objectiveLines = touchControls
          ? [
              dailyObjective.title,
              objectiveText.slice(dailyObjective.title.length + 2),
            ]
          : [objectiveText];
      drawInstructionCard(
        objectiveLines,
        116,
        Math.max(1, Math.min(VW - 32, 540)),
        touchControls ? 58 : 46,
        touchControls ? 14 : 16,
      );
    }
    x.shadowBlur = 0;
    if (G.msg > 0) {
      x.textAlign = "center";
      x.font = "700 26px Fredoka,sans-serif";
      x.fillStyle = "#ffd23f";
      x.fillText(
        dailyMode
          ? "Complete the objective, then reach the portal for your Gift Box!"
          : "Collect all the rings to open the portal!",
        VW / 2,
        180,
        VW - 24,
      );
    }
    if (G.intro > 0) {
      var ibg = x.createLinearGradient(0, 240, 0, 400);
      ibg.addColorStop(0, "rgba(0,0,0,0)");
      ibg.addColorStop(0.3, "rgba(0,0,0,.5)");
      ibg.addColorStop(0.7, "rgba(0,0,0,.5)");
      ibg.addColorStop(1, "rgba(0,0,0,0)");
      x.globalAlpha = Math.min(1, G.intro);
      x.fillStyle = ibg;
      x.fillRect(0, 240, VW, 160);
      x.globalAlpha = Math.min(1, G.intro);
      x.textAlign = "center";
      x.fillStyle = "#fff";
      x.shadowColor = "rgba(0,0,0,.6)";
      x.shadowBlur = 12;
      var title = "Level " + lvN + ": " + t.n,
        titleSize = Math.min(56, Math.max(24, VW * 0.09));
      x.font = "700 " + titleSize + "px Fredoka,sans-serif";
      while (titleSize > 20 && x.measureText(title).width > VW - 32) {
        titleSize--;
        x.font = "700 " + titleSize + "px Fredoka,sans-serif";
      }
      x.fillText(title, VW / 2, 300, VW - 32);
      var tipSize = Math.min(24, Math.max(16, VW * 0.045));
      x.font = "500 " + tipSize + "px Fredoka,sans-serif";
      x.fillText(t.tip, VW / 2, 340, VW - 32);
      x.globalAlpha = 1;
      x.shadowBlur = 0;
    }
  }


  var last = performance.now(),
    lastStatsSave = last;
  function loop(n) {
    var dt = Math.min(0.033, (n - last) / 1000);
    last = n;
    if (S === "play") {
      for (var i = 0; i < 3; i++) phys(dt / 3);
      logic(dt);
      save.stats.playMs += dt * 1000;
      if (n - lastStatsSave > 15000) {
        lastStatsSave = n;
        persist();
      }
    } else if (S === "menu") {
      G.t += dt;
      cam = (cam + 40 * dt) % Math.max(1, Lw - VW);
    }
    music(dt);
    draw();
    requestAnimationFrame(loop);
  }
  function trackProfile() {
    var w = worldsCleared();
    return {
      name: save.playerName,
      worlds: w,
      stars: totalStars(),
      rings: save.stats.rings,
      kills: save.stats.kills,
      deaths: save.stats.deaths,
      wins: save.stats.wins,
      flawless: save.stats.flawless,
      boxes: save.stats.boxes,
      trophies: Object.keys(save.eco.trophies).length,
      journey: Object.keys(save.eco.journey).length,
      daily: dailiesDone(),
      balance: save.eco.balance,
      spent: save.stats.spent,
      streak: save.eco.loginStreak,
      best: save.stats.bestStreak,
      rank: rankIndex(w),
      owned: shopItems(),
    };
  }
  if (window.BRTrack) {
    window.BRTrack.setProfile(trackProfile);
    window.BRTrack.setPlaying(function () { return S === "play"; });
  }
  $("analytics-toggle").addEventListener("change", function (e) {
    if (window.BRTrack) window.BRTrack.setEnabled(e.target.checked);
  });
  menu();
  requestAnimationFrame(loop);
  initMobileEntry();

  function setK(k, v) {
    if (k === "a" || k === "ArrowLeft") keys.l = v;
    if (k === "d" || k === "ArrowRight") keys.r = v;
  }
  addEventListener("keydown", function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    setK(k, 1);
    if (k === " " || k === "w" || k === "ArrowUp") {
      if (S === "play" && !e.repeat) B.jb = 0.12;
      e.preventDefault();
    }
    if (k === "Escape" && !$("boxm").classList.contains("hid")) {
      e.preventDefault();
      closeGiftReveal();
      return;
    }
    if (k === "p" || k === "Escape") pause();
    if (k.indexOf("Arrow") === 0) e.preventDefault();
  });
  addEventListener("keyup", function (e) {
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    setK(k, 0);
    if (
      (k === " " || k === "w" || k === "ArrowUp") &&
      S === "play" &&
      B.vy < -220
    )
      B.vy *= 0.5;
  });
  function hold(id, on, off) {
    var b = $(id);
    b.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      ac();
      on();
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
      b.addEventListener(ev, off);
    });
  }
  var js = $("js"),
    jk = $("jk"),
    jid = null;
  function jmove(e) {
    var r = js.getBoundingClientRect(),
      dx = e.clientX - (r.left + r.width / 2),
      dy = e.clientY - (r.top + r.height / 2),
      d = Math.hypot(dx, dy),
      m = 48,
      k = d > m ? m / d : 1;
    jk.style.transition = "none";
    jk.style.transform = "translate(" + dx * k + "px," + dy * k + "px)";
    var a = (dx * k) / m;
    keys.ax = Math.abs(a) < 0.18 ? 0 : a;
  }
  function jend(e) {
    if (jid !== e.pointerId) return;
    jid = null;
    keys.ax = 0;
    jk.style.transition = "";
    jk.style.transform = "";
  }
  js.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    ac();
    jid = e.pointerId;
    js.setPointerCapture(e.pointerId);
    jmove(e);
  });
  js.addEventListener("pointermove", function (e) {
    if (jid === e.pointerId) jmove(e);
  });
  js.addEventListener("pointerup", jend);
  js.addEventListener("pointercancel", jend);
  hold(
    "tj",
    function () {
      $("tj").classList.add("press");
      if (S === "play") B.jb = 0.12;
    },
    function () {
      $("tj").classList.remove("press");
      if (S === "play" && B.vy < -220) B.vy *= 0.5;
    },
  );
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && S === "play") pause();
    if (document.hidden) {
      pauseMusic();
      persist();
    }
  });
})();

(function () {
  var dp = null,
    b = document.getElementById("inst");
  function openInstallModal() {
    var activeModal = document.querySelector(".modal:not(.hid)");
    if (!dp || (activeModal && activeModal.id !== "stm")) return;
    document.getElementById("installm").classList.remove("hid");
  }
  addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    dp = e;
    b.classList.remove("hid");
    openInstallModal();
  });
  b.addEventListener("click", function () {
    openInstallModal();
  });
  document.getElementById("install-later").addEventListener("click", function () {
    document.getElementById("installm").classList.add("hid");
  });
  document.getElementById("install-confirm").addEventListener("click", function () {
    if (!dp) return;
    var promptEvent = dp;
    dp = null;
    document.getElementById("installm").classList.add("hid");
    b.classList.add("hid");
    promptEvent.prompt();
  });
  addEventListener("appinstalled", function () {
    dp = null;
    document.getElementById("installm").classList.add("hid");
    b.classList.add("hid");
  });
})();
