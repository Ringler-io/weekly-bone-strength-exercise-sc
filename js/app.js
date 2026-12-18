/* Weekly Bone Strength Exercise Schedule
   Ticks are kept on this phone and start fresh each Monday. */

(function () {
  'use strict';

  var ZONE = 'America/Los_Angeles';
  var SETS = 3;

  var EXERCISES = [
    { name: 'Squat', detail: 'With resistance at the thighs', reps: '10 reps' },
    { name: 'Single leg heel raise', detail: 'Five-pound weight in the same-side hand', reps: '10 reps' },
    { name: 'Standing tricep extension', detail: 'With resistance', reps: '10 reps' },
    { name: 'Shoulder overhead press in flexion', detail: 'Dumbbells, five pounds', reps: '10 reps' },
    { name: 'Shoulder abduction', detail: 'Dumbbells, palms down, five pounds', reps: '10 reps' },
    { name: 'Push-up on a table', detail: '', reps: '10 reps' },
    { name: 'Sidestepping', detail: 'With resistance at the ankles', reps: '30 reps' },
    { name: 'Scaption', detail: 'Dumbbells, five pounds', reps: '10 reps' },
    { name: 'Standing high row', detail: 'With resistance', reps: '10 reps' }
  ];

  // Monday, Tuesday, Thursday, Saturday  (0 = Sunday)
  var WORKOUT_DAYS = [
    { dow: 1, name: 'Monday' },
    { dow: 2, name: 'Tuesday' },
    { dow: 4, name: 'Thursday' },
    { dow: 6, name: 'Saturday' }
  ];

  var TOTAL = EXERCISES.length * SETS;

  /* ---------- today, in the owner's time zone ---------- */

  function todayInZone() {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: ZONE, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'long'
    }).formatToParts(new Date());
    var get = function (t) {
      for (var i = 0; i < parts.length; i++) { if (parts[i].type === t) return parts[i].value; }
      return '';
    };
    var names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var weekday = get('weekday');
    return {
      y: parseInt(get('year'), 10),
      m: parseInt(get('month'), 10),
      d: parseInt(get('day'), 10),
      dow: Math.max(0, names.indexOf(weekday)),
      weekday: weekday
    };
  }

  var today = todayInZone();

  function weekId(t) {
    var utc = Date.UTC(t.y, t.m - 1, t.d);
    var back = (t.dow + 6) % 7; // days since Monday
    var mon = new Date(utc - back * 86400000);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return mon.getUTCFullYear() + '-' + p(mon.getUTCMonth() + 1) + '-' + p(mon.getUTCDate());
  }

  var WEEK = weekId(today);

  /* ---------- saved ticks ---------- */

  var KEY = 'bone-strength-ticks-v1';
  var state = { week: WEEK, ticks: {} };

  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && saved.week === WEEK && saved.ticks) state.ticks = saved.ticks;
    }
  } catch (e) { /* private browsing — ticks just won't be remembered */ }

  function save() {
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* ---------- build the page ---------- */

  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>';

  var CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // which card should be open: today if it's a workout day, otherwise the next one
  function dayToOpen() {
    var best = null, bestGap = 99;
    for (var i = 0; i < WORKOUT_DAYS.length; i++) {
      var gap = (WORKOUT_DAYS[i].dow - today.dow + 7) % 7;
      if (gap < bestGap) { bestGap = gap; best = WORKOUT_DAYS[i].dow; }
    }
    return best;
  }

  var openDow = dayToOpen();
  var host = document.getElementById('days');
  var html = '';

  WORKOUT_DAYS.forEach(function (day, di) {
    var isToday = day.dow === today.dow;
    var isOpen = day.dow === openDow;

    html += '<details class="card' + (isToday ? ' is-today' : '') + '" data-day="' + day.dow + '"' +
      (isOpen ? ' open' : '') + '>';
    html += '<summary>';
    html += '<div class="sum-text"><h2 class="day-name">' + day.name + '</h2>' +
      '<p class="day-sub"><span class="count" data-count="' + di + '">0 of ' + TOTAL + '</span> sets ticked</p></div>';
    if (isToday) html += '<span class="badge">Today</span>';
    html += CHEV;
    html += '</summary>';

    html += '<div class="card-body">';
    html += '<div class="progress" data-prog="' + di + '"><span class="pct">0%</span>' +
      '<span class="bar"><i></i></span></div>';
    html += '<ol class="ex">';

    EXERCISES.forEach(function (ex, xi) {
      html += '<li data-ex="' + di + '-' + xi + '">';
      html += '<div class="ex-head"><span class="ex-num">' + (xi + 1) + '</span>' +
        '<h3 class="ex-name">' + esc(ex.name) + '</h3></div>';
      if (ex.detail) html += '<p class="ex-detail">' + esc(ex.detail) + '</p>';
      html += '<span class="ex-reps">3 sets &middot; ' + esc(ex.reps) + '</span>';
      html += '<div class="sets">';
      for (var s = 1; s <= SETS; s++) {
        var id = day.dow + '-' + xi + '-' + s;
        html += '<label class="set">' +
          '<input type="checkbox" data-key="' + id + '"' +
          ' aria-label="' + esc(ex.name) + ', ' + day.name + ', set ' + s + '">' +
          '<span class="box">' + CHECK + '</span>' +
          '<span>Set ' + s + '</span></label>';
      }
      html += '</div></li>';
    });

    html += '</ol>';
    html += '<button type="button" class="day-clear" data-clear="' + day.dow + '">Clear ' + day.name + '</button>';
    html += '</div></details>';
  });

  host.innerHTML = html;

  /* ---------- wire it up ---------- */

  var boxes = host.querySelectorAll('input[type="checkbox"]');

  function refresh() {
    WORKOUT_DAYS.forEach(function (day, di) {
      var card = host.querySelector('[data-day="' + day.dow + '"]');
      var done = 0;
      for (var xi = 0; xi < EXERCISES.length; xi++) {
        var exDone = 0;
        for (var s = 1; s <= SETS; s++) {
          if (state.ticks[day.dow + '-' + xi + '-' + s]) { done++; exDone++; }
        }
        var li = card.querySelector('[data-ex="' + di + '-' + xi + '"]');
        if (li) li.classList.toggle('ex-done', exDone === SETS);
      }
      var pct = Math.round((done / TOTAL) * 100);
      var prog = card.querySelector('[data-prog="' + di + '"]');
      prog.classList.toggle('full', done === TOTAL);
      prog.querySelector('.pct').textContent = done === TOTAL ? 'All done' : pct + '%';
      prog.querySelector('.bar i').style.width = pct + '%';
      card.querySelector('[data-count="' + di + '"]').textContent = done + ' of ' + TOTAL;
    });
  }

  for (var i = 0; i < boxes.length; i++) {
    (function (box) {
      var key = box.getAttribute('data-key');
      box.checked = !!state.ticks[key];
      box.parentNode.classList.toggle('on', box.checked);
      box.addEventListener('change', function () {
        if (box.checked) state.ticks[key] = true;
        else delete state.ticks[key];
        box.parentNode.classList.toggle('on', box.checked);
        state.week = WEEK;
        save();
        refresh();
      });
    })(boxes[i]);
  }

  function clearKeys(dow) {
    for (var k in state.ticks) {
      if (dow === null || k.indexOf(dow + '-') === 0) delete state.ticks[k];
    }
    state.week = WEEK;
    save();
    for (var j = 0; j < boxes.length; j++) {
      boxes[j].checked = !!state.ticks[boxes[j].getAttribute('data-key')];
      boxes[j].parentNode.classList.toggle('on', boxes[j].checked);
    }
    refresh();
  }

  host.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-clear]') : null;
    if (!btn) return;
    clearKeys(parseInt(btn.getAttribute('data-clear'), 10));
  });

  document.getElementById('resetWeek').addEventListener('click', function () {
    clearKeys(null);
  });

  refresh();

  /* ---------- today line + week strip ---------- */

  var isWorkout = WORKOUT_DAYS.some(function (d) { return d.dow === today.dow; });
  var dateText = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, month: 'long', day: 'numeric'
  }).format(new Date());

  document.getElementById('today').innerHTML =
    '<b>' + esc(today.weekday) + ', ' + esc(dateText) + '</b> &middot; ' +
    (isWorkout ? 'workout day' : 'rest day');

  var strip = document.getElementById('week').children;
  if (strip[today.dow]) strip[today.dow].classList.add('is-today');
})();
