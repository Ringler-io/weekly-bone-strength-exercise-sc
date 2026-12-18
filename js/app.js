/* Weekly Bone Strength Exercise Schedule
   Ticks for the current week are kept on this phone and start fresh each Monday.
   Every finished day is also saved as a dated record in a history list that
   is kept from week to week. Everything is stored on the phone itself, so it
   works with no signal, and every tap is written straight away. */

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
    { dow: 1, name: 'Monday', offset: 0 },
    { dow: 2, name: 'Tuesday', offset: 1 },
    { dow: 4, name: 'Thursday', offset: 3 },
    { dow: 6, name: 'Saturday', offset: 5 }
  ];

  var TOTAL = EXERCISES.length * SETS;
  var DAY_MS = 86400000;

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

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function ymdUTC(ms) {
    var dt = new Date(ms);
    return dt.getUTCFullYear() + '-' + pad(dt.getUTCMonth() + 1) + '-' + pad(dt.getUTCDate());
  }

  var today = todayInZone();
  var todayMs = Date.UTC(today.y, today.m - 1, today.d);
  var mondayMs = todayMs - ((today.dow + 6) % 7) * DAY_MS; // days since Monday
  var WEEK = ymdUTC(mondayMs);

  // the calendar date (YYYY-MM-DD) of a workout day in the current week
  function dateForDay(day) {
    return ymdUTC(mondayMs + day.offset * DAY_MS);
  }

  /* ---------- storage (on this phone, works offline) ---------- */

  // Each value is written under a main key and a backup key, and read back to
  // confirm it landed. If one key is ever lost or damaged the other is used.
  function storeGet(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return null; }
  }

  function storeSet(k, v) {
    try {
      window.localStorage.setItem(k, v);
      return storeGet(k) === v;
    } catch (e) { return false; }
  }

  function storageAvailable() {
    try {
      var probe = '__bone_probe__';
      window.localStorage.setItem(probe, '1');
      var ok = window.localStorage.getItem(probe) === '1';
      window.localStorage.removeItem(probe);
      return ok;
    } catch (e) { return false; }
  }

  var CAN_STORE = storageAvailable();

  var TICKS_KEY = 'bone-strength-ticks-v2';
  var TICKS_BAK = 'bone-strength-ticks-v2-backup';
  var OLD_TICKS_KEY = 'bone-strength-ticks-v1';
  var OLD_TICKS_BAK = 'bone-strength-ticks-v1-backup';
  var HIST_KEY = 'bone-strength-history-v1';
  var HIST_BAK = 'bone-strength-history-v1-backup';

  function readJSON(keys) {
    for (var i = 0; i < keys.length; i++) {
      var raw = storeGet(keys[i]);
      if (!raw) continue;
      try {
        var v = JSON.parse(raw);
        if (v && typeof v === 'object') return v;
      } catch (e) { /* damaged copy — try the next one */ }
    }
    return null;
  }

  function writeJSON(keys, value) {
    var text = JSON.stringify(value);
    var ok = false;
    for (var i = 0; i < keys.length; i++) {
      if (storeSet(keys[i], text)) ok = true;
    }
    return ok;
  }

  /* ---------- saved ticks for this week ---------- */

  var state = { week: WEEK, ticks: {} };

  var savedTicks = readJSON([TICKS_KEY, TICKS_BAK]);
  if (savedTicks && savedTicks.week === WEEK && savedTicks.ticks) {
    state.ticks = savedTicks.ticks;
  } else if (!savedTicks) {
    // One-time carry-over: read the previous version's key and bring this
    // week's ticks across. Anything from an older week is left behind.
    var old = readJSON([OLD_TICKS_KEY, OLD_TICKS_BAK]);
    if (old) {
      var oldTicks = null;
      if (old.ticks && typeof old.ticks === 'object' && (!old.week || old.week === WEEK)) {
        oldTicks = old.ticks;
      } else if (!old.ticks && !old.week) {
        oldTicks = old; // previous version stored the tick map on its own
      }
      if (oldTicks) {
        var carried = {};
        for (var ok in oldTicks) {
          if (/^\d+-\d+-\d+$/.test(ok) && oldTicks[ok]) carried[ok] = true;
        }
        state.ticks = carried;
      }
    }
  }

  function saveTicks() {
    state.week = WEEK;
    writeJSON([TICKS_KEY, TICKS_BAK], state);
  }

  // Save the carried-over ticks under the new key straight away so the old
  // key is never read again, and so later clears stick.
  if (Object.keys(state.ticks).length) saveTicks();

  /* ---------- completed-day history ---------- */

  // { 'YYYY-MM-DD': { date, dow, day, at } }
  var history = readJSON([HIST_KEY, HIST_BAK]) || {};
  if (Array.isArray(history)) history = {};

  // keep only well-formed records
  (function cleanHistory() {
    for (var k in history) {
      var r = history[k];
      if (!r || typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) delete history[k];
    }
  })();

  function saveHistory() {
    writeJSON([HIST_KEY, HIST_BAK], history);
  }

  function isDayComplete(dow) {
    for (var xi = 0; xi < EXERCISES.length; xi++) {
      for (var s = 1; s <= SETS; s++) {
        if (!state.ticks[dow + '-' + xi + '-' + s]) return false;
      }
    }
    return true;
  }

  // Called after any tick changes: a fully ticked day becomes a dated record,
  // and a day that is no longer fully ticked loses its record.
  function syncRecord(day) {
    var date = dateForDay(day);
    var complete = isDayComplete(day.dow);
    var had = Object.prototype.hasOwnProperty.call(history, date);
    if (complete && !had) {
      history[date] = {
        date: date,
        dow: day.dow,
        day: day.name,
        at: new Date().toISOString()
      };
      saveHistory();
      renderHistory();
    } else if (!complete && had) {
      delete history[date];
      saveHistory();
      renderHistory();
    }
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

  /* ---------- history list ---------- */

  var historyEmpty = document.getElementById('historyEmpty');
  var historyList = document.getElementById('historyList');

  var monthFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  var dateFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric' });
  var DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function dateToMs(dateStr) {
    var p = dateStr.split('-');
    return Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
  }

  function renderHistory() {
    var records = [];
    for (var k in history) {
      var r = history[k];
      if (r && r.date) records.push(r);
    }
    records.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });

    if (!records.length) {
      historyEmpty.hidden = false;
      historyList.innerHTML = '';
      return;
    }
    historyEmpty.hidden = true;

    var out = '';
    var currentMonth = '';
    records.forEach(function (r) {
      var ms = dateToMs(r.date);
      var monthName = monthFmt.format(new Date(ms));
      var dayName = DOW_NAMES[new Date(ms).getUTCDay()];
      if (monthName !== currentMonth) {
        if (currentMonth) out += '</ul></div>';
        currentMonth = monthName;
        out += '<div class="hist-month"><h3 class="hist-month-name">' + esc(monthName) + '</h3><ul class="hist-list">';
      }
      out += '<li class="hist-item">' +
        '<span class="hist-check">' + CHECK + '</span>' +
        '<span class="hist-day">' + esc(dayName) + '</span>' +
        '<span class="hist-date">' + esc(dateFmt.format(new Date(ms))) + '</span>' +
        '</li>';
    });
    out += '</ul></div>';
    historyList.innerHTML = out;
  }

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
      prog.querySelector('.pct').textContent = done === TOTAL ? 'All done · saved' : pct + '%';
      prog.querySelector('.bar i').style.width = pct + '%';
      card.querySelector('[data-count="' + di + '"]').textContent = done + ' of ' + TOTAL;
    });
  }

  function dayByDow(dow) {
    for (var i = 0; i < WORKOUT_DAYS.length; i++) {
      if (WORKOUT_DAYS[i].dow === dow) return WORKOUT_DAYS[i];
    }
    return null;
  }

  for (var i = 0; i < boxes.length; i++) {
    (function (box) {
      var key = box.getAttribute('data-key');
      var dow = parseInt(key, 10);
      box.checked = !!state.ticks[key];
      box.parentNode.classList.toggle('on', box.checked);
      box.addEventListener('change', function () {
        if (box.checked) state.ticks[key] = true;
        else delete state.ticks[key];
        box.parentNode.classList.toggle('on', box.checked);
        saveTicks();               // written immediately, no signal needed
        refresh();
        syncRecord(dayByDow(dow));
      });
    })(boxes[i]);
  }

  function clearKeys(dow) {
    for (var k in state.ticks) {
      if (dow === null || k.indexOf(dow + '-') === 0) delete state.ticks[k];
    }
    saveTicks();
    for (var j = 0; j < boxes.length; j++) {
      boxes[j].checked = !!state.ticks[boxes[j].getAttribute('data-key')];
      boxes[j].parentNode.classList.toggle('on', boxes[j].checked);
    }
    refresh();
    WORKOUT_DAYS.forEach(function (day) {
      if (dow === null || day.dow === dow) syncRecord(day);
    });
  }

  host.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-clear]') : null;
    if (!btn) return;
    clearKeys(parseInt(btn.getAttribute('data-clear'), 10));
  });

  document.getElementById('resetWeek').addEventListener('click', function () {
    clearKeys(null);
  });

  // Make sure a finished day that was ticked before this update (including
  // ticks carried over from the previous version's key), or whose record
  // somehow went missing, is still recorded.
  WORKOUT_DAYS.forEach(function (day) { syncRecord(day); });

  refresh();
  renderHistory();

  if (!CAN_STORE) {
    var warn = document.getElementById('storageWarn');
    if (warn) warn.hidden = false;
  }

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

  /* ---------- offline copy of the page (service worker) ---------- */

  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    try {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    } catch (e) { /* not supported — the page still works */ }
  }
})();
