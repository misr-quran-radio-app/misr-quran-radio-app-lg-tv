// Today's prayer times: the current prayer and a countdown to the next one.
(function () {
  'use strict';

  var MINUTE = 60000;
  var DAY = 24 * 60 * MINUTE;
  var RETRY_MS = 5000;
  var RELOAD_MS = 60 * MINUTE;

  var rows = Array.prototype.slice.call(document.querySelectorAll('#prayers [data-prayer]'));
  var times = null;      // name -> time of day in Cairo, in milliseconds
  var nextLoadAt = 0;

  // The website sends times in UTC, such as "03:17:00".
  function cairoTime(text, day) {
    var parts = text.split(':');
    var utc = (Number(parts[0]) * 60 + Number(parts[1])) * MINUTE;
    return (utc + window.Cairo.offset(day + utc)) % DAY;
  }

  function timeText(ms) {
    var h = Math.floor(ms / (60 * MINUTE));
    var m = ms / MINUTE % 60;
    var hour = h % 12 || 12;
    return (hour < 10 ? '0' : '') + hour + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' AM' : ' PM');
  }

  function load() {
    var city = window.City.current();
    nextLoadAt = Infinity;
    fetch(window.APP_CONFIG.prayersUrl + '&lat=' + city.lat + '&lng=' + city.lng).then(function (res) {
      if (!res.ok) { throw new Error('prayers: HTTP ' + res.status); }
      return res.json();
    }).then(function (reply) {
      if (city !== window.City.current()) { return; } // changed meanwhile
      var day = Math.floor(Date.now() / DAY) * DAY;
      var loaded = {};
      rows.forEach(function (row) {
        var name = row.getAttribute('data-prayer');
        loaded[name] = cairoTime(reply[name], day);
        row.querySelector('.time').textContent = timeText(loaded[name]);
      });
      times = loaded;
      nextLoadAt = Date.now() + RELOAD_MS;
    }).catch(function (err) {
      if (city !== window.City.current()) { return; }
      console.warn(err.message);
      nextLoadAt = Date.now() + RETRY_MS;
    }).then(show);
  }

  function countdownText(ms) {
    var seconds = Math.ceil(ms / 1000);
    return [seconds / 3600, seconds / 60 % 60, seconds % 60].map(function (n) {
      n = Math.floor(n);
      return (n < 10 ? '0' : '') + n;
    }).join(':');
  }

  // Night mode shows whole minutes, rounded up to agree with its clock.
  function countdownHtml(ms) {
    return 'متبقي <span class="exact">' + countdownText(ms) + '</span>' +
      '<span class="rounded">' + countdownText(Math.ceil(ms / MINUTE) * MINUTE).slice(0, 5) + '</span>';
  }

  function timeOf(row) { return times[row.getAttribute('data-prayer')]; }

  // Highlights the current prayer and counts down to the next one.
  function show() {
    if (!times) { return; }
    var now = window.Cairo.now().getTime() % DAY;
    // Before Fajr it is still last night's Isha. From sunrise to Dhuhr no prayer
    // is current, so sunrise itself is highlighted.
    var current = rows.filter(function (row) { return timeOf(row) <= now; }).pop() || rows[rows.length - 1];
    // Sunrise is not a prayer, so it gets no countdown. After Isha comes Fajr.
    var prayers = rows.filter(function (row) { return row.getAttribute('data-prayer') !== 'sunrise'; });
    var next = prayers.filter(function (row) { return timeOf(row) > now; })[0] || prayers[0];
    rows.forEach(function (row) {
      row.className = (row === current ? 'current ' : '') + (row === next ? 'next' : '');
      row.querySelector('.countdown').innerHTML = row === next ? countdownHtml((timeOf(row) - now + DAY) % DAY) : '';
    });
  }

  function update() {
    if (Date.now() >= nextLoadAt) { load(); }
    show();
  }

  // The old city's times must not stay under the new city's name.
  window.City.onChange = function () {
    times = null;
    rows.forEach(function (row) {
      row.className = '';
      row.querySelector('.time').textContent = '';
      row.querySelector('.countdown').textContent = '';
    });
    load();
  };

  setInterval(update, 1000);
  update();
}());
