/**
 * StudySprint — Module 3: Exams & Revision Planner View
 * Manages upcoming exams, study availability settings, auto-generated weekly
 * revision plans (prioritizing earlier exams and upcoming deadlines), plus
 * manual session creation, editing/rescheduling, completion toggle, and deletion.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const {
    escapeHtml,
    todayISO,
    startOfWeekISO,
    addDaysISO,
    getWeekDates,
    parseISODate,
    diffDays,
    formatWeekRange,
    formatShortDate,
    formatDayMonth,
    formatDuration,
    hexToRgba,
    DAY_NAMES_SHORT,
    WEEK_DAY_ORDER,
  } = global.StudySprint.utils;
  const { generateWeeklyPlan } = global.StudySprint.planner;
  const ui = global.StudySprint.ui;

  let selectedWeekStart = startOfWeekISO(todayISO());
  let layoutMode = 'board'; // 'board' | 'list'

  function renderSessionCard(s, helpers) {
    const subj = helpers.getSubject(s.subjectId);
    const color = subj ? subj.color : '#1b5e43';
    return `
      <article class="session-card ${s.completed ? 'is-completed' : ''}" style="border-left-color:${escapeHtml(color)};">
        <div class="session-card__top">
          <div class="session-card__topic">${escapeHtml(s.topic)}</div>
          <button
            type="button"
            class="check-circle ${s.completed ? 'is-checked' : ''}"
            style="width:21px;height:21px;margin-top:1px;"
            data-toggle-session="${escapeHtml(s.id)}"
            aria-label="${s.completed ? 'Mark session incomplete' : 'Mark session complete'}: ${escapeHtml(s.topic)}"
            aria-pressed="${s.completed}"
          >${icon('check')}</button>
        </div>
        <div class="session-card__meta">
          <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color}; padding:2px 7px; font-size:0.72rem;">
            ${escapeHtml(subj ? subj.name : 'General')}
          </span>
          <span class="meta-inline">${icon('clock')} ${formatDuration(s.durationMinutes)}</span>
        </div>
        ${s.reason ? `<div class="text-muted" style="font-size:0.73rem;">${escapeHtml(s.reason)}</div>` : ''}
        <div class="session-card__actions">
          <button type="button" class="btn btn--ghost btn--sm" style="padding:4px 8px;font-size:0.75rem;" data-edit-session="${escapeHtml(s.id)}">
            ${icon('edit')} Reschedule / Edit
          </button>
          <button type="button" class="icon-btn icon-btn--danger" style="width:28px;height:28px;margin-left:auto;" data-delete-session="${escapeHtml(s.id)}" aria-label="Delete session: ${escapeHtml(s.topic)}">
            ${icon('trash')}
          </button>
        </div>
      </article>
    `;
  }

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const today = todayISO();
    const weekDates = getWeekDates(selectedWeekStart);
    const weekSet = new Set(weekDates);
    const availableSet = new Set(state.preferences.availableDays || [1, 2, 3, 4, 5]);
    const dailyBudget = Number(state.preferences.dailyMinutes) || 120;

    const examsSorted = [...state.exams].sort((a, b) => a.date.localeCompare(b.date));
    const weekSessions = state.sessions
      .filter((s) => weekSet.has(s.date))
      .sort((a, b) => a.date.localeCompare(b.date) || Number(a.completed) - Number(b.completed));

    const totalWeekPlanned = weekSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const totalWeekCompleted = weekSessions
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

    const examsHtml = examsSorted.length
      ? `<div class="item-list">
          ${examsSorted
            .map((exam) => {
              const subj = helpers.getSubject(exam.subjectId);
              const color = subj ? subj.color : '#1b5e43';
              const daysAway = diffDays(today, exam.date);
              const isPast = daysAway < 0;
              const isSoon = daysAway >= 0 && daysAway <= 7;
              return `
                <article class="exam-row">
                  <div class="exam-countdown ${isSoon ? 'exam-countdown--soon' : ''}">
                    <span class="exam-countdown__num">${isPast ? 'Done' : daysAway === 0 ? 'Today' : daysAway}</span>
                    <span class="exam-countdown__label">${isPast ? 'Past' : daysAway === 0 ? 'Exam' : daysAway === 1 ? 'Day left' : 'Days left'}</span>
                  </div>
                  <div class="exam-row__body">
                    <div class="exam-row__title">${escapeHtml(exam.title)}</div>
                    <div class="exam-row__meta">
                      <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">
                        <span class="badge--dot"></span>${escapeHtml(subj ? subj.name : 'Unassigned')}
                      </span>
                      <span class="meta-inline">${icon('calendar')} ${escapeHtml(formatDayMonth(exam.date))}</span>
                    </div>
                    ${exam.notes ? `<div class="text-muted text-sm mt-2" style="font-size:0.8rem;">${escapeHtml(exam.notes)}</div>` : ''}
                  </div>
                  <div class="task-row__actions">
                    <button type="button" class="icon-btn" data-edit-exam="${escapeHtml(exam.id)}" aria-label="Edit exam: ${escapeHtml(exam.title)}">${icon('edit')}</button>
                    <button type="button" class="icon-btn icon-btn--danger" data-delete-exam="${escapeHtml(exam.id)}" aria-label="Delete exam: ${escapeHtml(exam.title)}">${icon('trash')}</button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('graduation')}</div>
          <div class="empty-state__title">No exams added yet</div>
          <div class="empty-state__text">Add your exam dates so StudySprint can prioritize earlier exams when building your weekly revision plan.</div>
          <button type="button" class="btn btn--primary btn--sm" data-rp-action="add-exam">${icon('plus')} Add Exam</button>
        </div>`;

    const planBoardHtml = `
      <div class="week-grid">
        ${weekDates
          .map((iso) => {
            const d = parseISODate(iso);
            const dow = d ? d.getDay() : 1;
            const dayName = DAY_NAMES_SHORT[dow];
            const isToday = iso === today;
            const isAvail = availableSet.has(dow);
            const daySess = weekSessions.filter((s) => s.date === iso);
            const dayMins = daySess.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
            const pct = Math.min(100, Math.round((dayMins / dailyBudget) * 100));

            return `
              <div class="day-column ${isToday ? 'is-today' : ''} ${!isAvail ? 'is-rest-day' : ''}">
                <div class="day-column__header">
                  <div>
                    <span class="day-column__name">${dayName}</span>
                    ${isToday ? '<span class="badge badge--today" style="margin-left:5px;padding:1px 7px;font-size:0.68rem;">Today</span>' : ''}
                  </div>
                  <span class="day-column__date">${escapeHtml(formatShortDate(iso))}</span>
                </div>
                <div class="day-column__budget">
                  ${isAvail ? `${formatDuration(dayMins)} / ${formatDuration(dailyBudget)}` : `Rest day${dayMins ? ` · ${formatDuration(dayMins)}` : ''}`}
                </div>
                ${
                  isAvail
                    ? `<div class="progress-track progress-track--sm" aria-hidden="true">
                        <div class="progress-fill ${dayMins > dailyBudget ? 'progress-fill--warn' : ''}" style="width:${pct}%"></div>
                      </div>`
                    : ''
                }
                ${
                  daySess.length
                    ? daySess.map((s) => renderSessionCard(s, helpers)).join('')
                    : `<div class="day-rest-note">${isAvail ? 'No sessions yet' : 'Off day'}</div>`
                }
              </div>
            `;
          })
          .join('')}
      </div>
    `;

    const planListHtml = weekSessions.length
      ? `<div class="item-list">
          ${weekSessions
            .map((s) => {
              const subj = helpers.getSubject(s.subjectId);
              const color = subj ? subj.color : '#1b5e43';
              return `
                <article class="task-row ${s.completed ? 'is-completed' : ''}">
                  <button
                    type="button"
                    class="check-circle ${s.completed ? 'is-checked' : ''}"
                    data-toggle-session="${escapeHtml(s.id)}"
                    aria-label="${s.completed ? 'Mark session incomplete' : 'Mark session complete'}: ${escapeHtml(s.topic)}"
                    aria-pressed="${s.completed}"
                  >${icon('check')}</button>
                  <div class="task-row__body">
                    <div class="task-row__title">${escapeHtml(s.topic)}</div>
                    <div class="task-row__meta">
                      <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">${escapeHtml(subj ? subj.name : 'General')}</span>
                      <span class="meta-inline">${icon('calendar')} ${escapeHtml(formatDayMonth(s.date))}</span>
                      <span class="meta-inline">${icon('clock')} ${formatDuration(s.durationMinutes)}</span>
                      ${s.completed ? '<span class="badge badge--done">Completed</span>' : ''}
                    </div>
                  </div>
                  <div class="task-row__actions">
                    <button type="button" class="btn btn--soft btn--sm" data-edit-session="${escapeHtml(s.id)}">Reschedule</button>
                    <button type="button" class="icon-btn icon-btn--danger" data-delete-session="${escapeHtml(s.id)}" aria-label="Delete session">${icon('trash')}</button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('calendar')}</div>
          <div class="empty-state__title">No sessions planned for this week</div>
          <div class="empty-state__text">Click "Generate Weekly Plan" to automatically build a suggested schedule, or add a custom session.</div>
        </div>`;

    container.innerHTML = `
      <header class="page-header">
        <div>
          <p class="page-header__eyebrow">Module 3</p>
          <h1 class="page-header__title">Exams &amp; Revision Planner</h1>
          <p class="page-header__subtitle">Record your exam dates, pick your available study days, and build a balanced weekly revision schedule.</p>
        </div>
        <div class="page-header__actions">
          <button type="button" class="btn btn--secondary" data-rp-action="add-exam">${icon('plus')} Add Exam</button>
          <button type="button" class="btn btn--secondary" data-rp-action="add-session">${icon('plus')} Add Session</button>
          <button type="button" class="btn btn--primary" data-rp-action="generate-plan">${icon('sparkles')} Generate Weekly Plan</button>
        </div>
      </header>

      <section class="grid-planner">
        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('graduation')} Upcoming Exams</h2>
              <p class="card__subtitle">Earlier exams are automatically given higher priority</p>
            </div>
            <button type="button" class="btn btn--soft btn--sm" data-rp-action="add-exam">${icon('plus')} Add</button>
          </div>
          ${examsHtml}
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('clock')} Study Availability</h2>
              <p class="card__subtitle">Used whenever you generate a suggested weekly plan</p>
            </div>
          </div>

          <div class="form-group mb-3">
            <span class="form-label">Available study days</span>
            <div class="day-pills" role="group" aria-label="Select available study days">
              ${WEEK_DAY_ORDER.map((dow) => {
                const selected = availableSet.has(dow);
                return `<button type="button" class="day-pill ${selected ? 'is-selected' : ''}" data-toggle-day="${dow}" aria-pressed="${selected}">${DAY_NAMES_SHORT[dow]}</button>`;
              }).join('')}
            </div>
            <span class="form-hint" id="rp-weekly-capacity">${availableSet.size} day${availableSet.size === 1 ? '' : 's'} selected · Weekly capacity: ${formatDuration(availableSet.size * dailyBudget)}</span>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="rp-daily-mins">Study time per day</label>
              <div class="range-row">
                <input type="range" id="rp-daily-range" min="30" max="360" step="15" value="${Math.min(360, dailyBudget)}" />
                <input type="number" id="rp-daily-mins" class="input" style="width:92px;" min="30" max="600" step="15" value="${dailyBudget}" aria-label="Daily study minutes" />
              </div>
              <span class="form-hint" id="rp-daily-hint">Approx. ${formatDuration(dailyBudget)} per available day</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="rp-session-len">Preferred session block</label>
              <select id="rp-session-len" class="select">
                ${[30, 45, 60, 75, 90]
                  .map(
                    (m) =>
                      `<option value="${m}" ${Number(state.preferences.sessionLengthMinutes) === m ? 'selected' : ''}>${m} minutes</option>`
                  )
                  .join('')}
              </select>
              <span class="form-hint">Longer tasks split into focused sprints</span>
            </div>
          </div>
        </div>
      </section>

      <div class="notice-banner" role="note">
        <span class="notice-banner__icon">${icon('info')}</span>
        <div class="notice-banner__body">
          <strong>This plan is a suggested schedule</strong> created from your upcoming exams, task deadlines, and available study time.
          Earlier exams are prioritized first. You can edit, reschedule, delete, or mark any session complete to fit your week.
        </div>
      </div>

      <section class="card" aria-labelledby="weekly-plan-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="weekly-plan-heading">${icon('calendar')} Weekly Revision Plan</h2>
            <p class="card__subtitle">
              ${weekSessions.length} session${weekSessions.length === 1 ? '' : 's'} · ${formatDuration(totalWeekCompleted)} completed of ${formatDuration(totalWeekPlanned)} planned
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div class="week-stepper" role="group" aria-label="Select week">
              <button type="button" class="icon-btn" style="width:32px;height:32px;" data-week-shift="-7" aria-label="Previous week">${icon('chevronLeft')}</button>
              <span class="week-stepper__label">${escapeHtml(formatWeekRange(selectedWeekStart))}</span>
              <button type="button" class="icon-btn" style="width:32px;height:32px;" data-week-shift="7" aria-label="Next week">${icon('chevronRight')}</button>
            </div>
            <button type="button" class="btn btn--ghost btn--sm" data-week-today>This week</button>
            <div class="segmented" role="group" aria-label="Plan layout">
              <button type="button" class="segmented__btn ${layoutMode === 'board' ? 'is-active' : ''}" data-layout="board">${icon('grid')}</button>
              <button type="button" class="segmented__btn ${layoutMode === 'list' ? 'is-active' : ''}" data-layout="list">${icon('list')}</button>
            </div>
          </div>
        </div>

        ${layoutMode === 'board' ? planBoardHtml : planListHtml}
      </section>
    `;

    // Wire exams
    container.querySelectorAll('[data-rp-action="add-exam"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openExamModal());
    });
    container.querySelectorAll('[data-edit-exam]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openExamModal(btn.getAttribute('data-edit-exam')));
    });
    container.querySelectorAll('[data-delete-exam]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.deleteExam(btn.getAttribute('data-delete-exam')));
    });

    // Wire sessions
    container.querySelectorAll('[data-rp-action="add-session"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openSessionModal(null, { defaultDate: today >= weekDates[0] && today <= weekDates[6] ? today : weekDates[0] }));
    });
    container.querySelectorAll('[data-toggle-session]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.toggleSessionComplete(btn.getAttribute('data-toggle-session')));
    });
    container.querySelectorAll('[data-edit-session]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openSessionModal(btn.getAttribute('data-edit-session')));
    });
    container.querySelectorAll('[data-delete-session]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.deleteSession(btn.getAttribute('data-delete-session')));
    });

    // Availability controls
    container.querySelectorAll('[data-toggle-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dow = Number(btn.getAttribute('data-toggle-day'));
        const next = new Set(state.preferences.availableDays || []);
        if (next.has(dow)) {
          if (next.size === 1) {
            ui.toast('Keep at least one study day selected.', 'info');
            return;
          }
          next.delete(dow);
        } else {
          next.add(dow);
        }
        state.preferences.availableDays = Array.from(next).sort();
        ctx.commit({ rerender: true });
      });
    });

    const dailyRange = container.querySelector('#rp-daily-range');
    const dailyInput = container.querySelector('#rp-daily-mins');
    const capacityEl = container.querySelector('#rp-weekly-capacity');
    const dailyHintEl = container.querySelector('#rp-daily-hint');
    if (dailyRange && dailyInput) {
      const updateCapacityHints = (val) => {
        const mins = Math.min(600, Math.max(30, Number(val) || 120));
        const daysCount = (state.preferences.availableDays || []).length;
        if (capacityEl) {
          capacityEl.textContent = `${daysCount} day${daysCount === 1 ? '' : 's'} selected · Weekly capacity: ${formatDuration(daysCount * mins)}`;
        }
        if (dailyHintEl) {
          dailyHintEl.textContent = `Approx. ${formatDuration(mins)} per available day`;
        }
      };
      const saveDaily = (val) => {
        const mins = Math.min(600, Math.max(30, Number(val) || 120));
        state.preferences.dailyMinutes = mins;
        ctx.commit({ rerender: true });
      };
      dailyRange.addEventListener('input', (e) => {
        dailyInput.value = e.target.value;
        updateCapacityHints(e.target.value);
      });
      dailyInput.addEventListener('input', (e) => {
        const val = Number(e.target.value);
        if (Number.isFinite(val) && val >= 30 && val <= 600) {
          dailyRange.value = Math.min(360, val);
          updateCapacityHints(val);
        }
      });
      dailyRange.addEventListener('change', (e) => saveDaily(e.target.value));
      dailyInput.addEventListener('change', (e) => saveDaily(e.target.value));
    }

    const sessionLenSel = container.querySelector('#rp-session-len');
    if (sessionLenSel) {
      sessionLenSel.addEventListener('change', (e) => {
        state.preferences.sessionLengthMinutes = Number(e.target.value) || 45;
        ctx.commit({ rerender: false });
        ui.toast('Preferred session length updated.', 'success');
      });
    }

    // Generate plan
    container.querySelectorAll('[data-rp-action="generate-plan"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.tasks.filter((t) => !t.completed).length === 0 && state.exams.filter((e) => e.date >= today).length === 0) {
          ui.toast('Add at least one pending task or upcoming exam first.', 'info');
          return;
        }
        const existingIncomplete = weekSessions.filter((s) => !s.completed).length;
        const doGenerate = () => {
          const result = generateWeeklyPlan(state, selectedWeekStart, { keepCompleted: true });
          if (result.error) {
            ui.toast(result.error, 'error');
            return;
          }
          // Replace only uncompleted sessions inside the selected week
          state.sessions = state.sessions
            .filter((s) => !weekSet.has(s.date) || s.completed)
            .concat(result.sessions);
          ctx.commit({ rerender: true });
          const note =
            result.unscheduledCount > 0
              ? ` (${result.unscheduledCount} extra item${result.unscheduledCount === 1 ? '' : 's'} didn't fit this week's budget.)`
              : '';
          ui.toast(
            `Suggested plan ready: ${result.sessions.length} session${result.sessions.length === 1 ? '' : 's'} scheduled.${note}`,
            'success'
          );
        };

        if (existingIncomplete > 0) {
          ui.confirm({
            title: 'Regenerate this week’s suggested plan?',
            message: `This will replace ${existingIncomplete} uncompleted session${existingIncomplete === 1 ? '' : 's'} in ${formatWeekRange(selectedWeekStart)} while keeping any sessions you already completed.`,
            confirmLabel: 'Generate Plan',
            onConfirm: doGenerate,
          });
        } else {
          doGenerate();
        }
      });
    });

    // Week navigation
    container.querySelectorAll('[data-week-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedWeekStart = addDaysISO(selectedWeekStart, Number(btn.getAttribute('data-week-shift')));
        render(container, ctx);
      });
    });
    const todayBtn = container.querySelector('[data-week-today]');
    if (todayBtn) {
      todayBtn.addEventListener('click', () => {
        selectedWeekStart = startOfWeekISO(todayISO());
        render(container, ctx);
      });
    }
    container.querySelectorAll('[data-layout]').forEach((btn) => {
      btn.addEventListener('click', () => {
        layoutMode = btn.getAttribute('data-layout');
        render(container, ctx);
      });
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.revisionPlanner = { render };
})(window);
