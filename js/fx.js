// Particles: confetti, stars, hearts and bubbles drawn on one canvas.
(function () {
  const cv = document.getElementById("fx"), cx = cv.getContext("2d");
  let W, H, DPR, parts = [], running = false;
  function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  addEventListener("resize", resize); resize();

  const COLORS = ["#f7b9c8", "#e9799a", "#9ed9d2", "#3fa69c", "#f4c86a", "#c9b6f2", "#bfe3f7", "#ffcfa8"];
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function star(r) { cx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; cx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } cx.closePath(); cx.fill(); }
  function heart(r) { cx.beginPath(); cx.moveTo(0, r * .35); cx.bezierCurveTo(-r * 1.2, -r * .4, -r * .45, -r * 1.2, 0, -r * .45); cx.bezierCurveTo(r * .45, -r * 1.2, r * 1.2, -r * .4, 0, r * .35); cx.fill(); }

  function add(p) { parts.push(p); if (!running) { running = true; requestAnimationFrame(loop); } }
  function loop() {
    cx.clearRect(0, 0, W, H);
    parts = parts.filter(p => p.life > 0 && p.y < H + 60);
    for (const p of parts) {
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 1; p.t += 1;
      const fade = Math.min(1, p.life / 30);
      cx.save(); cx.globalAlpha = fade * p.alpha; cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.color;
      if (p.kind === "confetti") { cx.scale(1, Math.cos(p.t * p.flip)); cx.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9); }
      else if (p.kind === "star") star(p.r);
      else if (p.kind === "heart") heart(p.r);
      else if (p.kind === "bubble") { cx.strokeStyle = p.color; cx.lineWidth = 2; cx.beginPath(); cx.arc(0, 0, p.r, 0, 7); cx.stroke(); cx.globalAlpha *= .5; cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(-p.r * .35, -p.r * .35, p.r * .25, 0, 7); cx.fill(); }
      else { cx.beginPath(); cx.arc(0, 0, p.r, 0, 7); cx.fill(); }
      cx.restore();
    }
    if (parts.length) requestAnimationFrame(loop); else { running = false; cx.clearRect(0, 0, W, H); }
  }
  function particle(x, y, o = {}) {
    const a = o.angle ?? rnd(0, Math.PI * 2), s = rnd(o.speed?.[0] ?? 2, o.speed?.[1] ?? 9);
    return { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: o.gravity ?? .18, drag: o.drag ?? .985, rot: rnd(0, 6), vr: rnd(-.2, .2),
      r: rnd(o.size?.[0] ?? 5, o.size?.[1] ?? 11), color: pick(o.colors || COLORS), kind: o.kind || pick(o.kinds || ["confetti", "star", "heart", "dot"]),
      life: o.life ?? rnd(70, 130), t: 0, flip: rnd(.05, .2), alpha: o.alpha ?? 1 };
  }

  const FX = {
    // little burst when a toddler taps the screen
    tap(x, y) {
      for (let i = 0; i < 14; i++) add(particle(x, y, { kinds: ["star", "heart", "dot", "bubble"], speed: [1.5, 6], gravity: .05, size: [5, 12], life: rnd(40, 80) }));
    },
    burst(x, y, n = 60, colors) {
      for (let i = 0; i < n; i++) add(particle(x, y, { speed: [3, 13], colors, size: [5, 12] }));
    },
    // confetti cannons from both bottom corners
    cannons() {
      for (let i = 0; i < 90; i++) {
        add(particle(0, H, { angle: rnd(-1.35, -.75), speed: [10, 22], gravity: .22, life: 220 }));
        add(particle(W, H, { angle: rnd(-2.4, -1.8), speed: [10, 22], gravity: .22, life: 220 }));
      }
    },
    rain(ms = 3000) {
      const end = performance.now() + ms;
      (function drop() {
        for (let i = 0; i < 4; i++) add(particle(rnd(0, W), -20, { angle: Math.PI / 2, speed: [1, 3], gravity: .06, drag: .995, life: 400, kinds: ["confetti", "confetti", "star", "heart"] }));
        if (performance.now() < end) setTimeout(drop, 50);
      })();
    },
    sparkleAt(el) {
      const r = el.getBoundingClientRect();
      FX.tap(r.left + r.width / 2, r.top + r.height / 2);
    },
  };
  window.FX = FX;
})();
