// Bars that move with the sound.
//
// TVs may play media outside the browser, where Web Audio cannot listen to it.
// So this decodes a second copy of the audio hls.js has already downloaded and
// draws the part being played. The sound itself is never touched.
(function () {
  'use strict';

  var RATE = 24000;          // enough for bars up to 12 kHz
  var SIZE = 1024;           // samples per picture, about 43 ms
  var BARS = 40;
  var LOW_HZ = 80;
  var HIGH_HZ = 8000;
  var QUIET_DB = -65;
  var LOUD_DB = -10;
  var FRAME_MS = 33;

  var video = document.getElementById('player');
  var canvas = document.getElementById('visualizer');
  var draw = canvas.getContext('2d');
  var decoder = window.OfflineAudioContext ? new OfflineAudioContext(1, 1, RATE) : null;
  var chunks = [];           // { start, samples }, in player time
  var levels = new Float32Array(BARS);
  var real = new Float32Array(SIZE);
  var imag = new Float32Array(SIZE);
  var fade = new Float32Array(SIZE);
  var edges = [];
  var i;

  for (i = 0; i < SIZE; i += 1) { fade[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / SIZE); }
  for (i = 0; i <= BARS; i += 1) {
    edges.push(LOW_HZ * Math.pow(HIGH_HZ / LOW_HZ, i / BARS) * SIZE / RATE);
  }

  // Follows one hls.js player; its data ends when that player is destroyed.
  function attach(hls) {
    var init = null;
    chunks = [];
    if (!decoder) { return; }
    hls.on(window.Hls.Events.BUFFER_APPENDING, function (event, data) {
      if (data.type !== 'audio') { return; }
      var bytes = data.data;
      if (String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp') {
        init = bytes.slice();
        return;
      }
      if (!init) { return; }
      var info = data.frag.elementaryStreams && data.frag.elementaryStreams.audio;
      var start = info ? info.startPTS : data.frag.start;
      var file = new Uint8Array(init.length + bytes.length);
      var target = chunks;
      file.set(init);
      file.set(bytes, init.length);
      decoder.decodeAudioData(file.buffer, function (audio) {
        while (target.length && target[0].start + target[0].samples.length / RATE < video.currentTime - 1) {
          target.shift();
        }
        target.push({ start: start, samples: audio.getChannelData(0) });
      }, function (err) {
        console.warn('visualizer: ' + (err && err.message));
      });
    });
  }

  // Fast Fourier transform of real/imag, in place.
  function transform() {
    var j = 0;
    var n, k, half, step, angle, wr, wi, a, b, tr, ti, bit;
    for (n = 1; n < SIZE; n += 1) {
      for (bit = SIZE >> 1; j & bit; bit >>= 1) { j ^= bit; }
      j ^= bit;
      if (n < j) { tr = real[n]; real[n] = real[j]; real[j] = tr; }
    }
    for (half = 1; half < SIZE; half <<= 1) {
      step = half << 1;
      for (k = 0; k < half; k += 1) {
        angle = -Math.PI * k / half;
        wr = Math.cos(angle);
        wi = Math.sin(angle);
        for (a = k; a < SIZE; a += step) {
          b = a + half;
          tr = real[b] * wr - imag[b] * wi;
          ti = real[b] * wi + imag[b] * wr;
          real[b] = real[a] - tr;
          imag[b] = imag[a] - ti;
          real[a] += tr;
          imag[a] += ti;
        }
      }
    }
  }

  // Loads the samples being played now; false when there are none.
  function readSamples() {
    var now = video.currentTime;
    if (video.paused || video.readyState < 3) { return false; }
    for (var c = chunks.length - 1; c >= 0; c -= 1) {
      var from = Math.floor((now - chunks[c].start) * RATE);
      if (from >= 0 && from < chunks[c].samples.length) {
        for (var n = 0; n < SIZE; n += 1) {
          real[n] = (chunks[c].samples[from + n] || 0) * fade[n];
          imag[n] = 0;
        }
        return true;
      }
    }
    return false;
  }

  function measure() {
    var hasSound = readSamples();
    if (hasSound) { transform(); }
    for (var bar = 0; bar < BARS; bar += 1) {
      var level = 0;
      if (hasSound) {
        var peak = 0;
        var last = Math.max(Math.ceil(edges[bar + 1]), Math.floor(edges[bar]) + 1);
        for (var n = Math.floor(edges[bar]); n < last; n += 1) {
          peak = Math.max(peak, real[n] * real[n] + imag[n] * imag[n]);
        }
        var db = 10 * Math.log10(peak * 16 / (SIZE * SIZE) + 1e-12);
        level = Math.max(0, Math.min(1, (db - QUIET_DB) / (LOUD_DB - QUIET_DB)));
      }
      // Rise at once, fall gently.
      levels[bar] = Math.max(level, levels[bar] * 0.85);
    }
  }

  function paint() {
    var slot = canvas.width / BARS;
    draw.clearRect(0, 0, canvas.width, canvas.height);
    draw.fillStyle = '#d9b65d';
    for (var bar = 0; bar < BARS; bar += 1) {
      var height = Math.max(4, levels[bar] * canvas.height);
      draw.fillRect(bar * slot + slot * 0.2, (canvas.height - height) / 2, slot * 0.6, height);
    }
  }

  var lastFrame = 0;
  function frame(time) {
    requestAnimationFrame(frame);
    if (time - lastFrame < FRAME_MS - 4) { return; }
    lastFrame = time;
    measure();
    paint();
  }
  requestAnimationFrame(frame);

  window.Visualizer = { attach: attach, levels: levels };
}());
