// The settings window, the colour theme, and keeping the TV's screensaver away when it is off.
(function () {
  'use strict';

  var STORE_KEY = 'screenSaver';
  var THEME_KEY = 'theme'; // also read in index.html
  var CLIENT = 'org.quranradio.app.' + Date.now(); // new for every launch
  var POWER = 'luna://com.webos.service.tvpower/power/';
  var KEY = { ESC: 27, LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, RED: 403 };
  var TEXT = {
    on: 'تظهر شاشة التوقف بعد فترة من عدم استخدام جهاز التحكم.',
    off: 'تبقى شاشة التطبيق ظاهرة دائمًا.'
  };

  var openBtn = document.getElementById('settings-open');
  var dialog = document.getElementById('settings');
  var toggle = document.getElementById('screensaver');
  var note = document.getElementById('screensaver-note');
  var closeBtn = document.getElementById('settings-close');
  var main = document.getElementById('settings-main');
  var cities = document.getElementById('cities');
  var cityBtn = document.getElementById('city-open');
  var themeBtns = Array.prototype.slice.call(document.querySelectorAll('#themes button'));
  var buttons = Array.prototype.slice.call(dialog.querySelectorAll('button'));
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
      var night = document.body.classList.contains('night');
      var ack = document.hidden || (allowed && !night); // true lets it start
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

  // Each window is a history entry, so the remote's Back button closes it.
  function open() {
    if (isOpen()) { return; }
    history.pushState({ settings: true }, '');
    dialog.hidden = false;
    toggle.focus();
  }

  function showCities(show) {
    cities.hidden = !show;
    main.hidden = show;
    (show ? cities.querySelector('[aria-checked="true"]') : cityBtn).focus();
  }

  cityBtn.addEventListener('click', function () {
    history.pushState({ cities: true }, '');
    showCities(true);
  });
  // Choosing a city (see city.js) also goes back to the settings.
  cities.addEventListener('click', function (e) {
    if (e.target.tagName === 'BUTTON') { history.back(); }
  });

  window.addEventListener('popstate', function () {
    if (!isOpen()) { return; } // it was night mode, see night.js
    if (!cities.hidden) { showCities(false); return; }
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
  buttons.forEach(function (btn) {
    btn.addEventListener('mouseenter', function () { btn.focus(); });
  });

  // Left and Right move along a row (data-row in index.html), starting on the
  // right. Up and Down go to the closest button in the next row that has any.
  function moveFocus(down, along) {
    var enabled = buttons.filter(function (btn) {
      return !btn.disabled && !btn.parentNode.closest('[hidden]');
    });
    var from = enabled.indexOf(document.activeElement) < 0 ? enabled[0] : document.activeElement;
    function rowOf(btn) { return Number(btn.getAttribute('data-row')); }
    if (along) {
      var row = enabled.filter(function (btn) { return rowOf(btn) === rowOf(from); });
      (row[row.indexOf(from) + along] || from).focus();
      return;
    }
    function center(btn) { var box = btn.getBoundingClientRect(); return box.left + box.width / 2; }
    var target = enabled.filter(function (btn) {
      return (rowOf(btn) - rowOf(from)) * down > 0;
    }).sort(function (a, b) {
      return (rowOf(a) - rowOf(b)) * down || Math.abs(center(a) - center(from)) - Math.abs(center(b) - center(from));
    })[0];
    (target || from).focus();
  }

  // While open, the arrows move inside the window only.
  document.addEventListener('keydown', function (e) {
    if (e.keyCode === KEY.RED && !e.repeat && !document.body.classList.contains('night')) {
      if (isOpen()) { history.back(); } else { open(); }
      return;
    }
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
