// Closes the app after a chosen time. The time can be changed only while the
// timer is off, and the last one chosen is remembered. The timer itself is not:
// every launch starts with it off, or the app would keep closing itself.
(function () {
  'use strict';

  var STORE_KEY = 'autoCloseMinutes';
  var DEFAULT_MINUTES = 60;
  var LATE_MS = 10000;

  var toggle = document.getElementById('autoclose');
  var note = document.getElementById('autoclose-note');
  var badge = document.getElementById('autoclose-badge');
  var hoursEl = document.getElementById('autoclose-hours');
  var minutesEl = document.getElementById('autoclose-minutes');
  var steps = Array.prototype.slice.call(document.querySelectorAll('[data-step]'));

  var stored = Number(localStorage.getItem(STORE_KEY)) || DEFAULT_MINUTES;
  var hours = Math.floor(stored / 60);
  var minutes = stored % 60;
  var closeAt = 0; // 0 while the timer is off

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function countdown() {
    var left = Math.max(0, Math.ceil((closeAt - Date.now()) / 1000));
    return pad(Math.floor(left / 3600)) + ':' + pad(Math.floor(left / 60) % 60) + ':' + pad(left % 60);
  }

  function render() {
    var on = closeAt > 0;
    var text = on ? 'يُغلق التطبيق بعد ' + countdown() : '';
    toggle.setAttribute('aria-checked', String(on));
    steps.forEach(function (btn) { btn.disabled = on; });
    hoursEl.textContent = pad(hours);
    minutesEl.textContent = pad(minutes);
    note.textContent = text || 'اختر المدة ثم فعّل الخيار.';
    badge.textContent = text;
    badge.hidden = !on;
  }

  function change(unit, step) {
    if (unit === 'hours') {
      hours = (hours + step + 24) % 24;
    } else {
      minutes = (minutes + step + 60) % 60;
    }
    // Zero is not a time to wait, so skip past it.
    if (hours + minutes === 0) {
      minutes = unit === 'minutes' && step < 0 ? 59 : 1;
    }
    localStorage.setItem(STORE_KEY, String(hours * 60 + minutes));
    render();
  }

  function check() {
    if (!closeAt) { return; }
    var late = Date.now() - closeAt;
    if (late >= 0) {
      closeAt = 0;
      // Long past means the TV was asleep meanwhile: do not close on waking up.
      if (late < LATE_MS) { window.close(); }
    }
    render();
  }

  toggle.addEventListener('click', function () {
    closeAt = closeAt ? 0 : Date.now() + (hours * 60 + minutes) * 60000;
    render();
  });
  steps.forEach(function (btn) {
    btn.addEventListener('click', function () {
      change(btn.getAttribute('data-unit'), Number(btn.getAttribute('data-step')));
    });
  });

  setInterval(check, 500);
  render();
}());
