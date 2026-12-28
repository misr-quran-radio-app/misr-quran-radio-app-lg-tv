// The settings window, and keeping the TV's screensaver away when it is off.
(function () {
  'use strict';

  var STORE_KEY = 'screenSaver';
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
  [toggle, closeBtn].forEach(function (btn) {
    btn.addEventListener('mouseenter', function () { btn.focus(); });
  });

  // While open, the arrows move inside the window only.
  document.addEventListener('keydown', function (e) {
    if (!isOpen()) { return; }
    if (e.keyCode === KEY.ESC) {
      history.back();
    } else if (e.keyCode === KEY.UP) {
      toggle.focus();
    } else if (e.keyCode === KEY.DOWN) {
      closeBtn.focus();
    } else if (e.keyCode !== KEY.LEFT && e.keyCode !== KEY.RIGHT) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }, true);

  render();
  applyScreenSaver();
  answerScreenSaver();
}());
