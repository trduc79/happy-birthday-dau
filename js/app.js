// ─────────────────────────────────────────────────────────────────────────
//  Đậu's 2nd birthday — the story app.
//  Text comes from story.config.js, photos from media.manifest.js (BUILD.bat).
// ─────────────────────────────────────────────────────────────────────────
(function () {
  const S = window.STORY;
  const MEDIA = window.MEDIA;
  if (!S || !MEDIA) {
    document.body.innerHTML = '<p style="font:20px sans-serif;padding:40px">Missing ' + (!S ? "story.config.js" : "media.manifest.js — please run BUILD.bat first") + "</p>";
    return;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
    del(k) { try { localStorage.removeItem(k); } catch {} },
  };
  function h(spec, attrs, ...kids) {
    const [tag, ...cls] = spec.split(".");
    const el = document.createElement(tag || "div");
    if (cls.length) el.className = cls.join(" ");
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "style" && typeof v === "object") for (const [p, sv] of Object.entries(v)) el.style.setProperty(p, sv);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "k") el.dataset.k = v;
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) if (c != null) el.append(c);
    return el;
  }
  const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
  function setPath(o, p, v) {
    const ks = p.split("."); let x = o;
    for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null) x[ks[i]] = {}; x = x[ks[i]]; }
    x[ks[ks.length - 1]] = v;
  }
  const rand = seed => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };

  // ── Language ────────────────────────────────────────────────────────────
  let lang = store.get("dau-lang", S.defaultLanguage || "vi");
  const tx = v => (v == null ? "" : typeof v === "string" ? v : (v[lang] ?? v.vi ?? v.en ?? ""));
  const T = path => tx(getPath(S, path));

  // ── Media & chapters ────────────────────────────────────────────────────
  const byId = {};
  MEDIA.folders.forEach(f => f.items.forEach(i => { byId[i.id] = { ...i, folder: f.folder }; }));
  const hidden = new Set(S.hidden || []);
  const THEMES = ["newborn", "one", "two", "school"];
  S.chapters = S.chapters || [];
  // Moments may use photos from ANY folder; a photo already placed in some chapter is not repeated.
  const used = new Set(S.chapters.flatMap(c => (c.moments || []).flatMap(m => m.photos || [])));
  const chapters = MEDIA.folders.map((f, n) => {
    const leftovers = f.items.filter(i => !used.has(i.id) && !hidden.has(i.id));
    let ch = S.chapters.find(c => c.folder === f.folder);
    if (!ch) { // a new folder appeared in /media with photos not placed anywhere yet — give it a chapter
      if (!leftovers.length) return null;
      ch = { folder: f.folder, theme: THEMES[n % 3], title: { vi: f.folder, en: f.folder }, date: { vi: "", en: "" }, intro: { vi: "", en: "" }, moments: [] };
      S.chapters.push(ch);
    }
    ch.moments = ch.moments || [];
    leftovers.forEach(i => {
      used.add(i.id);
      ch.moments.push({ photos: [i.id], layout: i.type === "video" ? "video" : "single", caption: { vi: "", en: "" } });
    });
    return ch;
  }).filter(Boolean);

  // ── Saved on-page edits (from Edit mode) ───────────────────────────────
  const EDIT_KEY = "dau-birthday-edits-v1";
  let edits = store.get(EDIT_KEY, {});
  for (const [key, text] of Object.entries(edits)) {
    const [path, l] = key.split("|");
    const node = getPath(S, path);
    if (l && node && typeof node === "object") node[l] = text;
    else if (!l) setPath(S, path, text);
  }

  // ── Auto play settings ──────────────────────────────────────────────────
  const AUTO = Object.assign({ speed: 1.1, cakeWaitSeconds: 120, noMicWaitSeconds: 30, micSensitivity: 1, slideSeconds: 4, afterSlideshow: "loop" }, S.auto || {});
  // speed: bigger = faster. (Older config files used "pace", where bigger = slower.)
  if (S.auto?.speed == null && S.auto?.pace) AUTO.speed = 1 / S.auto.pace;
  const AUTO_DEFAULT = { speed: AUTO.speed, slideSeconds: AUTO.slideSeconds };
  // the sliders in the ⚙ menu remember their values in this browser
  AUTO.speed = store.get("dau-auto-speed", AUTO.speed);
  AUTO.slideSeconds = store.get("dau-slide-seconds", AUTO.slideSeconds);
  AUTO.pace = 1 / AUTO.speed;
  { // quick preview: index.html?pace=0.3 plays 3x faster; ?cakewait=10 waits 10 s at the cake
    const q = new URLSearchParams(location.search);
    if (q.has("pace")) AUTO.pace = Number(q.get("pace")) || AUTO.pace;
    if (q.has("speed")) { AUTO.speed = Number(q.get("speed")) || AUTO.speed; AUTO.pace = 1 / AUTO.speed; }
    if (q.has("slide")) AUTO.slideSeconds = Number(q.get("slide")) || AUTO.slideSeconds;
    if (q.has("lang") && ["vi", "en"].includes(q.get("lang"))) lang = q.get("lang");
    if (q.has("cakewait")) AUTO.cakeWaitSeconds = AUTO.noMicWaitSeconds = Number(q.get("cakewait")) || AUTO.cakeWaitSeconds;
    if (q.has("pace")) AUTO.slideSeconds = Math.max(1.5, AUTO.slideSeconds * AUTO.pace);
  }
  const UI_DEFAULT = { // used if an older story.config.js lacks these texts
    "ui.auto": { vi: "Tự chạy", en: "Auto" }, "ui.autoStart": { vi: "▶ Tự chạy từ đầu", en: "▶ Play it for me" },
    "ui.slideshow": { vi: "Trình chiếu ảnh", en: "Slideshow" }, "cake.listening": { vi: "🎤 Đang nghe… thổi thật mạnh nào!", en: "🎤 Listening… blow really hard!" },
    "slideshow.title": { vi: "Những khoảnh khắc của Đậu", en: "Đậu's little moments" },
  };
  for (const [p, v] of Object.entries(UI_DEFAULT)) if (getPath(S, p) == null) setPath(S, p, v);

  // Ask for the microphone when auto play starts (a real tap), so the cake can listen later
  // without a permission box popping up in the middle of the party.
  // Recording mode (used by scripts/export-video.mjs): index.html?record
  //   no buttons on screen, gift opens by itself, no microphone, candles blown after "cakewait" seconds,
  //   slideshow plays once and then sets window.__recordDone = true.
  const RECORD = new URLSearchParams(location.search).has("record");
  if (RECORD) { AUTO.noMicWaitSeconds = new URLSearchParams(location.search).has("cakewait") ? AUTO.noMicWaitSeconds : 6; document.body.classList.add("recording"); }
  let micAllowed = RECORD ? false : null; // null = not asked yet, true / false
  function preflightMic() {
    if (micAllowed !== null) return;
    if (!navigator.mediaDevices?.getUserMedia) { micAllowed = false; return; }
    micAllowed = "asking";
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(s => { micAllowed = true; s.getTracks().forEach(t => t.stop()); })
      .catch(() => { micAllowed = false; });
  }

  // ── Numbers ─────────────────────────────────────────────────────────────
  const days = Math.round((Date.parse(S.partyDate) - Date.parse(S.birthDate)) / 864e5) || 730;
  const numberValue = v => (v === "days" ? days : v === "hours" ? days * 24 : v);
  const fmt = n => (typeof n === "number" ? n.toLocaleString(lang === "vi" ? "vi-VN" : "en-US") : n);

  // ── Background floaties & bunting ───────────────────────────────────────
  const SVG = {
    star: c => `<svg viewBox="0 0 24 24"><path fill="${c}" d="M12 2.5l2.8 6.4 7 .7-5.3 4.7 1.6 6.9L12 17.6l-6.1 3.6 1.6-6.9L2.2 9.6l7-.7z"/></svg>`,
    heart: c => `<svg viewBox="0 0 24 24"><path fill="${c}" d="M12 21s-7.6-4.7-9.7-9.3C.8 8.4 3 4.8 6.7 4.8c2.2 0 3.7 1.3 5.3 3.2 1.6-1.9 3.1-3.2 5.3-3.2 3.7 0 5.9 3.6 4.4 6.9C19.6 16.3 12 21 12 21z"/></svg>`,
    cloud: c => `<svg viewBox="0 0 32 20"><path fill="${c}" d="M8 19h17a6 6 0 0 0 .6-12A8.5 8.5 0 0 0 9.4 5.5 7 7 0 0 0 8 19z"/></svg>`,
    moon: c => `<svg viewBox="0 0 24 24"><path fill="${c}" d="M20.5 14.6A8.6 8.6 0 1 1 9.4 3.5a7 7 0 0 0 11.1 11.1z"/></svg>`,
    balloon: c => `<svg viewBox="0 0 24 34"><ellipse cx="12" cy="10" rx="9" ry="10" fill="${c}"/><ellipse cx="8.5" cy="6.5" rx="2" ry="3" fill="#fff" opacity=".55"/><path d="M12 20l-2 2.4h4z" fill="${c}"/><path d="M12 22.4c2.5 3-2.5 5.5 0 11" stroke="#b9a3b5" stroke-width=".8" fill="none"/></svg>`,
    bubble: c => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="rgba(255,255,255,.25)" stroke="${c}" stroke-width="1.4"/><circle cx="8.5" cy="8.5" r="2.4" fill="#fff" opacity=".8"/></svg>`,
  };
  const THEME_DECO = {
    newborn: [["cloud", "#ffffff"], ["cloud", "#f3eeff"], ["star", "#ffe08a"], ["moon", "#ffe7a3"], ["heart", "#f7c6d6"], ["star", "#d8cbff"]],
    one: [["balloon", "#f7b9c8"], ["balloon", "#9ed9d2"], ["balloon", "#f4c86a"], ["heart", "#f7b9c8"], ["star", "#f4c86a"], ["bubble", "#9ed9d2"]],
    two: [["star", "#ffffff"], ["heart", "#f7b9c8"], ["star", "#f4c86a"], ["bubble", "#ffffff"], ["heart", "#ffffff"], ["cloud", "#ffffff"]],
    party: [["balloon", "#f7b9c8"], ["balloon", "#9ed9d2"], ["balloon", "#c9b6f2"], ["star", "#f4c86a"], ["heart", "#f7b9c8"], ["bubble", "#9ed9d2"]],
    school: [["star", "#ffd166"], ["balloon", "#8ecae6"], ["heart", "#ff9fb2"], ["bubble", "#8ecae6"], ["star", "#ff9f68"], ["cloud", "#ffffff"]],
    letter: [["heart", "#f7b9c8"], ["heart", "#ffd3df"], ["star", "#f4c86a"], ["bubble", "#f7b9c8"]],
  };
  const bg = $("#bg");
  const floaties = Array.from({ length: 18 }, (_, i) => {
    const r = rand(i + 3), size = 18 + r() * 46;
    const el = h("div.floaty", { style: { left: (r() * 96) + "%", width: size + "px", height: size + "px", "animation-duration": (16 + r() * 18) + "s",
      "animation-delay": (-r() * 30) + "s", "--sway": (r() * 80 - 40) + "px", "--rot": (r() * 60 - 30) + "deg" } });
    bg.append(el); return el;
  });
  let decoTheme = null;
  function setDeco(theme) {
    if (theme === decoTheme) return; decoTheme = theme;
    const set = THEME_DECO[theme] || THEME_DECO.party;
    floaties.forEach((el, i) => { const [shape, c] = set[i % set.length]; el.innerHTML = SVG[shape](c); });
  }
  function buildBunting() {
    const b = $(".bunting"); b.innerHTML = "";
    const W = innerWidth, n = Math.ceil(W / 52) + 2, colors = ["#f7b9c8", "#9ed9d2", "#f4c86a", "#c9b6f2", "#ffcfa8", "#ffffff"];
    b.append(h("div", {}));
    b.firstChild.outerHTML = `<svg style="position:absolute;inset:0;width:100%;height:100%" viewBox="0 0 ${W} 80" preserveAspectRatio="none"><path d="M0 4 Q ${W / 2} 44 ${W} 4" stroke="#c9a9bf" stroke-width="2" fill="none"/></svg>`;
    for (let i = 0; i < n; i++) {
      const x = i * 52 - 20, t = x / W, y = 4 + 40 * 2 * t * (1 - t) * 1; // follows the string's curve
      b.append(h("span", { style: { left: x + "px", top: (y - 1) + "px", background: colors[i % colors.length], "animation-delay": (i * -.3) + "s" } }));
    }
  }
  buildBunting(); addEventListener("resize", buildBunting);

  // ── Scene building ─────────────────────────────────────────────────────
  const stage = $("#stage");
  const scenes = [];
  const music = S.music || {};
  Music.setTracks(music.tracks); Music.setVolume(music.volume ?? .7);

  function textEl(spec, path, attrs = {}) { return h(spec, { k: path, ...attrs }); }
  function photoEl(item, i, seed) {
    const r = rand(seed);
    const rot = (r() * 10 - 5).toFixed(1) + "deg";
    const media = item.type === "video"
      ? h("video", { src: item.src, poster: item.poster, muted: true, loop: true, playsinline: true, autoplay: true })
      : h("img", { src: item.src, alt: "", loading: "lazy", draggable: "false" });
    if (item.type === "video") media.muted = true;
    return h("div.polaroid", {
      style: { "--ar": `${item.w} / ${item.h}`, "--arn": (item.w / item.h).toFixed(4), "--rot": rot, "--d": (.2 + i * .25) + "s", "--tape": (r() * 8 - 4) + "deg",
        "--kx": (r() * 6 - 3) + "%", "--ky": (r() * 6 - 3) + "%" },
      onclick(e) { if (editing) return; const p = e.currentTarget; p.classList.remove("wiggle"); void p.offsetWidth; p.classList.add("wiggle"); FX.sparkleAt(p); SFX.sparkle(); },
    }, h("div.ph", {}, media));
  }
  function addScene(o) {
    const el = h("section.scene" + (o.cls ? "." + o.cls : ""), {}, o.content);
    stage.append(el);
    scenes.push({ ...o, el });
  }

  // Hello
  const helloPhoto = byId[S.hello?.photo] || Object.values(byId).filter(i => i.type === "photo").pop();
  addScene({
    type: "hello", theme: "party", music: music.intro, marker: "🎁", dur: 9,
    content: h("div.hello", {},
      h("div.text", {},
        textEl("span.kicker.pop-in", "hello.kicker"),
        textEl("h1.headline.wave.rise-in", "hello.title", { "data-split": 1, style: { "--d": ".15s" } }),
        textEl("p.sub.rise-in", "hello.subtitle", { style: { "--d": ".35s" } }),
        textEl("button.pill-btn.pop-in", "hello.button", { style: { "--d": ".7s" }, onclick: () => !editing && next() })),
      h("div.photo-bubble.pop-in", { style: { "--d": ".3s" } },
        h("div.ring", {}, helloPhoto ? h("img", { src: helloPhoto.src, alt: "" }) : null),
        h("div.big-two", { text: "2" }))),
  });

  // Chapters
  const ICON = { newborn: "🌙", one: "👣", two: "🎀", school: "🎒" };
  const DECO = { newborn: ["☁️", "🌙", "⭐", "🍼", "💤"], one: ["🎈", "🧁", "🌈", "👣", "🎂"], two: ["🎀", "⭐", "💖", "🦄", "🌸"], school: ["✏️", "🍎", "📚", "🖍️", "⭐"] };
  chapters.forEach((ch, ci) => {
    const base = `chapters.${S.chapters.indexOf(ch)}`;
    const theme = ch.theme || THEMES[ci % 3];
    addScene({
      type: "cover", theme, music: ch.music, marker: ICON[theme] || "⭐", dur: 7,
      content: h("div.cover", {},
        h("div.icon.pop-in", { text: ICON[theme] || "⭐" }),
        h("div", {}, h("span.kicker.pop-in", { style: { "--d": ".2s" } }, textEl("span", "ui.chapter"), " " + (ci + 1))),
        textEl("h1.headline.rise-in", `${base}.title`, { style: { "--d": ".3s" } }),
        textEl("div.date.rise-in", `${base}.date`, { style: { "--d": ".5s" } }),
        textEl("p.sub.rise-in", `${base}.intro`, { style: { "--d": ".7s" } })),
    });
    ch.moments.forEach((m, mi) => {
      const items = (m.photos || []).map(id => byId[id]).filter(Boolean);
      if (!items.length) return;
      const path = `${base}.moments.${mi}.caption`;
      const deco = (DECO[theme] || DECO.two)[mi % 5];
      const caption = h("div.caption-card.rise-in", { style: { "--d": ".6s" } },
        textEl("span.chapter-tag", `${base}.title`), textEl("p", path), h("span.deco", { text: deco }));
      if (m.layout === "video" || (items.length === 1 && items[0].type === "video")) {
        const v = items.find(i => i.type === "video") || items[0];
        const video = h("video", { src: v.src, poster: v.poster, playsinline: true, preload: "metadata" });
        const frame = h("div.video-frame", { style: { "--ar": `${v.w} / ${v.h}` } }, video,
          h("button.play-again", { text: "↻", "aria-label": "Play again", onclick: () => playVideo() }),
          h("div.footsteps", {}, Array.from({ length: 8 }, (_, k) => h("span", { text: "👣", style: { left: (k * 13) + "%", top: (k % 2 ? 0 : 14) + "px", "--i": k, transform: `rotate(${k % 2 ? 12 : -12}deg)` } }))));
        function playVideo() {
          frame.classList.remove("ended"); video.currentTime = 0; video.muted = false; Music.attachMedia(video);
          video.play().catch(() => { video.muted = true; video.play().catch(() => {}); });
          if (v.hasAudio) Music.duck(true);
        }
        video.addEventListener("ended", () => { frame.classList.add("ended"); Music.duck(false); if (tv) tvTimer = setTimeout(next, 2500); });
        video.addEventListener("click", () => { if (video.paused) playVideo(); });
        addScene({
          type: "video", theme, music: ch.music, dur: null, content: h("div.moment", {}, frame, caption),
          enter: () => setTimeout(playVideo, 700), leave: () => { video.pause(); Music.duck(false); },
        });
      } else {
        const layout = m.layout || (items.length === 1 ? "single" : items.length === 2 ? "pair" : "collage");
        addScene({
          type: "moment", theme, music: ch.music, dur: 8 + (items.length - 1) * 2,
          content: h("div.moment", {}, h(`div.photos.${layout}${layout === "pair" && items.every(it => it.w > it.h) ? ".stack" : ""}`, {}, items.map((it, k) => photoEl(it, k, ci * 31 + mi * 7 + k))), caption),
          enter(sc) { $$("video", sc.el).forEach(v => v.play().catch(() => {})); },
        });
      }
    });
  });

  // Numbers
  const nums = (S.numbers?.items || []);
  if (S.numbers && S.numbers.show !== false && nums.length) addScene({
    type: "numbers", theme: "party", music: music.numbers, marker: "✨", dur: 10,
    content: h("div.numbers", {},
      textEl("h1.headline.rise-in", "numbers.title"),
      h("div.num-grid", {}, nums.map((it, i) => h("div.num-card.pop-in", { style: { "--i": i, "--d": (.3 + i * .18) + "s" } },
        h("div.n", { "data-v": it.value }), textEl("div.l", `numbers.items.${i}.label`))))),
    enter(sc) {
      $$(".n", sc.el).forEach((el, i) => {
        const v = numberValue(el.dataset.v), num = Number(v);
        if (isNaN(num)) { el.textContent = v; return; }
        const t0 = performance.now() + 300 + i * 180, dur = 1800;
        (function step(now) {
          const k = Math.max(0, Math.min(1, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
          el.textContent = fmt(Math.round(num * e));
          if (k < 1 && current?.type === "numbers") requestAnimationFrame(step);
        })(performance.now());
      });
    },
  });

  // Balloon game
  const allPhotos = Object.values(byId).filter(i => i.type === "photo" && !hidden.has(i.id));
  const game = (() => {
    const wrap = h("div.game", {});
    const scoreN = h("span", { text: "0" });
    const head = h("div.game-head", {}, textEl("h1.headline.rise-in", "game.title"), textEl("p.sub.rise-in", "game.hint", { style: { "--d": ".3s" } }));
    const score = h("div.score", {}, scoreN, textEl("small", "game.score"));
    wrap.append(head, score);
    let balloons = [], raf, spawnT, autoT, count = 0, photoIdx = 0;
    const COLORS = ["#f7b9c8", "#9ed9d2", "#f4c86a", "#c9b6f2", "#ffcfa8", "#bfe3f7", "#e9799a", "#6cc9bf"];
    function spawn() {
      if (balloons.length >= 9) return;
      const unit = Math.min(innerWidth, innerHeight) / 760;
      const bw = (95 + Math.random() * 45) * Math.max(.7, Math.min(1.5, unit));
      const withPhoto = allPhotos.length && Math.random() < .45;
      const c = COLORS[Math.floor(Math.random() * COLORS.length)];
      const el = h("div.balloon", { style: { "--bw": bw + "px", "--c": c } },
        h("div.b", {}, withPhoto ? h("img", { src: allPhotos[photoIdx++ % allPhotos.length].thumb, alt: "" }) : null), h("div.str", {}));
      const b = { el, x: Math.random() * (innerWidth - bw - 40) + 20, y: innerHeight + 40, v: (.7 + Math.random() * .8) * Math.max(.8, innerHeight / 800),
        sway: 15 + Math.random() * 25, ph: Math.random() * 6, c, photo: withPhoto ? el.querySelector("img").src : null, bw };
      el.addEventListener("pointerdown", e => { e.stopPropagation(); if (!editing) pop(b); });
      wrap.append(el); balloons.push(b);
    }
    function pop(b) {
      if (b.popped) return; b.popped = true;
      const r = b.el.getBoundingClientRect();
      FX.burst(r.left + r.width / 2, r.top + r.height / 2, 40, [b.c, "#ffffff", "#f4c86a"]);
      SFX.pop(); setTimeout(() => SFX.chime(count % 9), 90);
      b.el.remove(); balloons = balloons.filter(x => x !== b);
      scoreN.textContent = ++count;
      if (b.photo) {
        const p = h("img.pop-photo", { src: b.photo, style: { left: Math.min(Math.max(r.left + r.width / 2, 180), innerWidth - 180) + "px", top: Math.min(Math.max(r.top + r.height / 2, 220), innerHeight - 160) + "px" } });
        wrap.append(p); setTimeout(() => p.remove(), 2500);
      }
    }
    function tick(t) {
      for (const b of balloons) {
        b.y -= b.v;
        b.el.style.transform = `translate3d(${b.x + Math.sin(t / 900 + b.ph) * b.sway}px, ${b.y}px, 0) rotate(${Math.sin(t / 1100 + b.ph) * 6}deg)`;
        if (b.y < -b.bw * 2.6) { b.el.remove(); b.gone = true; }
      }
      balloons = balloons.filter(b => !b.gone);
      raf = requestAnimationFrame(tick);
    }
    return {
      el: wrap,
      start() {
        count = 0; scoreN.textContent = "0";
        for (let i = 0; i < 4; i++) setTimeout(spawn, i * 350);
        spawnT = setInterval(spawn, 850); raf = requestAnimationFrame(tick);
        if (tv) autoT = setInterval(() => { const b = balloons.find(b => b.y < innerHeight * .7 && b.y > 80); if (b) pop(b); }, 1300);
      },
      stop() { clearInterval(spawnT); clearInterval(autoT); cancelAnimationFrame(raf); balloons.forEach(b => b.el.remove()); balloons = []; },
    };
  })();
  addScene({ type: "game", theme: "party", music: music.game, marker: "🎈", dur: 15, content: game.el, enter: () => game.start(), leave: () => game.stop() });

  // Cake
  const cake = (() => {
    const candles = [0, 1].map(i => h("div.candle", { style: { "--i": i } }, h("div.flame", {}),
      h("span.smoke", { style: { "--sx": "-1em", "--i": 0 } }), h("span.smoke", { style: { "--sx": "1.2em", "--i": 1 } }), h("span.smoke", { style: { "--sx": ".2em", "--i": 2 } })));
    const tier = (cls, extra) => h(`div.tier.${cls}`, {}, h("div.drip", {}), h("div.dots", {}), extra);
    const micBtn = textEl("button.pill-btn.mint.small", "cake.micButton", { onclick: () => !editing && startMic() });
    const relight = textEl("button.pill-btn.small", "cake.relight", { style: { display: "none" }, onclick: () => !editing && reset() });
    const sceneEl = h("div.cake-scene", { style: { display: "flex", "flex-direction": "column", "align-items": "center", width: "100%", height: "100%", "justify-content": "center", position: "relative" } },
      h("div.before.rise-in", {}, textEl("h1.headline", "cake.title"), textEl("p.sub", "cake.hint")),
      h("div.cake-wrap", {}, h("div.cake", {}, h("div.plate", {}), tier("t1", textEl("div.name", "names.short")), tier("t2"), h("div.candles", {}, candles))),
      h("div.cake-actions", {}, micBtn, relight),
      h("div.wish", {}, textEl("h1.headline.wave", "cake.wish", { "data-split": 1 }), textEl("p.sub", "cake.wishSub")));
    let blown = false, autoT, mic;
    candles.forEach(c => c.addEventListener("pointerdown", e => { e.stopPropagation(); if (editing) return; blowOne(c); }));
    function blowOne(c) {
      if (c.classList.contains("out")) return;
      c.classList.add("out"); SFX.blowout();
      if (candles.every(x => x.classList.contains("out"))) celebrate();
    }
    const candlesBox = sceneEl.querySelector(".candles");
    function blowAll() { candles.forEach((c, i) => setTimeout(() => blowOne(c), i * 150)); }
    function celebrate() {
      if (blown) return; blown = true; stopMic(); clearTimeout(autoT);
      micBtn.style.display = "none";
      setTimeout(() => {
        sceneEl.classList.add("blown"); Music.duck(true); SFX.fanfare(); FX.cannons(); FX.rain(4500);
        setTimeout(() => { Music.duck(false); if (!lockedTrack && music.cakeAfter) Music.play(music.cakeAfter); }, 2600);
        setTimeout(() => { relight.style.display = ""; }, 2500);
        if (tv) { clearTimeout(tvTimer); tvTimer = setTimeout(next, 11000 * AUTO.pace); startAutoBar(11000 * AUTO.pace); }
      }, 500);
    }
    // Listens for a "blow": loud AND noisy (breath is a hiss, singing and music are tones).
    async function startMic() {
      if (mic) return true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
        if (current?.type !== "cake" || blown) { stream.getTracks().forEach(t => t.stop()); return true; }
        Music.unlock();
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .3;
        ac.createMediaStreamSource(stream).connect(an);
        const data = new Uint8Array(an.frequencyBinCount);
        let loud = 0; const t0 = performance.now();
        const threshold = 135 / Math.max(.3, AUTO.micSensitivity);
        mic = { stream, ac, on: true };
        micBtn.textContent = T("cake.listening"); micBtn.classList.add("listening");
        (function listen() {
          if (!mic?.on) return;
          an.getByteFrequencyData(data);
          let sum = 0, logSum = 0; const lo = 1, hi = 60;
          for (let i = lo; i < hi; i++) { const a = Math.pow(10, (data[i] / 255 * 70 - 100) / 20); sum += a; logSum += Math.log(a + 1e-9); }
          const n = hi - lo, flat = Math.exp(logSum / n) / (sum / n); // 1 = pure noise, ~0 = pure tone
          let level = 0; for (let i = 1; i < 40; i++) level += data[i]; level /= 39;
          const k = Math.max(0, Math.min(1, (level - threshold * .6) / (threshold * .4)));
          candlesBox.style.setProperty("--blow", (k * (flat > .18 ? 1 : .4)).toFixed(2)); // flames lean while she blows
          const blowing = level > threshold && flat > .18 && performance.now() - t0 > 1200;
          loud = blowing ? loud + 1 : Math.max(0, loud - 2);
          if (loud > 14) { candlesBox.style.setProperty("--blow", 0); blowAll(); return; }
          requestAnimationFrame(listen);
        })();
        return true;
      } catch {
        micAllowed = false;
        toast(lang === "vi" ? "Không mở được micro, hãy chạm vào nến nhé!" : "Couldn't open the mic, tap the candles instead!");
        return false;
      }
    }
    function stopMic() {
      if (mic) { mic.on = false; mic.stream.getTracks().forEach(t => t.stop()); mic.ac.close(); mic = null; }
      micBtn.textContent = T("cake.micButton"); micBtn.classList.remove("listening"); candlesBox.style.setProperty("--blow", 0);
    }
    function reset() {
      blown = false; sceneEl.classList.remove("blown"); candles.forEach(c => c.classList.remove("out"));
      relight.style.display = "none"; micBtn.style.display = ""; SFX.sparkle();
    }
    return {
      el: sceneEl,
      enter() {
        reset();
        if (!tv) return;
        // Auto play: sing "Happy Birthday", listen for the blow, give up after cakeWaitSeconds
        autoT = setTimeout(blowAll, AUTO.cakeWaitSeconds * 1000); startAutoBar(AUTO.cakeWaitSeconds * 1000, true);
        const noMic = () => {
          if (blown || current?.type !== "cake") return;
          clearTimeout(autoT); autoT = setTimeout(blowAll, AUTO.noMicWaitSeconds * 1000); startAutoBar(AUTO.noMicWaitSeconds * 1000, true);
        };
        if (micAllowed === false) noMic();
        else setTimeout(() => startMic().then(ok => { if (!ok) noMic(); }), 1500);
      },
      leave() { clearTimeout(autoT); stopMic(); },
    };
  })();
  addScene({ type: "cake", theme: "party", bunting: true, music: music.cake, marker: "🎂", dur: null, content: cake.el, enter: cake.enter, leave: cake.leave });

  // Letter
  const letter = (() => {
    const L = S.letter || {};
    const env = h("div.envelope", {}, h("div.back", {}), h("div.paper", {}), h("div.front", {}), h("div.flap", {}), h("div.seal", { text: "💌" }), textEl("div.label", "letter.envelope"));
    const wrapEnv = h("div.envelope-wrap", {}, env, textEl("div.tap-hint", "letter.tap"));
    const card = h("div.letter-card", {},
      textEl("p.greet", "letter.greeting"),
      (L.paragraphs || []).map((_, i) => textEl("p", `letter.paragraphs.${i}`, { style: { "--i": i } })),
      h("div.sign", {}, textEl("span", "letter.signoff"), textEl("b", "letter.signature")));
    const el = h("div.letter-scene", { style: { display: "flex", "align-items": "center", "justify-content": "center", width: "100%", height: "100%" } }, wrapEnv, card);
    let t1, t2, scrollRaf;
    function open() {
      if (el.classList.contains("open")) return;
      el.classList.add("open"); SFX.whoosh(); SFX.sparkle();
      t1 = setTimeout(() => { el.classList.add("read"); FX.rain(1500); if (tv) autoScroll(); }, 1500);
    }
    // in auto play, a long letter (on phones) scrolls slowly so it can be read without touching
    function autoScroll() {
      const max = card.scrollHeight - card.clientHeight; if (max <= 4) return;
      const start = performance.now() + 6000, dur = Math.max(8000, 32000 * AUTO.pace - 14000);
      (function step(now) {
        if (!tv || current?.type !== "letter") return;
        card.scrollTop = max * Math.max(0, Math.min(1, (now - start) / dur));
        if (now - start < dur) scrollRaf = requestAnimationFrame(step);
      })(performance.now());
    }
    env.addEventListener("click", () => !editing && open());
    return {
      el, open,
      enter() { el.classList.remove("open", "read"); card.scrollTop = 0; if (tv) t2 = setTimeout(open, 2500); if (editing) el.classList.add("open", "read"); },
      leave() { clearTimeout(t1); clearTimeout(t2); cancelAnimationFrame(scrollRaf); },
    };
  })();
  addScene({ type: "letter", theme: "letter", music: music.letter, marker: "💌", dur: 32, content: letter.el, enter: letter.enter, leave: letter.leave });

  // End
  const end = (() => {
    const orbit = h("div.orbit", {});
    const step = Math.max(1, allPhotos.length / 16); // up to 16 photos, spread across all ages
    const pics = Array.from({ length: Math.min(16, allPhotos.length) }, (_, i) => allPhotos[Math.floor(i * step)]).map(p => h("img", { src: p.thumb, alt: "" }));
    orbit.append(...pics);
    const el = h("div.end", {}, orbit, h("div.center", {},
      h("div.heart.pop-in", { text: "💖" }),
      textEl("h1.headline.wave.rise-in", "end.title", { "data-split": 1, style: { "--d": ".2s" } }),
      textEl("p.sub.rise-in", "end.subtitle", { style: { "--d": ".4s" } }),
      h("div.actions.rise-in", { style: { "--d": ".7s" } },
        textEl("button.pill-btn", "ui.replay", { onclick: () => !editing && go(0) }),
        textEl("button.pill-btn.mint", "ui.slideshow", { onclick: () => !editing && go(scenes.findIndex(s => s.type === "slideshow")) }),
        textEl("button.pill-btn.mint", "ui.album", { onclick: () => !editing && openAlbum() }))));
    let raf;
    function spin(t) {
      const n = pics.length, rx = Math.min(innerWidth * .42, 620), ry = innerHeight * .36;
      pics.forEach((p, i) => {
        const a = t / 9000 + (i / n) * Math.PI * 2, depth = (Math.sin(a) + 1) / 2;
        p.style.transform = `translate(-50%,-50%) translate(${Math.cos(a) * rx}px, ${Math.sin(a) * ry}px) scale(${.7 + depth * .45})`;
        p.style.zIndex = Math.round(depth * 10); p.style.opacity = .55 + depth * .45;
      });
      raf = requestAnimationFrame(spin);
    }
    return {
      el,
      enter() { raf = requestAnimationFrame(spin); setTimeout(() => { FX.cannons(); SFX.sparkle(); }, 600); },
      leave() { cancelAnimationFrame(raf); },
    };
  })();
  addScene({ type: "end", theme: "party", music: music.end, marker: "💖", dur: 14, content: end.el, enter: end.enter, leave: end.leave });

  // Slideshow — every photo, oldest first. Uses the capture date when photos have one;
  // otherwise chapter order (folders) and the order of moments in story.config.js.
  const slideshow = (() => {
    const list = [];
    chapters.forEach(ch => {
      const items = [];
      ch.moments.forEach(m => (m.photos || []).forEach(id => { const it = byId[id]; if (it && it.type === "photo" && !hidden.has(id) && !items.includes(it)) items.push(it); }));
      if (items.length && items.every(i => i.date)) items.sort((a, b) => a.date.localeCompare(b.date));
      items.forEach(it => list.push({ it, ch }));
    });
    const fmtDate = d => { const [y, m, dd] = d.slice(0, 10).split("-"); return `${dd} · ${m} · ${y}`; };
    const slides = [0, 1].map(() => h("div.ss-slide", {}, h("div.ss-bg", {}), h("img.ss-img", { alt: "" })));
    const label = h("div.ss-label", {}, h("b", {}), h("span", {}));
    const count = h("div.ss-count", {});
    const title = h("div.ss-title", {}, textEl("h1.headline", "slideshow.title"));
    const el = h("div.slideshow", {}, slides, title, label, count);
    let n = 0, front = 0, timer;
    function show(k) {
      if (!list.length) return;
      n = (k + list.length) % list.length;
      const { it, ch } = list[n], s = slides[front = 1 - front], other = slides[1 - front];
      s.querySelector(".ss-bg").style.backgroundImage = `url("${it.thumb}")`;
      const img = s.querySelector(".ss-img"); img.src = it.src;
      img.style.setProperty("--kx", (n % 2 ? 2 : -2) + "%"); img.style.setProperty("--ky", (n % 3 ? -1.5 : 1.5) + "%");
      s.classList.remove("on"); void s.offsetWidth; s.classList.add("on"); other.classList.remove("on");
      label.querySelector("b").textContent = tx(ch.title);
      label.querySelector("span").textContent = it.date ? fmtDate(it.date) : tx(ch.date);
      label.classList.remove("in"); void label.offsetWidth; label.classList.add("in");
      count.textContent = `${n + 1} / ${list.length}`;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (n === list.length - 1 && RECORD) { window.__recordDone = true; return; }
        if (n === list.length - 1 && tv && AUTO.afterSlideshow === "restart") return go(0);
        show(n + 1);
      }, AUTO.slideSeconds * 1000);
    }
    el.addEventListener("click", e => { if (editing || e.target.closest("button")) return; show(n + 1); }); // tap = next photo
    return {
      el,
      enter() { title.classList.remove("gone"); setTimeout(() => title.classList.add("gone"), 3500); show(0); },
      leave() { clearTimeout(timer); },
    };
  })();
  addScene({ type: "slideshow", cls: "full", theme: "party", music: music.slideshow || music.end, marker: "🖼️", dur: null, content: slideshow.el, enter: slideshow.enter, leave: slideshow.leave });

  // ── Text binding ────────────────────────────────────────────────────────
  function splitLetters(el, s) { // letters bounce one by one, words never break apart
    el.textContent = ""; let i = 0;
    s.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.append(" "); i++; return; }
      el.append(h("span.word", {}, [...part].map(ch => h("span", { text: ch, style: { "--i": i++ } }))));
    });
  }
  function applyLang() {
    $$("[data-k]").forEach(el => {
      if (el === document.activeElement && editing) return;
      const s = T(el.dataset.k);
      if (el.dataset.split && !editing) splitLetters(el, s); else el.textContent = s;
    });
    $$(".lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === lang));
    document.documentElement.lang = lang;
    document.title = T("hello.title") || "Happy birthday";
    $$(".nav-btn.prev").forEach(b => b.setAttribute("aria-label", T("ui.back")));
    $$(".nav-btn.next").forEach(b => b.setAttribute("aria-label", T("ui.next")));
    buildMenu(); updateAutoBtn();
    if (current?.type === "numbers") current.enter(current);
    $("#edit-lang") && ($("#edit-lang").textContent = lang.toUpperCase());
  }
  function setLang(l) { lang = l; store.set("dau-lang", l); applyLang(); }

  // ── Navigation ──────────────────────────────────────────────────────────
  let idx = -1, current = null, tv = false, tvTimer, nudgeTimer, lockedTrack = null;
  const progress = $(".progress"), fill = $(".progress .fill");
  // markers are evenly spaced; the fill moves smoothly between them
  const marks = scenes.map((sc, i) => (sc.marker ? i : -1)).filter(i => i >= 0);
  marks.forEach((i, k) => {
    const m = h("button.mark", { text: scenes[i].marker, style: { left: (k / (marks.length - 1) * 100) + "%" }, onclick: () => go(i) });
    scenes[i].markEl = m; $(".progress .track").append(m);
  });
  function progressAt(i) {
    let k = 0; while (k < marks.length - 1 && marks[k + 1] <= i) k++;
    const span = k < marks.length - 1 ? marks[k + 1] - marks[k] : 1;
    return Math.min(1, (k + (i - marks[k]) / span) / (marks.length - 1));
  }

  function go(i) {
    i = Math.max(0, Math.min(scenes.length - 1, i));
    if (i === idx) return;
    const prev = current;
    if (prev) {
      prev.leave?.(prev);
      prev.el.classList.remove("active"); prev.el.classList.add("leaving");
      setTimeout(() => prev.el.classList.remove("leaving"), 900);
    }
    idx = i; current = scenes[i];
    current.el.classList.add("active");
    document.body.dataset.theme = current.theme; document.body.dataset.scene = current.type; document.body.dataset.bunting = current.bunting ? "1" : "0";
    setDeco(current.theme);
    if (!lockedTrack) Music.play(current.music || music.intro);
    current.enter?.(current);
    fill.style.width = (progressAt(i) * 100) + "%";
    let lastMark = null; scenes.forEach((s, k) => { if (s.markEl && k <= i) lastMark = s.markEl; s.markEl?.classList.remove("on"); });
    lastMark?.classList.add("on");
    $(".nav-btn.prev").classList.toggle("hidden", i === 0);
    $(".nav-btn.next").classList.toggle("hidden", i === scenes.length - 1);
    try { history.replaceState(null, "", "#" + i); } catch {}
    scheduleTv(); scheduleNudge();
  }
  const next = () => go(idx + 1), prev = () => go(idx - 1);

  function scheduleTv() {
    clearTimeout(tvTimer); startAutoBar(0);
    if (!tv || !current) return;
    if (current.dur) {
      const ms = current.dur * 1000 * AUTO.pace;
      tvTimer = setTimeout(() => (idx === scenes.length - 1 ? go(0) : next()), ms);
      startAutoBar(ms);
    }
  }
  // thin line at the top of the screen showing when auto play moves on
  function startAutoBar(ms, waiting) {
    const bar = $(".auto-timer i"); if (!bar) return;
    bar.style.transition = "none"; bar.style.width = "0%";
    $(".auto-timer").classList.toggle("waiting", !!waiting);
    if (!ms || !tv) return;
    void bar.offsetWidth; bar.style.transition = `width ${ms}ms linear`; bar.style.width = "100%";
  }
  function scheduleNudge() {
    clearTimeout(nudgeTimer); $(".nav-btn.next").classList.remove("nudge");
    if (tv || editing) return;
    nudgeTimer = setTimeout(() => $(".nav-btn.next").classList.add("nudge"), current?.type === "game" ? 25000 : 9000);
  }
  function setTv(on) {
    tv = on; document.body.classList.toggle("tv", on);
    if (on) { if (editing) toggleEdit(false); toast(lang === "vi" ? "▶ Tự chạy: BẬT" : "▶ Auto play: ON"); }
    else { document.body.classList.remove("idle"); toast(lang === "vi" ? "⏸ Tự chạy: TẮT" : "⏸ Auto play: OFF"); }
    updateAutoBtn();
    // re-enter the scene so games/cake pick up the auto behaviour
    if (current) { current.leave?.(current); current.enter?.(current); }
    scheduleTv(); scheduleNudge(); buildMenu();
  }

  // ── Controls ────────────────────────────────────────────────────────────
  const autoBtn = $("#btn-auto");
  function updateAutoBtn() {
    autoBtn.classList.toggle("on", tv);
    autoBtn.querySelector(".ic").textContent = tv ? "⏸" : "▶";
    autoBtn.querySelector(".lbl").textContent = T("ui.auto");
  }
  autoBtn.addEventListener("click", () => { Music.unlock(); if (!tv) preflightMic(); if (!giftOpen) { setTv(true); openGift(); } else setTv(!tv); });
  $(".nav-btn.prev").addEventListener("click", () => prev());
  $(".nav-btn.next").addEventListener("click", () => next());
  $$(".lang button").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
  const muteBtn = $("#btn-mute");
  function setMute(m) { Music.setMuted(m); muteBtn.textContent = m ? "🔇" : "🎵"; muteBtn.classList.toggle("off", m); buildMenu(); }
  muteBtn.addEventListener("click", () => setMute(!Music.muted));
  function toggleFs() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  $("#btn-fs").addEventListener("click", toggleFs);
  const menu = $("#menu");
  $("#btn-menu").addEventListener("click", e => { e.stopPropagation(); menu.classList.toggle("show"); });
  document.addEventListener("pointerdown", e => { if (!menu.contains(e.target) && e.target.id !== "btn-menu") menu.classList.remove("show"); });

  function slider(label, min, max, step, value, fmtV, onChange, ends) {
    const out = h("b", { text: fmtV(value) });
    const input = h("input", { type: "range", min, max, step, value });
    input.addEventListener("input", () => { const v = Number(input.value); out.textContent = fmtV(v); onChange(v); });
    return h("div.slider", {}, h("div.slider-head", {}, h("span", { text: label }), out), input,
      h("div.slider-ends", {}, h("span", { text: ends[0] }), h("span", { text: ends[1] })));
  }
  function buildMenu() {
    menu.innerHTML = "";
    menu.append(h("h4", { text: "🎵 " + T("ui.music") }));
    const auto = h("button", { text: (lang === "vi" ? "✨ Theo câu chuyện" : "✨ Follow the story"), class: !lockedTrack && !Music.muted ? "on" : "",
      onclick: () => { lockedTrack = null; if (Music.muted) setMute(false); Music.play(current?.music); buildMenu(); } });
    menu.append(auto);
    (music.tracks || []).forEach(t => menu.append(h("button", { text: "♪ " + tx(t.title), class: lockedTrack === t.id && !Music.muted ? "on" : "",
      onclick: () => { lockedTrack = t.id; if (Music.muted) setMute(false); Music.play(t.id); buildMenu(); } })));
    menu.append(h("button", { text: "🔇 " + T("ui.musicOff"), class: Music.muted ? "on" : "", onclick: () => setMute(!Music.muted) }));
    menu.append(h("hr"));
    menu.append(slider("⏱ " + T("ui.speed"), 0.5, 3, 0.1, AUTO.speed, v => "×" + v.toFixed(1), v => {
      AUTO.speed = v; AUTO.pace = 1 / v; store.set("dau-auto-speed", v); scheduleTv(); // restart the current step's timer at the new speed
    }, [T("ui.slow"), T("ui.fast")]));
    menu.append(slider("🖼️ " + T("ui.slideSpeed"), 2, 10, 0.5, AUTO.slideSeconds, v => v + (lang === "vi" ? " giây" : " s"), v => {
      AUTO.slideSeconds = v; store.set("dau-slide-seconds", v);
    }, [T("ui.fast"), T("ui.slow")]));
    menu.append(h("button.small", { text: "↺ " + T("ui.reset"), onclick: () => {
      store.del("dau-auto-speed"); store.del("dau-slide-seconds");
      AUTO.speed = AUTO_DEFAULT.speed; AUTO.pace = 1 / AUTO.speed; AUTO.slideSeconds = AUTO_DEFAULT.slideSeconds; scheduleTv(); buildMenu();
    } }));
    menu.append(h("hr"));
    menu.append(h("button", { text: (tv ? "⏸ " : "▶ ") + T("ui.auto"), class: tv ? "on" : "", onclick: () => { setTv(!tv); menu.classList.remove("show"); } }));
    menu.append(h("button", { text: "🖼️ " + T("ui.slideshow"), onclick: () => { if (!giftOpen) openGift(); go(scenes.findIndex(s => s.type === "slideshow")); menu.classList.remove("show"); } }));
    menu.append(h("button", { text: "⛶ " + T("ui.fullscreen"), onclick: () => { toggleFs(); menu.classList.remove("show"); } }));
    menu.append(h("button", { text: "🖼️ " + T("ui.album"), onclick: () => { openAlbum(); menu.classList.remove("show"); } }));
    menu.append(h("button", { text: "✏️ " + T("ui.editText"), class: editing ? "on" : "", onclick: () => { toggleEdit(); menu.classList.remove("show"); } }));
  }

  // keyboard
  document.addEventListener("keydown", e => {
    if (e.target.isContentEditable) { if (e.key === "Escape") e.target.blur(); return; }
    const k = e.key.toLowerCase();
    if (["arrowright", "pagedown", " ", "enter"].includes(k)) { e.preventDefault(); if (!giftOpen) openGift(); else next(); }
    else if (["arrowleft", "pageup"].includes(k)) prev();
    else if (k === "f") toggleFs();
    else if (k === "m") setMute(!Music.muted);
    else if (k === "l") setLang(lang === "vi" ? "en" : "vi");
    else if (k === "t" || k === "a") setTv(!tv);
    else if (k === "e") toggleEdit();
    else if (k === "escape") { closeOverlays(); if (editing) toggleEdit(false); }
  });

  // swipe + magic taps
  let down = null, chimeI = 0;
  const NOTES = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
  stage.addEventListener("pointerdown", e => {
    Music.unlock();
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (editing || e.target.closest("button,.balloon,.candle,.polaroid,.envelope,video,.letter-card,[data-k]")) return;
    FX.tap(e.clientX, e.clientY); SFX.chime(NOTES[chimeI++ % NOTES.length] + 2);
  });
  stage.addEventListener("pointerup", e => {
    if (!down || editing || current?.type === "game") return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - down.t < 700) dx < 0 ? next() : prev();
    down = null;
  });

  // idle hiding of controls in TV mode
  let idleT;
  function wake() { document.body.classList.remove("idle"); clearTimeout(idleT); if (tv) idleT = setTimeout(() => document.body.classList.add("idle"), 3500); }
  ["pointermove", "pointerdown", "keydown"].forEach(ev => addEventListener(ev, wake));

  // ── Album & lightbox ───────────────────────────────────────────────────
  const album = $("#album"), lightbox = $("#lightbox");
  function openAlbum() {
    const grid = $(".grid", album); grid.innerHTML = "";
    chapters.forEach((ch, ci) => {
      grid.append(h("h3", { text: tx(ch.title) }));
      ch.moments.flatMap(m => m.photos || []).map(id => byId[id]).filter(Boolean).forEach(it =>
        grid.append(h("img", { src: it.thumb, alt: "", loading: "lazy", onclick: () => openLightbox(it) })));
    });
    album.classList.add("show");
  }
  function openLightbox(it) {
    lightbox.querySelector(".media").innerHTML = "";
    lightbox.querySelector(".media").append(it.type === "video" ? h("video", { src: it.src, controls: true, autoplay: true, playsinline: true }) : h("img", { src: it.src, alt: "" }));
    lightbox.classList.add("show");
  }
  function closeOverlays() { lightbox.classList.remove("show"); lightbox.querySelector(".media").innerHTML = ""; album.classList.remove("show"); }
  $(".close", album).addEventListener("click", () => album.classList.remove("show"));
  lightbox.addEventListener("click", e => { if (e.target.tagName !== "VIDEO") { lightbox.classList.remove("show"); lightbox.querySelector(".media").innerHTML = ""; } });

  // ── Toast ───────────────────────────────────────────────────────────────
  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); }

  // ── Edit mode ───────────────────────────────────────────────────────────
  let editing = false;
  function toggleEdit(on = !editing) {
    editing = on; document.body.classList.toggle("editing", on);
    if (on && tv) setTv(false);
    $$("[data-k]").forEach(el => { if (on) el.setAttribute("contenteditable", "plaintext-only"); else el.removeAttribute("contenteditable"); });
    if (on && el_isPlainUnsupported()) $$("[data-k]").forEach(el => el.setAttribute("contenteditable", "true"));
    applyLang(); updateEditCount(); scheduleNudge();
    if (current?.type === "letter") current.enter(current);
    if (on) toast(lang === "vi" ? "Chạm vào chữ bất kỳ để sửa ✏️" : "Tap any text to edit it ✏️");
  }
  function el_isPlainUnsupported() { const d = document.createElement("div"); d.setAttribute("contenteditable", "plaintext-only"); return d.contentEditable !== "plaintext-only"; }
  document.addEventListener("input", e => {
    const el = e.target.closest?.("[data-k]"); if (!el || !editing) return;
    const path = el.dataset.k, text = el.innerText.replace(/\n+$/, "");
    const node = getPath(S, path);
    if (node && typeof node === "object") { node[lang] = text; edits[path + "|" + lang] = text; }
    else { setPath(S, path, text); edits[path] = text; }
    store.set(EDIT_KEY, edits);
    $$(`[data-k="${path}"]`).forEach(o => { if (o !== el) o.textContent = text; });
    updateEditCount();
  });
  // stop Enter from adding new lines in single-line texts
  document.addEventListener("keydown", e => { if (editing && e.key === "Enter" && e.target.isContentEditable && !e.target.closest(".letter-card")) { e.preventDefault(); e.target.blur(); } }, true);
  function updateEditCount() { $("#edit-count").textContent = Object.keys(edits).length; }
  $("#edit-download").addEventListener("click", () => {
    const head = "// ═══ ĐẬU'S BIRTHDAY - STORY FILE ═══\n// Saved from the website's Edit mode on " + new Date().toLocaleString() + ".\n" +
      "// Replace site/story.config.js with this file. See README.md for what each part does.\n\n";
    const blob = new Blob([head + "window.STORY = " + JSON.stringify(S, null, 2) + ";\n"], { type: "text/javascript" });
    const a = h("a", { href: URL.createObjectURL(blob), download: "story.config.js" }); document.body.append(a); a.click(); a.remove();
    toast(lang === "vi" ? "Đã tải về! Hãy thay file site/story.config.js bằng file này." : "Downloaded! Replace site/story.config.js with this file.");
  });
  $("#edit-reset").addEventListener("click", () => {
    if (!confirm(lang === "vi" ? "Xoá mọi chỉnh sửa chưa lưu vào file?" : "Discard all edits not yet saved to the file?")) return;
    store.del(EDIT_KEY); location.reload();
  });
  $("#edit-done").addEventListener("click", () => toggleEdit(false));
  $("#edit-lang").addEventListener("click", () => setLang(lang === "vi" ? "en" : "vi"));

  // ── Gift intro ─────────────────────────────────────────────────────────
  let giftOpen = false;
  const gift = $("#gift");
  function openGift() {
    if (giftOpen) return; giftOpen = true;
    Music.unlock(); SFX.sparkle(); SFX.whoosh();
    gift.classList.add("opened");
    const r = $(".giftbox", gift).getBoundingClientRect();
    setTimeout(() => { FX.burst(r.left + r.width / 2, r.top + r.height * .3, 120); FX.cannons(); }, 250);
    setTimeout(() => go(0), 700);
  }
  gift.addEventListener("pointerdown", e => { if (!editing && !e.target.closest("#gift-auto")) openGift(); });
  // "Play it for me": full screen + auto play from the very start
  $("#gift-auto").addEventListener("click", e => {
    e.stopPropagation(); if (editing) return;
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    preflightMic(); setTv(true); openGift();
  });
  $("#gift-auto").dataset.k = "ui.autoStart";
  $("#gift-title").dataset.k = "ui.giftTitle"; $("#gift-hint").dataset.k = "ui.tapGift";

  // ── Start ───────────────────────────────────────────────────────────────
  setDeco("party");
  applyLang();
  const startAt = parseInt(location.hash.slice(1), 10);
  if (startAt >= 0 && startAt < scenes.length) { giftOpen = true; gift.classList.add("opened"); gift.style.display = "none"; go(startAt); }
  if (new URLSearchParams(location.search).has("tv")) setTv(true);
  window.__startRecording = () => { setTv(true); setTimeout(openGift, 2500); }; // called by the export script once recording runs
  window.__dau = { go, scenes, setLang, toggleEdit, setTv }; // handy for debugging
})();
