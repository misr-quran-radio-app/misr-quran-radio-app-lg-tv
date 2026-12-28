(function () {
  'use strict';

  var STALL_MS = 15000;
  var MAX_RETRY_MS = 30000;
  var KEY = { LEFT: 37, RIGHT: 39, PLAY: 415, PAUSE: 19, STOP: 413 };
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
    toggleBtn.textContent = wanted ? 'إيقاف' : 'تشغيل';
  }

  function unload() {
    clearTimeout(retryTimer);
    retryTimer = null;
    if (hls) { hls.destroy(); hls = null; }
    video.pause();
    video.removeAttribute('src');
    video.load();
  }

  function load() {
    unload();
    lastTime = 0;
    lastProgressAt = Date.now();
    var url = window.APP_CONFIG.streamUrl;
    // webOS 22's built-in HLS player hangs on this stream, so hls.js comes first.
    if (window.Hls.isSupported()) {
      hls = new window.Hls({ backBufferLength: 30 });
      hls.on(window.Hls.Events.ERROR, function (event, data) {
        if (data.fatal) { retry(); }
      });
      hls.loadSource(url);
      hls.attachMedia(video);
    } else {
      video.src = url;
    }
    var started = video.play();
    if (started) {
      started.catch(function (err) {
        // Other failures arrive through the error event or the stall check.
        if (err.name === 'NotAllowedError') { stop('blocked'); }
      });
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
    retryTimer = setTimeout(load, delay);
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
    if (wanted && !retryTimer && !document.hidden && Date.now() - lastProgressAt > STALL_MS) { retry(); }
  }, 2000);

  // Leaving the app stops the stream; returning reconnects if it was on.
  document.addEventListener('visibilitychange', function () {
    if (!wanted) { return; }
    if (document.hidden) { unload(); } else { start(); }
  });

  toggleBtn.addEventListener('click', toggle);
  refreshBtn.addEventListener('click', start);

  // Magic Remote pointer: hovering moves the focus too.
  [toggleBtn, refreshBtn].forEach(function (btn) {
    btn.addEventListener('mouseenter', function () { btn.focus(); });
  });

  document.addEventListener('keydown', function (e) {
    switch (e.keyCode) {
      case KEY.RIGHT: toggleBtn.focus(); break;
      case KEY.LEFT: refreshBtn.focus(); break;
      case KEY.PLAY: if (!wanted) { start(); } break;
      case KEY.PAUSE:
      case KEY.STOP: if (wanted) { stop(); } break;
    }
  });

  refreshBtn.focus();
  start();
}());
