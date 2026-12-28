// Cairo time, the digital clock and the two dates.
(function () {
  'use strict';

  var HOUR = 3600000;
  var DAY = 24 * HOUR;
  var WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

  // Start (UTC midnight) of the last given weekday in a month.
  function lastWeekday(year, month, weekday) {
    var last = new Date(Date.UTC(year, month + 1, 0));
    return last.getTime() - ((last.getUTCDay() - weekday + 7) % 7) * DAY;
  }

  // Egypt's summer time runs from the last Friday of April to the end of the
  // last Thursday of October. It returned in 2023, which webOS 22 does not know.
  function cairoOffset(ms) {
    var year = new Date(ms).getUTCFullYear();
    var from = lastWeekday(year, 3, 5) - 2 * HOUR;
    var to = lastWeekday(year, 9, 4) + DAY - 3 * HOUR;
    return (ms >= from && ms < to ? 3 : 2) * HOUR;
  }

  // A Date whose getUTC... methods give the time in Cairo.
  function cairoNow() {
    var ms = Date.now();
    return new Date(ms + cairoOffset(ms));
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // Night mode hides the seconds.
  function timeHtml(date) {
    var h = date.getUTCHours();
    return pad(h % 12 || 12) + ':' + pad(date.getUTCMinutes()) +
      '<span class="seconds">:' + pad(date.getUTCSeconds()) + '</span>' +
      (h < 12 ? ' AM' : ' PM');
  }

  var hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
    day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC'
  });

  function miladiText(date) {
    return date.getUTCDate() + ' ' + MONTHS[date.getUTCMonth()] + ' ' + date.getUTCFullYear();
  }

  function hijriText(date) {
    var hijri = {};
    var shifted = new Date(date.getTime() + window.APP_CONFIG.hijriOffsetDays * DAY);
    hijriFormat.formatToParts(shifted).forEach(function (part) { hijri[part.type] = part.value; });
    return hijri.day + ' ' + HIJRI_MONTHS[hijri.month - 1] + ' ' + hijri.year;
  }

  var clockEl = document.getElementById('clock');
  var dayEl = document.getElementById('date-day');
  var miladiEl = document.getElementById('date-miladi');
  var hijriEl = document.getElementById('date-hijri');

  function tick() {
    var now = cairoNow();
    clockEl.innerHTML = timeHtml(now);
    dayEl.textContent = WEEKDAYS[now.getUTCDay()];
    miladiEl.textContent = miladiText(now);
    hijriEl.textContent = hijriText(now);
    setTimeout(tick, 1000 - Date.now() % 1000);
  }
  tick();

  window.Cairo = { now: cairoNow, offset: cairoOffset };
}());
