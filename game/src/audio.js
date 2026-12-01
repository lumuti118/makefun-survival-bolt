// EMBERFALL ISLE — tiny WebAudio synth: no audio files, everything is oscillators.
// Classic script: Sfx is a global; init() must be called from a user gesture.

var Sfx = (function () {
  var ctx = null, master = null, muted = false, windNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    var t0 = ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noiseBurst(dur, vol, low) {
    if (!ensure() || muted) return;
    var t0 = ctx.currentTime;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = low || 900;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.4, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  return {
    init: function () {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
      if (!ensure() || muted || windNodes) return;
      // Soft looping wind: filtered noise, very quiet.
      try {
        var len = ctx.sampleRate * 2;
        var buf = ctx.createBuffer(1, len, ctx.sampleRate);
        var d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        var src = ctx.createBufferSource();
        src.buffer = buf; src.loop = true;
        var f = ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 0.6;
        var g = ctx.createGain(); g.gain.value = 0.05;
        var lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
        var lg = ctx.createGain(); lg.gain.value = 0.025;
        lfo.connect(lg); lg.connect(g.gain);
        src.connect(f); f.connect(g); g.connect(master);
        src.start(); lfo.start();
        windNodes = { src: src, lfo: lfo };
      } catch (e) { /* wind is optional */ }
    },
    setMuted: function (m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.22; },
    isMuted: function () { return muted; },
    chop: function () { noiseBurst(0.09, 0.5, 700); tone(180, 0.08, 'triangle', 0.4, 90); },
    pickup: function () { tone(660, 0.09, 'sine', 0.45); setTimeout(function () { tone(880, 0.12, 'sine', 0.45); }, 70); },
    craft: function () { tone(392, 0.12, 'triangle', 0.5); setTimeout(function () { tone(523, 0.14, 'triangle', 0.5); }, 90); setTimeout(function () { tone(659, 0.2, 'triangle', 0.5); }, 180); },
    eat: function () { tone(300, 0.1, 'sine', 0.5, 420); },
    hurt: function () { tone(140, 0.25, 'sawtooth', 0.5, 60); noiseBurst(0.15, 0.4, 500); },
    howl: function () { tone(520, 1.1, 'sine', 0.32, 780); setTimeout(function () { tone(740, 0.9, 'sine', 0.22, 540); }, 350); },
    wolfDie: function () { tone(300, 0.3, 'square', 0.3, 90); },
    win: function () { var n = [523, 659, 784, 1046]; n.forEach(function (f, i) { setTimeout(function () { tone(f, 0.35, 'triangle', 0.5); }, i * 140); }); },
    lose: function () { var n = [392, 330, 262, 196]; n.forEach(function (f, i) { setTimeout(function () { tone(f, 0.4, 'sine', 0.45); }, i * 180); }); },
  };
})();
