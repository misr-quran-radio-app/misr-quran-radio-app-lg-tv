// The settings window, the colour theme, and keeping the TV's screensaver away when it is off.
(function () {
  'use strict';

  var STORE_KEY = 'screenSaver';
  var THEME_KEY = 'theme'; // also read in index.html
  var CLIENT = 'org.quranradio.app.' + Date.now(); // new for every launch
  var POWER = 'luna://com.webos.service.tvpower/power/';
  var KEY = { ESC: 27, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40 };
  var TEXT = {
    on: 'تظهر شاشة التوقف بعد فترة من عدم استخدام جهاز التحكم.',
    off: 'تبقى شاشة التطبيق ظاهرة دائمًا.'
  };

  var openBtn = document.getElementById('settings-open');
  var dialog = document.getElementById('settings');
  var toggle = document.getElementById('screensaver');
  var note = document.getElementById('screensaver-note');
  var closeBtn = document.getElementById('settings-close');
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('#themes button'));
  var rows = [[toggle], themeBtns.slice(0, 4), themeBtns.slice(4), [closeBtn]]; // as on screen
  var allowed = localStorage.getItem(STORE_KEY) !== 'off';
  var request = null;   // kept: letting it go would end the subscription
  var answer = null;    // kept until the TV has replied

  function send(method, params, onReply) {
    var bridge = new window.PalmServiceBridge();
    bridge.onservicecallback = function (text) { onReply(JSON.parse(text)); };
    bridge.call(POWER + method, JSON.stringify(params));
    return bridge;
  }

  // The TV shows no screensaver over full-screen video, so when it is off the
  // stream's hidden video is made full screen behind the app.
  function applyScreenSaver() {
    document.body.classList.toggle('always-on', !allowed);
  }

  // That only helps while playing, so the app also asks to be consulted before
  // the screensaver starts. LG does not document this, and a TV may ignore it.
  // Registered once: the TV does not accept the same name again soon after.
  function answerScreenSaver() {
    if (!window.PalmServiceBridge) { return; }
    request = send('registerScreenSaverRequest', { subscribe: true, clientName: CLIENT }, function (reply) {
      if (reply.returnValue === false) { console.warn('screensaver: ' + reply.errorText); }
      if (reply.state !== 'Active') { return; }
      var ack = allowed || document.hidden; // true lets it start
      answer = send('responseScreenSaverRequest', {
        clientName: CLIENT, ack: ack, timestamp: reply.timestamp
      }, function (result) {
        console.info('screensaver: ' + (ack ? 'allowed ' : 'refused ') + JSON.stringify(result));
      });
    });
  }

  function render() {
    toggle.setAttribute('aria-checked', String(allowed));
    note.textContent = allowed ? TEXT.on : TEXT.off;
  }

  function showTheme(name) {
    document.documentElement.setAttribute('data-theme', name);
    themeBtns.forEach(function (btn) {
      btn.setAttribute('aria-checked', String(btn.getAttribute('data-value') === name));
    });
  }

  function isOpen() { return !dialog.hidden; }

  // The window is a history entry, so the remote's Back button closes it.
  function open() {
    if (isOpen()) { return; }
    history.pushState({ settings: true }, '');
    dialog.hidden = false;
    toggle.focus();
  }

  window.addEventListener('popstate', function () {
    dialog.hidden = true;
    openBtn.focus();
  });

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', function () { history.back(); });
  toggle.addEventListener('click', function () {
    allowed = !allowed;
    localStorage.setItem(STORE_KEY, allowed ? 'on' : 'off');
    render();
    applyScreenSaver();
  });
  themeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-value');
      localStorage.setItem(THEME_KEY, name);
      showTheme(name);
    });
  });
  [toggle, closeBtn].concat(themeBtns).forEach(function (btn) {
    btn.addEventListener('mouseenter', function () { btn.focus(); });
  });

  // Up and Down change row; Left and Right move along it, starting on the right.
  function moveFocus(down, along) {
    var row = rows.findIndex(function (r) { return r.indexOf(document.activeElement) >= 0; });
    var column = row < 0 ? 0 : rows[row].indexOf(document.activeElement) + along;
    var target = rows[Math.max(0, Math.min(row + down, rows.length - 1))];
    target[Math.max(0, Math.min(column, target.length - 1))].focus();
  }

  // While open, the arrows move inside the window only.
  document.addEventListener('keydown', function (e) {
    if (!isOpen()) { return; }
    switch (e.keyCode) {
      case KEY.ESC: history.back(); break;
      case KEY.UP: moveFocus(-1, 0); break;
      case KEY.DOWN: moveFocus(1, 0); break;
      case KEY.RIGHT: moveFocus(0, -1); break;
      case KEY.LEFT: moveFocus(0, 1); break;
      default: return;
    }
    e.preventDefault();
    e.stopPropagation();
  }, true);

  showTheme(document.documentElement.getAttribute('data-theme'));
  render();
  applyScreenSaver();
  answerScreenSaver();
}());
