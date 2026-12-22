/**
 * StudySprint — Shared Date, Formatting, Validation & Safety Utilities
 * All dates use local calendar YYYY-MM-DD strings to avoid timezone drift.
 */
(function (global) {
  'use strict';

  const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // Display week Monday -> Sunday
  const WEEK_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  function uid(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix || 'id'}_${Date.now().toString(36)}_${rand}`;
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISODate(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function parseISODate(iso) {
    if (!iso || typeof iso !== 'string') return null;
    const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]) - 1;
    const d = Number(match[3]);
    const dt = new Date(y, m, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m || dt.getDate() !== d) return null;
    return dt;
  }

  function todayISO() {
    return toISODate(new Date());
  }

  function addDaysISO(iso, days) {
    const d = parseISODate(iso) || new Date();
    d.setDate(d.getDate() + days);
    return toISODate(d);
  }

  function diffDays(fromISO, toISO) {
    const a = parseISODate(fromISO);
    const b = parseISODate(toISO);
    if (!a || !b) return 0;
    const msPerDay = 86400000;
    const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / msPerDay);
  }

  function startOfWeekISO(iso) {
    const d = parseISODate(iso) || new Date();
    const day = d.getDay(); // 0=Sun..6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diffToMonday);
    return toISODate(d);
  }

  function getWeekDates(weekStartISO) {
    const start = startOfWeekISO(weekStartISO);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }

  function formatFullDate(iso) {
    const d = parseISODate(iso);
    if (!d) return '';
    return d.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }

  function formatShortDate(iso) {
    const d = parseISODate(iso);
    if (!d) return '';
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  }

  function formatDayMonth(iso) {
    const d = parseISODate(iso);
    if (!d) return '';
    return d.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  function formatWeekRange(weekStartISO) {
    const start = startOfWeekISO(weekStartISO);
    const end = addDaysISO(start, 6);
    const sDate = parseISODate(start);
    const eDate = parseISODate(end);
    if (!sDate || !eDate) return '';
    const sStr = sDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const eStr = eDate.toLocaleDateString(undefined, {
      month: sDate.getMonth() === eDate.getMonth() ? undefined : 'short',
      day: 'numeric',
      year: sDate.getFullYear() !== eDate.getFullYear() ? 'numeric' : undefined,
    });
    return `${sStr} – ${eStr}`;
  }

  function formatDuration(minutes) {
    const mins = Math.max(0, Math.round(Number(minutes) || 0));
    if (mins === 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  function formatHoursDecimal(minutes) {
    const hrs = (Math.max(0, Number(minutes) || 0)) / 60;
    if (hrs === 0) return '0';
    return hrs % 1 === 0 ? String(hrs) : hrs.toFixed(1);
  }

  function relativeDueLabel(iso, completed) {
    if (!iso) return 'No due date';
    if (completed) return formatShortDate(iso);
    const days = diffDays(todayISO(), iso);
    if (days < -1) return `${Math.abs(days)} days overdue`;
    if (days === -1) return '1 day overdue';
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    if (days <= 7) return `In ${days} days`;
    return formatShortDate(iso);
  }

  function isTaskOverdue(task) {
    if (!task || task.completed || !task.dueDate) return false;
    return diffDays(todayISO(), task.dueDate) < 0;
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#1b5e43').replace('#', '');
    if (clean.length !== 6) return `rgba(27, 94, 67, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function priorityRank(priority) {
    if (priority === 'high') return 3;
    if (priority === 'medium') return 2;
    return 1;
  }

  function downloadJSON(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.utils = {
    DAY_NAMES_SHORT,
    DAY_NAMES_FULL,
    WEEK_DAY_ORDER,
    uid,
    escapeHtml,
    toISODate,
    parseISODate,
    todayISO,
    addDaysISO,
    diffDays,
    startOfWeekISO,
    getWeekDates,
    formatFullDate,
    formatShortDate,
    formatDayMonth,
    formatWeekRange,
    formatDuration,
    formatHoursDecimal,
    relativeDueLabel,
    isTaskOverdue,
    hexToRgba,
    priorityRank,
    downloadJSON,
  };
})(window);
