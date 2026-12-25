/**
 * StudySprint — Module 3 Tab: Focus Mode Timer
 * Dedicated distraction-free study & break timer with customizable durations,
 * Start / Pause / Resume / Reset controls, subject/task selection, wall-clock
 * accuracy, and duplicate-proof logging directly into Progress Tracking.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml, todayISO, uid, formatDuration } = global.StudySprint.utils;
  const ui = global.StudySprint.ui;

  // Persistent in-memory timer state so switching tabs doesn't lose an active sprint
  const timer = {
    phase: 'study', // 'study' | 'break'
    status: 'idle', // 'idle' | 'running' | 'paused' | 'completed'
    studyMinutes: 25,
    breakMinutes: 5,
    remainingMs: 25 * 60 * 1000,
    totalMs: 25 * 60 * 1000,
    endTimeMs: null,
    elapsedStudyMs: 0,
    runStartMs: null,
    runId: null,
    lastLoggedRunId: null,
    selectedSubjectId: '',
    selectedTaskId: '',
    customLabel: '',
    intervalId: null,
    activeContainer: null,
    activeCtx: null,
  };

  function formatMMSS(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function clearTick() {
    if (timer.intervalId) {
      clearInterval(timer.intervalId);
      timer.intervalId = null;
    }
  }

  function updateTitle() {
    if (timer.status === 'running') {
      document.title = `${formatMMSS(timer.remainingMs)} · ${timer.phase === 'study' ? 'Focus' : 'Break'} — StudySprint`;
    }
  }

  function logStudySession(ctx, durationMinutes, runId) {
    if (!runId) return { ok: false, reason: 'No active study session to log.' };
    const state = ctx.state;
    state.focusLogs = Array.isArray(state.focusLogs) ? state.focusLogs : [];

    // Hard duplicate guard: check both focusLogs and existing sessions
    const alreadyLogged =
      timer.lastLoggedRunId === runId ||
      state.focusLogs.includes(runId) ||
      state.sessions.some((s) => s.focusRunId === runId);

    if (alreadyLogged) {
      return { ok: false, reason: 'This focus session was already logged — duplicate prevented.' };
    }

    const mins = Math.max(1, Math.min(240, Math.round(durationMinutes)));
    const task = timer.selectedTaskId ? state.tasks.find((t) => t.id === timer.selectedTaskId) : null;
    const subjectId = task ? task.subjectId : timer.selectedSubjectId || state.subjects[0]?.id || '';
    const topicLabel =
      (timer.customLabel && timer.customLabel.trim()) ||
      (task ? `Focus sprint: ${task.title}` : 'Focus Mode study sprint');

    const now = new Date();
    const endH = String(now.getHours()).padStart(2, '0');
    const endM = String(now.getMinutes()).padStart(2, '0');
    const startDt = new Date(now.getTime() - mins * 60000);
    const startH = String(startDt.getHours()).padStart(2, '0');
    const startM = String(startDt.getMinutes()).padStart(2, '0');

    state.sessions.push({
      id: uid('sess'),
      subjectId,
      taskId: task ? task.id : null,
      topic: topicLabel,
      date: todayISO(),
      durationMinutes: mins,
      timeSlot: `${startH}:${startM}–${endH}:${endM}`,
      completed: true,
      source: 'focus',
      focusRunId: runId,
      reason: 'Logged from Focus Mode timer',
      isSample: false,
    });
    state.focusLogs.push(runId);
    timer.lastLoggedRunId = runId;
    ctx.commit({ rerender: false });
    return { ok: true, mins, topicLabel };
  }

  function updateVisualTick() {
    const container = timer.activeContainer;
    if (!container || !document.body.contains(container)) return;
    const timeEl = container.querySelector('#focus-time-display');
    const ringEl = container.querySelector('#focus-ring-progress');
    const stateLabelEl = container.querySelector('#focus-phase-status');
    const circ = 2 * Math.PI * 102;
    const progress = timer.totalMs > 0 ? 1 - timer.remainingMs / timer.totalMs : 0;

    if (timeEl) timeEl.textContent = formatMMSS(timer.remainingMs);
    if (ringEl) ringEl.style.strokeDashoffset = (circ * (1 - Math.max(0, Math.min(1, progress)))).toFixed(2);
    if (stateLabelEl) {
      if (timer.status === 'running') {
        stateLabelEl.textContent = timer.phase === 'study' ? 'Focusing… stay calm and steady' : 'Break time — stretch & recharge';
      } else if (timer.status === 'paused') {
        stateLabelEl.textContent = 'Paused — resume whenever ready';
      } else if (timer.status === 'completed') {
        stateLabelEl.textContent = timer.phase === 'study' ? 'Study sprint finished!' : 'Break finished!';
      } else {
        stateLabelEl.textContent = timer.phase === 'study' ? 'Ready to start your sprint' : 'Ready for a short break';
      }
    }
    updateTitle();
  }

  function startTick() {
    clearTick();
    timer.intervalId = setInterval(() => {
      if (timer.status !== 'running' || !timer.endTimeMs) return;
      const now = Date.now();
      timer.remainingMs = Math.max(0, timer.endTimeMs - now);

      if (timer.remainingMs <= 0) {
        clearTick();
        timer.status = 'completed';
        timer.endTimeMs = null;

        if (timer.phase === 'study' && timer.activeCtx) {
          const logged = logStudySession(timer.activeCtx, timer.studyMinutes, timer.runId);
          if (logged.ok) {
            ui.toast(`Sprint logged: ${logged.mins} min saved to Progress Tracking!`, 'success');
          }
          document.title = 'Focus Complete — StudySprint';
        } else {
          ui.toast('Break complete! Ready for another calm study sprint.', 'info');
          document.title = 'Break Complete — StudySprint';
        }

        if (timer.activeContainer && document.body.contains(timer.activeContainer) && timer.activeCtx) {
          render(timer.activeContainer, timer.activeCtx);
        }
        return;
      }

      updateVisualTick();
    }, 250);
  }

  function syncDefaultsFromPrefs(state) {
    if (timer.status === 'idle' && timer.elapsedStudyMs === 0) {
      timer.studyMinutes = Math.min(120, Math.max(5, Number(state.preferences.focusStudyMinutes) || 25));
      timer.breakMinutes = Math.min(30, Math.max(1, Number(state.preferences.focusBreakMinutes) || 5));
      timer.totalMs = (timer.phase === 'study' ? timer.studyMinutes : timer.breakMinutes) * 60 * 1000;
      timer.remainingMs = timer.totalMs;
    }
    if (!timer.selectedSubjectId || !state.subjects.some((s) => s.id === timer.selectedSubjectId)) {
      timer.selectedSubjectId = state.subjects[0]?.id || '';
    }
    if (timer.selectedTaskId && !state.tasks.some((t) => t.id === timer.selectedTaskId)) {
      timer.selectedTaskId = '';
    }
  }

  function render(container, ctx) {
    const { state, helpers } = ctx;
    timer.activeContainer = container;
    timer.activeCtx = ctx;
    syncDefaultsFromPrefs(state);

    const circ = 2 * Math.PI * 102;
    const progress = timer.totalMs > 0 ? 1 - timer.remainingMs / timer.totalMs : 0;
    const dashOffset = (circ * (1 - Math.max(0, Math.min(1, progress)))).toFixed(2);
    const isBreak = timer.phase === 'break';
    const pendingTasks = state.tasks.filter((t) => !t.completed);
    const recentFocus = state.sessions
      .filter((s) => s.source === 'focus' || s.focusRunId)
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.timeSlot || '').localeCompare(a.timeSlot || ''))
      .slice(0, 6);

    const todayFocusMin = state.sessions
      .filter((s) => s.date === todayISO() && (s.source === 'focus' || s.focusRunId))
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

    const canManualLog =
      timer.phase === 'study' &&
      timer.runId &&
      timer.lastLoggedRunId !== timer.runId &&
      !state.focusLogs?.includes(timer.runId) &&
      (timer.status === 'paused' || timer.status === 'completed') &&
      timer.totalMs - timer.remainingMs >= 60 * 1000;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 3 · Revision Planner</span>
        <div class="module-tabs" role="tablist" aria-label="Revision Planner views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="revision-plan">${icon('calendar')} Weekly Plan</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="spaced-repetition">${icon('brain')} Spaced Repetition</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="focus-mode">${icon('timer')} Focus Mode</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Focus Mode</h1>
          <p class="page-header__subtitle">A calm study &amp; break timer that logs completed sessions to Progress Tracking without duplicate time records.</p>
        </div>
        <div class="flex items-center gap-2">
          <span class="badge badge--done">${icon('clock')} ${formatDuration(todayFocusMin)} focused today</span>
        </div>
      </header>

      <section class="grid-planner">
        <div class="card focus-stage ${isBreak ? 'is-break' : ''}">
          <div class="segmented mb-3" role="group" aria-label="Timer mode">
            <button type="button" class="segmented__btn ${!isBreak ? 'is-active' : ''}" data-phase="study">${icon('timer')} Study</button>
            <button type="button" class="segmented__btn ${isBreak ? 'is-active' : ''}" data-phase="break">${icon('coffee')} Break</button>
          </div>

          <div class="focus-ring-wrap" aria-live="off">
            <svg class="focus-ring" width="236" height="236" viewBox="0 0 236 236" role="img" aria-label="Focus timer progress ring">
              <circle cx="118" cy="118" r="102" fill="none" stroke="#dceee4" stroke-width="14" />
              <circle
                id="focus-ring-progress"
                cx="118"
                cy="118"
                r="102"
                fill="none"
                stroke="${isBreak ? '#5aa897' : '#1b5e43'}"
                stroke-width="14"
                stroke-linecap="round"
                stroke-dasharray="${circ.toFixed(2)}"
                stroke-dashoffset="${dashOffset}"
                transform="rotate(-90 118 118)"
              />
            </svg>
            <div class="focus-ring__center">
              <div class="focus-time" id="focus-time-display">${formatMMSS(timer.remainingMs)}</div>
              <div class="focus-phase-badge">${isBreak ? 'Short Break' : 'Study Sprint'}</div>
            </div>
          </div>

          <p class="text-secondary text-sm mb-3" id="focus-phase-status">
            ${
              timer.status === 'running'
                ? isBreak
                  ? 'Break time — stretch & recharge'
                  : 'Focusing… stay calm and steady'
                : timer.status === 'paused'
                ? 'Paused — resume whenever ready'
                : timer.status === 'completed'
                ? isBreak
                  ? 'Break finished!'
                  : 'Study sprint finished!'
                : isBreak
                ? 'Ready for a short break'
                : 'Ready to start your sprint'
            }
          </p>

          <div class="focus-controls">
            ${
              timer.status === 'idle' || timer.status === 'completed'
                ? `<button type="button" class="btn btn--primary" data-timer-action="start">${icon('play')} Start ${isBreak ? 'Break' : 'Focus'}</button>`
                : timer.status === 'running'
                ? `<button type="button" class="btn btn--primary" data-timer-action="pause">${icon('pause')} Pause</button>`
                : `<button type="button" class="btn btn--primary" data-timer-action="resume">${icon('play')} Resume</button>`
            }
            <button type="button" class="btn btn--secondary" data-timer-action="reset">${icon('rotateCcw')} Reset</button>
          </div>

          ${
            canManualLog
              ? `<div class="mt-3">
                  <button type="button" class="btn btn--soft btn--sm" data-timer-action="log-early">
                    ${icon('checkCircle')} Finish &amp; Log ${Math.max(1, Math.round((timer.totalMs - timer.remainingMs) / 60000))}m Early
                  </button>
                </div>`
              : timer.status === 'completed' && !isBreak && timer.lastLoggedRunId === timer.runId
              ? `<div class="badge badge--done mt-3">${icon('check')} Logged once to Progress Tracking (duplicate protected)</div>`
              : ''
          }
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('settings')} Session Setup &amp; Presets</h2>
              <p class="card__subtitle">Choose what you are studying and customize timer lengths</p>
            </div>
          </div>

          <div class="form-group mb-3">
            <span class="form-label">Quick presets</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn btn--soft btn--sm" data-preset="25-5">Classic 25 / 5</button>
              <button type="button" class="btn btn--soft btn--sm" data-preset="45-10">Deep 45 / 10</button>
              <button type="button" class="btn btn--soft btn--sm" data-preset="50-10">Sprint 50 / 10</button>
            </div>
          </div>

          <div class="form-grid mb-3">
            <div class="form-group">
              <label class="form-label" for="focus-study-mins">Study timer (minutes)</label>
              <input type="number" id="focus-study-mins" class="input" min="5" max="120" step="5" value="${timer.studyMinutes}" ${timer.status === 'running' ? 'disabled' : ''} />
            </div>
            <div class="form-group">
              <label class="form-label" for="focus-break-mins">Break timer (minutes)</label>
              <input type="number" id="focus-break-mins" class="input" min="1" max="30" step="1" value="${timer.breakMinutes}" ${timer.status === 'running' ? 'disabled' : ''} />
            </div>
          </div>

          <div class="form-group mb-3">
            <label class="form-label" for="focus-subject">Subject</label>
            <select id="focus-subject" class="select">
              ${
                state.subjects.length
                  ? state.subjects
                      .map((s) => `<option value="${escapeHtml(s.id)}" ${timer.selectedSubjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`)
                      .join('')
                  : '<option value="">No subjects yet (create one in Subjects & Tasks)</option>'
              }
            </select>
          </div>

          <div class="form-group mb-3">
            <label class="form-label" for="focus-task">Linked task (optional)</label>
            <select id="focus-task" class="select">
              <option value="">General study sprint</option>
              ${pendingTasks
                .map(
                  (t) =>
                    `<option value="${escapeHtml(t.id)}" ${timer.selectedTaskId === t.id ? 'selected' : ''}>${escapeHtml(t.title)} (${escapeHtml(helpers.getSubjectName(t.subjectId))})</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="focus-label">Session note / topic (optional)</label>
            <input type="text" id="focus-label" class="input" maxlength="90" placeholder="e.g., Practice past paper Q1–Q4" value="${escapeHtml(timer.customLabel)}" />
            <span class="form-hint">${icon('shield')} Duplicate guard: each sprint run gets a unique ID and can only be logged once.</span>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card__header">
          <div>
            <h2 class="card__title">${icon('clock')} Recent Focus Sessions</h2>
            <p class="card__subtitle">Completed Focus Mode sprints saved directly into Progress Tracking</p>
          </div>
          <button type="button" class="btn btn--ghost btn--sm" data-go-tab="progress">View Progress ${icon('arrowRight')}</button>
        </div>
        ${
          recentFocus.length
            ? `<div class="item-list">
                ${recentFocus
                  .map((s) => {
                    const subj = helpers.getSubject(s.subjectId);
                    return `
                      <div class="sr-inline-row">
                        <div style="min-width:0;flex:1;">
                          <div class="font-semibold" style="font-size:0.92rem;">${escapeHtml(s.topic)}</div>
                          <div class="task-row__meta" style="margin-top:3px;">
                            <span class="text-secondary text-sm">${escapeHtml(subj ? subj.name : 'General')}</span>
                            <span class="meta-inline">${escapeHtml(s.date)}${s.timeSlot ? ` · ${escapeHtml(s.timeSlot)}` : ''}</span>
                          </div>
                        </div>
                        <span class="badge badge--done">${formatDuration(s.durationMinutes)}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<div class="empty-state" style="padding:24px;">
                <div class="empty-state__icon">${icon('timer')}</div>
                <div class="empty-state__title">No completed focus sprints logged yet</div>
                <div class="empty-state__text">Start the timer above and complete a sprint (or log early after 1 minute) to see it recorded here and in Progress Tracking.</div>
              </div>`
        }
      </section>
    `;

    // Wire sub-tabs
    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });

    // Phase switch
    container.querySelectorAll('[data-phase]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextPhase = btn.getAttribute('data-phase');
        if (nextPhase === timer.phase) return;
        clearTick();
        timer.phase = nextPhase;
        timer.status = 'idle';
        timer.endTimeMs = null;
        timer.runId = null;
        timer.totalMs = (nextPhase === 'study' ? timer.studyMinutes : timer.breakMinutes) * 60 * 1000;
        timer.remainingMs = timer.totalMs;
        render(container, ctx);
      });
    });

    // Presets
    container.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [s, b] = btn.getAttribute('data-preset').split('-').map(Number);
        clearTick();
        timer.studyMinutes = s;
        timer.breakMinutes = b;
        state.preferences.focusStudyMinutes = s;
        state.preferences.focusBreakMinutes = b;
        timer.status = 'idle';
        timer.endTimeMs = null;
        timer.runId = null;
        timer.totalMs = (timer.phase === 'study' ? s : b) * 60 * 1000;
        timer.remainingMs = timer.totalMs;
        ctx.commit({ rerender: false });
        render(container, ctx);
      });
    });

    // Timer controls
    container.querySelectorAll('[data-timer-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-timer-action');
        if (action === 'start') {
          timer.totalMs = (timer.phase === 'study' ? timer.studyMinutes : timer.breakMinutes) * 60 * 1000;
          timer.remainingMs = timer.totalMs;
          timer.endTimeMs = Date.now() + timer.remainingMs;
          timer.runStartMs = Date.now();
          timer.runId = timer.phase === 'study' ? uid('focusrun') : null;
          timer.status = 'running';
          startTick();
          render(container, ctx);
        } else if (action === 'pause') {
          clearTick();
          if (timer.endTimeMs) timer.remainingMs = Math.max(0, timer.endTimeMs - Date.now());
          timer.endTimeMs = null;
          timer.status = 'paused';
          document.title = 'Paused — StudySprint';
          render(container, ctx);
        } else if (action === 'resume') {
          timer.endTimeMs = Date.now() + timer.remainingMs;
          timer.status = 'running';
          startTick();
          render(container, ctx);
        } else if (action === 'reset') {
          clearTick();
          timer.status = 'idle';
          timer.endTimeMs = null;
          timer.runId = null;
          timer.totalMs = (timer.phase === 'study' ? timer.studyMinutes : timer.breakMinutes) * 60 * 1000;
          timer.remainingMs = timer.totalMs;
          document.title = 'Focus Mode — StudySprint';
          render(container, ctx);
        } else if (action === 'log-early') {
          const elapsedMin = Math.max(1, Math.round((timer.totalMs - timer.remainingMs) / 60000));
          const res = logStudySession(ctx, elapsedMin, timer.runId);
          if (res.ok) {
            clearTick();
            timer.status = 'completed';
            timer.endTimeMs = null;
            ui.toast(`Logged ${res.mins} min focus session to Progress Tracking!`, 'success');
          } else {
            ui.toast(res.reason, 'info');
          }
          render(container, ctx);
        }
      });
    });

    // Inputs
    const studyIn = container.querySelector('#focus-study-mins');
    const breakIn = container.querySelector('#focus-break-mins');
    if (studyIn) {
      studyIn.addEventListener('change', (e) => {
        const val = Math.min(120, Math.max(5, Number(e.target.value) || 25));
        timer.studyMinutes = val;
        state.preferences.focusStudyMinutes = val;
        if (timer.phase === 'study' && timer.status !== 'running') {
          timer.totalMs = val * 60 * 1000;
          timer.remainingMs = timer.totalMs;
        }
        ctx.commit({ rerender: false });
        render(container, ctx);
      });
    }
    if (breakIn) {
      breakIn.addEventListener('change', (e) => {
        const val = Math.min(30, Math.max(1, Number(e.target.value) || 5));
        timer.breakMinutes = val;
        state.preferences.focusBreakMinutes = val;
        if (timer.phase === 'break' && timer.status !== 'running') {
          timer.totalMs = val * 60 * 1000;
          timer.remainingMs = timer.totalMs;
        }
        ctx.commit({ rerender: false });
        render(container, ctx);
      });
    }

    const subjSel = container.querySelector('#focus-subject');
    if (subjSel) {
      subjSel.addEventListener('change', (e) => {
        timer.selectedSubjectId = e.target.value;
      });
    }
    const taskSel = container.querySelector('#focus-task');
    if (taskSel) {
      taskSel.addEventListener('change', (e) => {
        timer.selectedTaskId = e.target.value;
        const t = state.tasks.find((item) => item.id === e.target.value);
        if (t && subjSel) {
          timer.selectedSubjectId = t.subjectId;
          subjSel.value = t.subjectId;
        }
      });
    }
    const labelIn = container.querySelector('#focus-label');
    if (labelIn) {
      labelIn.addEventListener('input', (e) => {
        timer.customLabel = e.target.value;
      });
    }
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.focusMode = { render };
})(window);
