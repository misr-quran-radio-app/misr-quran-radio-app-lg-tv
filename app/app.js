(function () {
  'use strict';

  var SILENT_MS = 3000;        // no progress for this long: tell the listener
  // No progress for this long: reconnect from scratch. hls.js retries by itself
  // first; the built-in player does not.
  var STALL_MS = { hls: 45000, builtIn: 15000 };
  var MAX_RETRY_MS = 10000;
  var REFRESH_GUARD_MS = 8000; // ignore repeated refreshes while connecting

  // Play about 25 seconds behind live, so the buffer covers short interruptions.
  // The service answers or gives up within 12 seconds.
  function loadPolicy(maxLoadTimeMs) {
    var again = { maxNumRetry: 8, retryDelayMs: 500, maxRetryDelayMs: 2000 };
    return { default: {
      maxTimeToFirstByteMs: 13000, maxLoadTimeMs: maxLoadTimeMs,
      timeoutRetry: again, errorRetry: again
    } };
  }
  var HLS_CONFIG = {
    loader: window.StreamService.Loader,
    backBufferLength: 30,
    liveSyncDurationCount: 5,
    startFragPrefetch: true, // before attach(), see load()
    manifestLoadPolicy: loadPolicy(15000),
    playlistLoadPolicy: loadPolicy(15000),
    keyLoadPolicy: loadPolicy(15000),
    fragLoadPolicy: loadPolicy(20000)
  };
  // The red and green keys are in settings.js and night.js.
  var KEY = { LEFT: 37, RIGHT: 39, PLAY: 415, PAUSE: 19, STOP: 413, YELLOW: 405, BLUE: 406 };
  var TEXT = {
    connecting: 'جارٍ الاتصال…',
    playing: 'بث مباشر',
    stopped: 'متوقف',
    retrying: 'انقطع الاتصال، تجري إعادة المحاولة…',
    blocked: 'اضغط تشغيل للاستماع'
  };

  var video = document.getElementById('player');
  var statusEl = document.getElementById('status');
  var statusText = document.getElementById('status-text');
  var toggleBtn = document.getElementById('toggle');
  var toggleText = document.getElementById('toggle-text');
  var refreshBtn = document.getElementById('refresh');

  var wanted = false;      // the listener wants sound
  var hls = null;
  var retryTimer = null;
  var retries = 0;
  var lastTime = 0;
  var lastProgressAt = 0;

  function render(state) {
    statusEl.setAttribute('data-state', state === 'blocked' ? 'stopped' : state);
    statusText.textContent = TEXT[state];
    toggleBtn.setAttribute('data-action', wanted ? 'stop' : 'play');
    toggleText.textContent = wanted ? 'إيقاف' : 'تشغيل';
  }

  function unload() {
    clearTimeout(retryTimer);
    retryTimer = null;
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  function play() {
    var started = video.play();
    if (started) {
      started.catch(function (err) {
        // Other failures arrive through the error event or the stall check.
        if (err.name === 'NotAllowedError') { stop('blocked'); }
      });
    }
  }

  function attach() {
    lastProgressAt = Date.now();
    hls.attachMedia(video);
    play();
  }

  function load() {
    unload();
    lastTime = 0;
    lastProgressAt = Date.now();
    var url = window.APP_CONFIG.streamUrl;
    // webOS 22's built-in HLS player hangs on this stream, so hls.js comes first.
    if (window.Hls.isSupported()) {
      hls = new window.Hls(HLS_CONFIG);
      hls.on(window.Hls.Events.ERROR, function (event, data) {
        if (data.fatal) { retry(); }
      });
      window.Visualizer.attach(hls);
      hls.loadSource(url);
      // The TV loads the app hidden and then shows it: download meanwhile, and
      // attach the player once the app is visible.
      if (!document.hidden) { attach(); }
    } else {
      video.src = url;
      play();
    }
  }

  // Always reconnects, so playback resumes at the live point.
  function start() {
    wanted = true;
    retries = 0;
    render('connecting');
    load();
  }

  function stop(state) {
    wanted = false;
    unload();
    render(state || 'stopped');
  }

  function retry() {
    if (!wanted || retryTimer) { return; }
    var delay = Math.min(2000 * Math.pow(2, retries), MAX_RETRY_MS);
    retries += 1;
    unload();
    render('retrying');
    // Ask for the service again too, in case it was what stopped.
    retryTimer = setTimeout(function () {
      window.StreamService.connect();
      load();
    }, delay);
  }

  function refresh() {
    var connecting = wanted && !retryTimer && lastTime === 0;
    if (connecting && Date.now() - lastProgressAt < REFRESH_GUARD_MS) { return; }
    // While sound is playing, jump to the live point and keep the buffer.
    var playing = statusEl.getAttribute('data-state') === 'playing';
    if (hls && playing && hls.liveSyncPosition) {
      if (hls.liveSyncPosition > video.currentTime) { video.currentTime = hls.liveSyncPosition; }
      return;
    }
    start();
  }

  function toggle() { if (wanted) { stop(); } else { start(); } }

  video.addEventListener('error', function () {
    if (video.getAttribute('src')) { retry(); }
  });
  video.addEventListener('ended', retry);
  video.addEventListener('timeupdate', function () {
    if (!wanted || retryTimer || video.currentTime === lastTime) { return; }
    lastTime = video.currentTime;
    lastProgressAt = Date.now();
    if (lastTime > 0) {
      retries = 0;
      if (statusEl.getAttribute('data-state') !== 'playing') { render('playing'); }
    }
  });
  setInterval(function () {
    if (!wanted || retryTimer || document.hidden) { return; }
    var silentFor = Date.now() - lastProgressAt;
    if (silentFor > (hls ? STALL_MS.hls : STALL_MS.builtIn)) {
      retry();
    } else if (silentFor > SILENT_MS && statusEl.getAttribute('data-state') === 'playing') {
      render('retrying');
    }
  }, 1000);

  // Leaving the app stops the stream; returning reconnects if it was on.
  document.addEventListener('visibilitychange', function () {
    if (!wanted) { return; }
    if (document.hidden) {
      unload();
    } else if (hls && !hls.media) {
      attach();
    } else {
      start();
    }
  });

  toggleBtn.addEventListener('click', toggle);
  refreshBtn.addEventListener('click', refresh);

  // Magic Remote pointer: hovering moves the focus too.
  var buttons = [toggleBtn, refreshBtn].concat(
    Array.prototype.slice.call(document.querySelectorAll('.icon-button')));
  buttons.forEach(function (btn) {
    btn.addEventListener('mouseenter', function () { btn.focus(); });
  });

  // The first button is on the right.
  function moveFocus(step) {
    var index = buttons.indexOf(document.activeElement) + step;
    buttons[Math.max(0, Math.min(index, buttons.length - 1))].focus();
  }

  document.addEventListener('keydown', function (e) {
    switch (e.keyCode) {
      case KEY.RIGHT: moveFocus(-1); break;
      case KEY.LEFT: moveFocus(1); break;
      case KEY.PLAY: if (!wanted) { start(); } break;
      case KEY.PAUSE:
      case KEY.STOP: if (wanted) { stop(); } break;
      case KEY.BLUE: if (!e.repeat) { toggle(); } break;
      case KEY.YELLOW: if (!e.repeat) { refresh(); } break;
    }
  });

  refreshBtn.focus();
  render('connecting');
  window.StreamService.connect();
  start();
}());
