/**
 * StudySprint — Persistence Layer (Browser localStorage Repository)
 *
 * WHERE TO REPLACE WITH A BACKEND LATER:
 * -----------------------------------------------------------------
 * All read/write calls go through `storage.load()` and `storage.save()`.
 * To connect StudySprint to a real backend (e.g., Node/Express + PostgreSQL,
 * FastAPI + SQLite/Postgres, or Render Web Service + Render Postgres):
 *
 *   1. Replace `load()` with `await fetch('/api/study-data', { credentials: 'include' })`
 *   2. Replace `save(state)` with `await fetch('/api/study-data', { method: 'PUT', body: ... })`
 *      (or add granular endpoints like POST /api/tasks, PATCH /api/tasks/:id, etc.)
 *   3. Keep all secrets (DB credentials, JWT secrets, API keys) ONLY on the
 *      server in Render environment variables — never in frontend JS files.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'studysprint_state_v1';
  const { createEmptyState, createSampleState } = global.StudySprint.data;

  function sanitizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;

    const rawVersion = Number(raw.schemaVersion) || 1;
    const migrated = {
      schemaVersion: 2,
      hasSampleData: Boolean(raw.hasSampleData),
      sampleBannerDismissed: Boolean(raw.sampleBannerDismissed),
      profile: {
        name: typeof raw.profile?.name === 'string' && raw.profile.name.trim() ? raw.profile.name.trim() : 'Student',
        course: typeof raw.profile?.course === 'string' ? raw.profile.course.trim() : '',
        term: typeof raw.profile?.term === 'string' ? raw.profile.term.trim() : '',
      },
      preferences: {
        availableDays: Array.isArray(raw.preferences?.availableDays)
          ? raw.preferences.availableDays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          : base.preferences.availableDays,
        dailyMinutes: Math.min(600, Math.max(30, Number(raw.preferences?.dailyMinutes) || 120)),
        sessionLengthMinutes: Math.min(120, Math.max(20, Number(raw.preferences?.sessionLengthMinutes) || 45)),
        weeklyGoalHours: Math.min(80, Math.max(1, Number(raw.preferences?.weeklyGoalHours) || 10)),
        focusStudyMinutes: Math.min(120, Math.max(5, Number(raw.preferences?.focusStudyMinutes) || 25)),
        focusBreakMinutes: Math.min(30, Math.max(1, Number(raw.preferences?.focusBreakMinutes) || 5)),
        showMilestones: raw.preferences?.showMilestones !== false,
      },
      subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
      tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      exams: Array.isArray(raw.exams) ? raw.exams : [],
      sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
      topics: Array.isArray(raw.topics) ? raw.topics : [],
      reviewHistory: Array.isArray(raw.reviewHistory) ? raw.reviewHistory : [],
      focusLogs: Array.isArray(raw.focusLogs) ? raw.focusLogs : [],
    };

    // Non-destructive v1 -> v2 migration: only seed starter topics/reviews if the user
    // was still using the unmodified sample dataset (never inject fake data into personal workspaces).
    if (rawVersion < 2 && migrated.hasSampleData && migrated.topics.length === 0) {
      const sample = createSampleState();
      const validSubj = new Set(migrated.subjects.map((s) => s.id));
      migrated.topics = sample.topics.filter((t) => validSubj.has(t.subjectId));
      migrated.reviewHistory = sample.reviewHistory.filter((r) => validSubj.has(r.subjectId));
    }

    return migrated;
  }

  function isAvailable() {
    try {
      const testKey = '__studysprint_test__';
      global.localStorage.setItem(testKey, '1');
      global.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  function load() {
    if (!isAvailable()) {
      return createSampleState();
    }
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // First launch: initialize with realistic sample data
        const sample = createSampleState();
        save(sample);
        return sample;
      }
      const parsed = JSON.parse(raw);
      return sanitizeState(parsed);
    } catch (err) {
      console.warn('StudySprint could not read saved data; loading sample data.', err);
      return createSampleState();
    }
  }

  function save(state) {
    if (!isAvailable()) return false;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('StudySprint failed to save data:', err);
      return false;
    }
  }

  function clear() {
    if (!isAvailable()) return;
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error('StudySprint failed to clear data:', err);
    }
  }

  function validateImport(data) {
    if (!data || typeof data !== 'object') {
      return { ok: false, error: 'The selected file does not contain valid JSON data.' };
    }
    if (!Array.isArray(data.subjects) || !Array.isArray(data.tasks) || !Array.isArray(data.exams)) {
      return { ok: false, error: 'Backup file is missing required StudySprint sections (subjects, tasks, exams).' };
    }
    return { ok: true, state: sanitizeState(data) };
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.storage = {
    STORAGE_KEY,
    isAvailable,
    load,
    save,
    clear,
    sanitizeState,
    validateImport,
  };
})(window);
