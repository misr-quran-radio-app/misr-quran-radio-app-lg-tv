// The station's programme list, the current programme and its progress.
(function () {
  'use strict';

  var MINUTE = 60000;
  var DAY = 24 * 60 * MINUTE;
  var RETRY_MS = 5000;
  var RELOAD_MS = 60 * MINUTE;  // picks up changes the station makes
  var FOLLOW_MS = 20000;        // after scrolling, return to the current programme
  var KEY = { UP: 38, DOWN: 40 };

  var listEl = document.getElementById('programs');
  var messageEl = document.getElementById('programs-message');
  var nowTitle = document.getElementById('now-title');
  var nowTimes = document.getElementById('now-times');
  var nowLeft = document.getElementById('now-left');
  var bar = document.getElementById('progress');
  var barFill = document.getElementById('progress-fill');
  var nextEl = document.getElementById('next');

  var programs = [];       // { start, end, from, to, title, row }, times as in Cairo.now()
  var loadedDay = null;    // the broadcast day shown
  var loadedAt = -Infinity;
  var busy = false;
  var retryAt = 0;
  var current = -1;
  var scrolledAt = -Infinity; // when the listener last scrolled

  function minutes(text) {
    var m = /^(\d+):(\d+) (AM|PM)$/i.exec(text.trim());
    return (m[1] % 12) * 60 + Number(m[2]) + (m[3].toUpperCase() === 'PM' ? 720 : 0);
  }

  // The list starts around 1 AM and ends after midnight, so a time earlier than
  // the one before it belongs to the next calendar day.
  function parse(items, day) {
    var shift = 0;
    var previous = -1;
    var result = items.map(function (item) {
      var from = minutes(item.fromTime);
      var to = minutes(item.toTime);
      if (from < previous) { shift += DAY; }
      previous = from;
      return {
        start: day + shift + from * MINUTE,
        // "01:28" means until the end of that minute
        end: day + shift + (to + 1) * MINUTE + (to < from ? DAY : 0),
        from: item.fromTime.trim().toUpperCase(),
        to: item.toTime.trim().toUpperCase(),
        title: item.title.trim()
      };
    });
    result.forEach(function (p, i) {
      if (result[i + 1]) { p.end = Math.min(p.end, result[i + 1].start); }
    });
    return result;
  }

  function fetchDay(day) {
    return fetch(window.APP_CONFIG.scheduleUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Date: new Date(day).toISOString().slice(0, 10) })
    }).then(function (res) {
      if (!res.ok) { throw new Error('schedule: HTTP ' + res.status); }
      return res.json();
    }).then(function (reply) {
      return parse(reply.data || [], day);
    });
  }

  // Just after midnight the running programme is still in yesterday's list.
  function fetchCurrent(now) {
    var today = Math.floor(now / DAY) * DAY;
    return fetchDay(today).then(function (list) {
      if (list.length && list[0].start <= now) { return { day: today, list: list }; }
      return fetchDay(today - DAY).then(function (earlier) {
        return { day: today - DAY, list: earlier };
      });
    });
  }

  // Keeps "03:00 PM" in that order inside Arabic text.
  function ltr(text) { return '\u2066' + text + '\u2069'; }

  function element(tag, className, text) {
    var el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  function show(result) {
    listEl.textContent = '';
    programs = result.list;
    programs.forEach(function (p) {
      p.row = document.createElement('li');
      p.row.appendChild(element('span', 'time', p.from));
      p.row.appendChild(element('span', 'title', p.title));
      p.row.appendChild(element('span', 'duration', Math.round((p.end - p.start) / MINUTE) + ' د'));
      listEl.appendChild(p.row);
    });
    loadedDay = result.day;
    current = -1;
  }

  function load(now) {
    busy = true;
    fetchCurrent(now).then(function (result) {
      if (!result.list.length) { throw new Error('schedule: empty list'); }
      show(result);
      loadedAt = Date.now();
      messageEl.textContent = '';
    }).catch(function (err) {
      console.warn(err.message);
      retryAt = Date.now() + RETRY_MS;
      if (!programs.length) { messageEl.textContent = 'تعذر تحميل البرامج، تجري إعادة المحاولة…'; }
    }).then(function () {
      busy = false;
      update();
    });
  }

  function findCurrent(now) {
    for (var i = programs.length - 1; i >= 0; i -= 1) {
      if (programs[i].start <= now) { return now < programs[i].end ? i : -1; }
    }
    return -1;
  }

  // Keeps the current programme a third of the way down, unless the listener
  // has just scrolled. Checked every second because the list can change size.
  function followCurrent() {
    if (current < 0 || Date.now() - scrolledAt < FOLLOW_MS) { return; }
    var row = programs[current].row;
    var top = row.offsetTop - (listEl.clientHeight - row.offsetHeight) / 3;
    top = Math.round(top / row.offsetHeight) * row.offsetHeight; // no half rows
    top = Math.max(0, Math.min(top, listEl.scrollHeight - listEl.clientHeight));
    var distance = Math.abs(listEl.scrollTop - top);
    if (distance > 2) {
      listEl.scrollTo({ top: top, behavior: distance > listEl.clientHeight ? 'auto' : 'smooth' });
    }
  }

  function showCurrent(now) {
    var index = findCurrent(now);
    if (index !== current || !nowTitle.textContent) {
      current = index;
      programs.forEach(function (p, i) {
        p.row.className = i === index ? 'current' : (p.end <= now ? 'past' : '');
      });
      var p = programs[index];
      nowTitle.textContent = p ? p.title : 'إذاعة القرآن الكريم';
      nowTimes.textContent = p ? 'من ' + ltr(p.from) + ' إلى ' + ltr(p.to) : '';
    }
    var upcoming = programs.filter(function (q) { return q.start > now; })[0];
    nextEl.textContent = upcoming ? 'التالي: ' + upcoming.title : '';
    bar.style.visibility = index < 0 ? 'hidden' : 'visible';
    if (index < 0) { nowLeft.textContent = ''; return; }
    var running = programs[index];
    var part = (now - running.start) / (running.end - running.start);
    barFill.style.width = (part * 100).toFixed(2) + '%';
    nowLeft.textContent = 'متبقي ' + Math.ceil((running.end - now) / MINUTE) + ' د';
  }

  function update() {
    var now = window.Cairo.now().getTime();
    var finished = programs.length && now >= programs[programs.length - 1].end;
    var stale = loadedDay === null || finished || Date.now() - loadedAt > RELOAD_MS;
    if (stale && !busy && Date.now() >= retryAt) { load(now); }
    if (programs.length) { showCurrent(now); }
    followCurrent();
  }

  document.addEventListener('keydown', function (e) {
    if (e.keyCode !== KEY.UP && e.keyCode !== KEY.DOWN) { return; }
    e.preventDefault();
    if (!programs.length) { return; }
    scrolledAt = Date.now();
    listEl.scrollBy({ top: (e.keyCode === KEY.UP ? -1 : 1) * 5 * listEl.firstChild.offsetHeight, behavior: 'smooth' });
  });
  listEl.addEventListener('wheel', function () { scrolledAt = Date.now(); });

  setInterval(update, 1000);
  update();
}());
