// ─────────────────────────────────────────────────────────────────────────
//  Music & sound effects — everything is synthesized live with Web Audio.
//  All melodies below are original compositions written for Đậu.
//  To add your own MP3 instead, see the "music" section in story.config.js.
// ─────────────────────────────────────────────────────────────────────────
(function () {
  const NOTE = { C: 0, "C#": 1, Db: 1, D: 2, "D#": 3, Eb: 3, E: 4, F: 5, "F#": 6, Gb: 6, G: 7, "G#": 8, Ab: 8, A: 9, "A#": 10, Bb: 10, B: 11 };
  function freq(n) {
    const m = n.match(/^([A-G](?:#|b)?)(-?\d)$/);
    const midi = (Number(m[2]) + 1) * 12 + NOTE[m[1]];
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  const CHORDS = { // chord tones as note names in a comfortable middle register
    C: ["C4", "E4", "G4"], Dm: ["D4", "F4", "A4"], Em: ["E4", "G4", "B4"], F: ["F4", "A4", "C5"], G: ["G3", "B3", "D4"],
    Am: ["A3", "C4", "E4"], Bb: ["Bb3", "D4", "F4"], Gm: ["G3", "Bb3", "D4"], D: ["D4", "F#4", "A4"], A7: ["A3", "C#4", "G4"],
  };
  const ROOT = { C: "C3", Dm: "D3", Em: "E3", F: "F2", G: "G2", Am: "A2", Bb: "Bb2", Gm: "G2", D: "D3", A7: "A2" };
  const parse = s => s.trim().split(/\s+/).map(t => { const [n, d] = t.split(":"); return [n, Number(d)]; });

  // ── Original songs ─────────────────────────────────────────────────────
  // melody: "Note:beats"  (r = rest).  chords: one per bar ("Bb/C" = half bar each)
  const SONGS = {
    lullaby: { // Starlight Lullaby — 6/8, counted in eighth notes
      bpm: 168, bar: 6, lead: "musicbox", style: "arpeggio6",
      chords: "F Dm Bb C F Am Bb/C F Bb F Gm C Am Dm Gm/C F",
      melody: `A4:3 C5:2 A4:1  D5:3 C5:2 A4:1  Bb4:2 D5:1 F5:2 D5:1  C5:5 r:1
               A4:2 C5:1 F5:3  E5:2 C5:1 A4:3  D5:3 E5:3  F5:6
               F5:2 D5:1 Bb4:3  C5:2 A4:1 C5:3  Bb4:2 D5:1 G5:3  E5:3 C5:2 G4:1
               A4:2 C5:1 E5:3  F5:2 E5:1 D5:3  D5:3 C5:2 E5:1  F5:6`,
    },
    waltz: { // Little Bean Waltz — 3/4
      bpm: 132, bar: 3, lead: "musicbox", style: "waltz",
      chords: "C C G G Dm G C C F C G Am F G C C",
      melody: `E5:2 G5:1  C6:2 G5:1  D5:1 G5:1 B5:1  A5:2 G5:1
               F5:2 A5:1  D5:1 G5:1 F5:1  E5:3  r:1 G4:1 C5:1
               A5:2 F5:1  G5:2 E5:1  D5:1 G5:1 B5:1  C6:2 A5:1
               A5:1 G5:1 F5:1  G5:1 F5:1 D5:1  E5:2 D5:1  C5:3`,
    },
    parade: { // Bubble Parade — 4/4
      bpm: 116, bar: 4, lead: "marimba", style: "march",
      chords: "G C D G Em C D G",
      melody: `G4:1 B4:1 D5:1 B4:1  E5:1 D5:0.5 C5:0.5 E5:1 G5:1  F#5:1 A5:1 F#5:0.5 E5:0.5 D5:1  G5:2 r:1 D5:1
               E5:1 G5:1 B5:1 G5:1  A5:1 G5:0.5 E5:0.5 C5:1 E5:1  D5:0.5 E5:0.5 F#5:1 A5:1 F#5:1  G5:3 r:1`,
    },
  };
  // "Happy Birthday to You" (Hill sisters, 1893) - public domain melody, our own arrangement.
  SONGS.birthday = {
    bpm: 100, bar: 3, lead: "musicbox", style: "waltz",
    chords: "G C G G C C F C/G C",
    melody: `r:2 G4:0.75 G4:0.25  A4:1 G4:1 C5:1  B4:2 G4:0.75 G4:0.25  A4:1 G4:1 D5:1  C5:2 G4:0.75 G4:0.25
             G5:1 E5:1 C5:1  B4:1 A4:1 F5:0.75 F5:0.25  E5:1 C5:1 D5:1  C5:3`,
  };
  const FANFARE ={ bpm: 150, notes: "C5:0.5 E5:0.5 G5:0.5 C6:0.5 r:0.25 G5:0.25 C6:2" };

  // ── Audio graph ────────────────────────────────────────────────────────
  let ctx, master, musicBus, sfxBus, reverbIn;
  function init() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -14; master.ratio.value = 3;
    master.connect(ctx.destination);
    // simple generated reverb
    const conv = ctx.createConvolver();
    const len = ctx.sampleRate * 2.2, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    conv.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.28;
    reverbIn = ctx.createGain(); reverbIn.connect(conv); conv.connect(wet); wet.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.7; musicBus.connect(master); musicBus.connect(reverbIn);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.6; sfxBus.connect(master); sfxBus.connect(reverbIn);
    return ctx;
  }

  function env(g, t, a, peak, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
  }
  function osc(type, f, t, stop, dest, detune = 0) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(stop); return o;
  }
  const INST = {
    musicbox(f, t, dur, vel, out) {
      const g = ctx.createGain(); g.connect(out); env(g, t, 0.004, 0.28 * vel, 1.6);
      osc("sine", f, t, t + 1.8, g);
      const g2 = ctx.createGain(); g2.connect(out); env(g2, t, 0.002, 0.09 * vel, 0.35); osc("sine", f * 2, t, t + 0.5, g2);
      const g3 = ctx.createGain(); g3.connect(out); env(g3, t, 0.001, 0.035 * vel, 0.12); osc("sine", f * 5.4, t, t + 0.2, g3);
    },
    marimba(f, t, dur, vel, out) {
      const g = ctx.createGain(); g.connect(out); env(g, t, 0.003, 0.32 * vel, 0.55); osc("sine", f, t, t + 0.7, g);
      const g2 = ctx.createGain(); g2.connect(out); env(g2, t, 0.001, 0.12 * vel, 0.08); osc("sine", f * 4, t, t + 0.15, g2);
    },
    pluck(f, t, dur, vel, out) {
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 2;
      lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(500, t + 0.3);
      const g = ctx.createGain(); g.connect(out); lp.connect(g); env(g, t, 0.004, 0.11 * vel, 0.35);
      osc("triangle", f, t, t + 0.45, lp); osc("triangle", f, t, t + 0.45, lp, 7);
    },
    bass(f, t, dur, vel, out) {
      const g = ctx.createGain(); g.connect(out); env(g, t, 0.01, 0.3 * vel, Math.min(dur, 0.9));
      osc("sine", f, t, t + dur + 0.1, g); osc("triangle", f, t, t + dur + 0.1, g);
    },
    pad(f, t, dur, vel, out) {
      const g = ctx.createGain(); g.connect(out);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035 * vel, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
      osc("triangle", f, t, t + dur * 1.1, g, -6); osc("sine", f, t, t + dur * 1.1, g, 6);
    },
    shaker(f, t, dur, vel, out) {
      const n = noise(0.08), src = ctx.createBufferSource(); src.buffer = n;
      const bp = ctx.createBiquadFilter(); bp.type = "highpass"; bp.frequency.value = 7000;
      const g = ctx.createGain(); env(g, t, 0.005, 0.06 * vel, 0.06);
      src.connect(bp); bp.connect(g); g.connect(out); src.start(t);
    },
  };
  let noiseBuf;
  function noise(sec) {
    if (noiseBuf && noiseBuf.duration >= sec) return noiseBuf;
    const len = Math.ceil(ctx.sampleRate * Math.max(sec, 1)); noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return noiseBuf;
  }

  // Turn a song into a list of timed events (in beats)
  function compile(song) {
    const ev = [];
    let t = 0;
    for (const [n, d] of parse(song.melody)) { if (n !== "r") ev.push({ t, d, f: freq(n), i: song.lead, v: 1 }); t += d; }
    const length = t;
    const bars = song.chords.split(/\s+/);
    bars.forEach((c, b) => {
      const parts = c.split("/"), start = b * song.bar, span = song.bar / parts.length;
      parts.forEach((ch, k) => {
        const s = start + k * span, tones = CHORDS[ch].map(freq), root = freq(ROOT[ch]);
        if (song.style === "arpeggio6") {
          ev.push({ t: s, d: span, f: root, i: "bass", v: 0.7 });
          const pat = [0, 1, 2, 1, 2, 1];
          for (let e = 0; e < span; e++) ev.push({ t: s + e, d: 1, f: tones[pat[e % 6]] * 2, i: "pluck", v: 0.45 });
          tones.forEach(f => ev.push({ t: s, d: span, f, i: "pad", v: 1 }));
        } else if (song.style === "waltz") {
          ev.push({ t: s, d: 1, f: root, i: "bass", v: 0.8 });
          for (let e = 1; e < span; e++) tones.forEach(f => ev.push({ t: s + e, d: 1, f: f * 2, i: "pluck", v: 0.5 }));
        } else { // march
          ev.push({ t: s, d: 1, f: root, i: "bass", v: 0.9 });
          ev.push({ t: s + 2, d: 1, f: root * 1.5, i: "bass", v: 0.7 });
          for (let e = 0; e < span; e++) {
            tones.forEach(f => ev.push({ t: s + e + 0.5, d: 0.5, f: f * 2, i: "pluck", v: 0.55 }));
            ev.push({ t: s + e, d: 0.25, f: 0, i: "shaker", v: 0.6 }); ev.push({ t: s + e + 0.5, d: 0.25, f: 0, i: "shaker", v: 1 });
          }
        }
      });
    });
    return { ev: ev.sort((a, b) => a.t - b.t), length: Math.max(length, bars.length * song.bar), bpm: song.bpm };
  }
  const COMPILED = {};
  for (const k in SONGS) COMPILED[k] = compile(SONGS[k]);

  // ── Player ─────────────────────────────────────────────────────────────
  class SynthTrack {
    constructor(id) { this.id = id; this.song = COMPILED[id]; }
    start() {
      this.out = ctx.createGain(); this.out.connect(musicBus);
      this.out.gain.setValueAtTime(0.0001, ctx.currentTime); this.out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 1.2);
      this.spb = 60 / this.song.bpm; this.t0 = ctx.currentTime + 0.1; this.loop = 0; this.idx = 0;
      this.timer = setInterval(() => this.tick(), 40);
    }
    tick() {
      const horizon = ctx.currentTime + 0.25, L = this.song.length * this.spb;
      for (;;) {
        if (this.idx >= this.song.ev.length) { this.idx = 0; this.loop++; }
        const e = this.song.ev[this.idx], at = this.t0 + this.loop * L + e.t * this.spb;
        if (at > horizon) break;
        if (at > ctx.currentTime - 0.05) {
          // every other loop the melody goes up an octave in a music box — a little variation
          let inst = e.i, f = e.f;
          if (this.loop % 2 === 1 && e.i === SONGS[this.id].lead && this.id === "parade") { inst = "musicbox"; f *= 2; }
          INST[inst](f, Math.max(at, ctx.currentTime), e.d * this.spb, e.v, this.out);
        }
        this.idx++;
      }
    }
    stop(fade = 1) {
      clearInterval(this.timer);
      const g = this.out.gain, now = ctx.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value || 1, now); g.exponentialRampToValueAtTime(0.0001, now + fade);
      setTimeout(() => this.out.disconnect(), fade * 1000 + 2000);
    }
    duck(v) { const now = ctx.currentTime; this.out.gain.cancelScheduledValues(now); this.out.gain.setTargetAtTime(v, now, 0.3); }
  }
  class FileTrack {
    constructor(id, file) { this.id = id; this.a = new Audio(file); this.a.loop = true; this.a.volume = 0; this.level = 1; }
    start() { Player.attachMedia(this.a); this.a.play().catch(() => {}); this.fadeTo(1, 1.2); }
    fadeTo(v, sec) {
      clearInterval(this.ft); const from = this.a.volume, t0 = performance.now();
      this.ft = setInterval(() => {
        const k = Math.min(1, (performance.now() - t0) / (sec * 1000));
        this.a.volume = Math.max(0, Math.min(1, (from + (v * Player.volume - from) * k)));
        if (k >= 1) clearInterval(this.ft);
      }, 50);
    }
    stop(fade = 1) { this.fadeTo(0, fade); setTimeout(() => this.a.pause(), fade * 1000 + 100); }
    duck(v) { this.fadeTo(v, 0.6); }
  }

  const Player = {
    tracks: {}, current: null, currentId: null, muted: false, volume: 0.7, ducked: false,
    unlock() { init(); if (ctx.state === "suspended") ctx.resume(); },
    setTracks(list) { (list || []).forEach(t => { this.tracks[t.id] = t; }); },
    play(id) {
      if (!id || id === this.currentId) return;
      this.currentId = id;
      if (this.muted) return;
      this.unlock();
      if (this.current) this.current.stop(1.2);
      const def = this.tracks[id] || { id };
      this.current = def.file ? new FileTrack(id, def.file) : COMPILED[id] ? new SynthTrack(id) : null;
      if (this.current) { this.current.start(); if (this.ducked) this.current.duck(0.12); }
    },
    setMuted(m) {
      this.muted = m;
      if (m) { if (this.current) this.current.stop(0.5); this.current = null; }
      else { const id = this.currentId; this.currentId = null; this.play(id); }
    },
    setVolume(v) { this.volume = v; if (ctx) musicBus.gain.value = v; },
    duck(on) { this.ducked = on; if (this.current) this.current.duck(on ? 0.12 : 1); },
    // For the video export: everything the site plays (music, effects, video sound) as one audio stream.
    // Only this page's own sound is captured, never the computer's other audio.
    recording: false,
    captureStream() {
      init(); this.recording = true;
      const dest = ctx.createMediaStreamDestination(); master.connect(dest);
      if (ctx.state === "suspended") ctx.resume();
      return dest.stream;
    },
    attachMedia(el) { // route a <video>/<audio> element's sound through the site's mixer
      if (!this.recording || !ctx || el.__routed) return;
      el.__routed = true;
      try { ctx.createMediaElementSource(el).connect(master); } catch (e) { console.warn("attachMedia", e); }
    },
  };

  // ── Sound effects ──────────────────────────────────────────────────────
  const PENTA = ["C5", "D5", "E5", "G5", "A5", "C6", "D6", "E6", "G6"].map(freq);
  const SFX = {
    chime(i) { // tapping the screen plays a happy pentatonic note
      if (!ctx) return; const t = ctx.currentTime;
      INST.musicbox(PENTA[(i ?? Math.floor(Math.random() * PENTA.length)) % PENTA.length], t, 0.5, 0.9, sfxBus);
    },
    pop() {
      if (!ctx) return; const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noise(0.2);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(500, t + 0.1); bp.Q.value = 1.2;
      const g = ctx.createGain(); env(g, t, 0.002, 0.9, 0.12);
      src.connect(bp); bp.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + 0.2);
      const g2 = ctx.createGain(); g2.connect(sfxBus); env(g2, t, 0.002, 0.25, 0.15);
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(180, t + 0.15); o.connect(g2); o.start(t); o.stop(t + 0.2);
    },
    whoosh() {
      if (!ctx) return; const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noise(1);
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.8;
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3000, t + 0.4);
      const g = ctx.createGain(); env(g, t, 0.15, 0.25, 0.35);
      src.connect(bp); bp.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + 0.6);
    },
    sparkle() {
      if (!ctx) return; const t = ctx.currentTime;
      [0, 2, 4, 5, 7].forEach((k, j) => INST.musicbox(PENTA[k + 1] || PENTA[k], t + j * 0.07, 0.3, 0.6, sfxBus));
    },
    blowout() {
      if (!ctx) return; const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noise(1);
      const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
      const g = ctx.createGain(); env(g, t, 0.05, 0.5, 0.5);
      src.connect(lp); lp.connect(g); g.connect(sfxBus); src.start(t); src.stop(t + 0.7);
    },
    fanfare() {
      if (!ctx) return; let t = ctx.currentTime + 0.05; const spb = 60 / FANFARE.bpm;
      for (const [n, d] of parse(FANFARE.notes)) {
        if (n !== "r") { INST.marimba(freq(n), t, d * spb, 1, sfxBus); INST.musicbox(freq(n) * 2, t, d * spb, 0.5, sfxBus); }
        t += d * spb;
      }
      [["C4", "E4", "G4", "C5"]].flat().forEach(n => INST.pad(freq(n), t - 2 * spb, 2.4, 6, sfxBus));
    },
  };

  window.Music = Player;
  window.SFX = SFX;
  window.MUSIC_SONGS = Object.keys(SONGS);
})();
