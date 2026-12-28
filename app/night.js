// Night mode: a dark screen with only the clock, the current programme and the
// next prayer. style.css hides everything else, so the texts stay up to date.
(function () {
  'use strict';

  // Any of these leaves night mode: the arrows, OK and Esc. The remote's Back
  // button does too, because night mode is a history entry.
  var KEYS = [13, 27, 37, 38, 39, 40];
  var openBtn = document.getElementById('night-open');

  function isOn() { return document.body.classList.contains('night'); }

  openBtn.addEventListener('click', function (e) {
    e.stopPropagation(); // or the listener below would leave at once
    history.pushState({ night: true }, '');
    document.body.classList.add('night');
  });

  window.addEventListener('popstate', function () {
    if (!isOn()) { return; }
    document.body.classList.remove('night');
    openBtn.focus();
  });

  document.addEventListener('click', function () {
    if (isOn()) { history.back(); }
  });
  // The key only leaves night mode; it must not also press or scroll something.
  document.addEventListener('keydown', function (e) {
    if (!isOn() || KEYS.indexOf(e.keyCode) < 0) { return; }
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) { history.back(); } // still holding the OK that turned it on
  }, true);
}());
