/**
 * StudySprint — Module 3: Exams & Adaptive Revision Planner View
 * Manages upcoming exams, study availability, missed session detection,
 * non-overlapping weekly plans, adaptive revision preview (review & accept
 * changes before replacing the existing plan), and upcoming spaced-repetition
 * reviews.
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
  const { generateAdaptivePlan, getMissedSessions } = global.StudySprint.planner;
  const { getDueStatus, getConfidenceMeta } = global.StudySprint.sr;
  const ui = global.StudySprint.ui;

  let selectedWeekStart = startOfWeekISO(todayISO());
  let layoutMode = 'board'; // 'board' | 'list'
  let pendingProposal = null; // { weekStart, weekSet, result }

  function isMissed(session, today) {
    return !session.completed && Boolean(session.date) && session.date < today;
  }

  function renderSessionCard(s, helpers, today) {
    const subj = helpers.getSubject(s.subjectId);
    const color = subj ? subj.color : '#1b5e43';
    const missed = isMissed(s, today);
    return `
      <article class="session-card ${s.completed ? 'is-completed' : ''} ${missed ? 'is-missed' : ''}" style="border-left-color:${missed ? 'var(--warn-dot)' : escapeHtml(color)};">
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
          ${missed ? '<span class="badge badge--overdue" style="padding:1px 6px;font-size:0.68rem;">Missed</span>' : ''}
          ${s.source === 'focus' ? '<span class="badge badge--today" style="padding:1px 6px;font-size:0.68rem;">Focus</span>' : ''}
        </div>
        ${s.timeSlot ? `<div class="session-slot">${escapeHtml(s.timeSlot)}</div>` : ''}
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

  function renderProposalPanel(proposal, helpers) {
    const { result, weekStart } = proposal;
    const changeBadge = (type) => {
      if (type === 'rescheduled') return '<span class="badge badge--overdue">Rescheduled missed</span>';
      if (type === 'added-review') return '<span class="badge badge--today">Spaced review</span>';
      if (type === 'prioritized-exam') return '<span class="badge badge--done">Exam priority</span>';
      return '<span class="badge badge--priority-low">Scheduled</span>';
    };

    const grouped = {};
    result.sessions.forEach((s) => {
      if (!grouped[s.date]) grouped[s.date] = [];
      grouped[s.date].push(s);
    });

    const dayTotalsSummary = Object.keys(grouped)
      .sort()
      .map((iso) => {
        const total = grouped[iso].reduce((a, b) => a + (Number(b.durationMinutes) || 0), 0);
        return `<span class="badge badge--priority-low">${escapeHtml(formatShortDate(iso))}: ${formatDuration(total)} / ${formatDuration(result.dailyBudget)}</span>`;
      })
      .join(' ');

    return `
      <section class="card proposal-card" id="adaptive-proposal-panel" aria-labelledby="proposal-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="proposal-heading">${icon('sparkles')} Suggested Revised Plan — Review Changes</h2>
            <p class="card__subtitle">
              For ${escapeHtml(formatWeekRange(weekStart))}. Nothing has been replaced yet — inspect what changed and accept when ready.
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="btn btn--secondary btn--sm" data-proposal-action="discard">Discard</button>
            <button type="button" class="btn btn--primary btn--sm" data-proposal-action="accept">${icon('check')} Accept Revised Plan</button>
          </div>
        </div>

        <div class="proposal-stats mb-3">
          <span class="badge badge--done">${result.keptCount} completed session${result.keptCount === 1 ? '' : 's'} preserved</span>
          <span class="badge badge--overdue">${result.missedCarriedIds.length} missed session${result.missedCarriedIds.length === 1 ? '' : 's'} carried forward</span>
          <span class="badge badge--today">${result.sessions.length} suggested non-overlapping session${result.sessions.length === 1 ? '' : 's'}</span>
          <span class="badge badge--priority-low">${result.existingWeekIncompleteCount} existing uncompleted slot${result.existingWeekIncompleteCount === 1 ? '' : 's'} replaced</span>
        </div>

        <div class="mb-3">
          <div class="form-label mb-2">Daily load check (never exceeds ${formatDuration(result.dailyBudget)}/day)</div>
          <div class="flex flex-wrap gap-2">${dayTotalsSummary || '<span class="text-muted text-sm">No sessions fit in this week.</span>'}</div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Change</th>
                <th>Session / Topic</th>
                <th>Subject</th>
                <th>New Slot</th>
                <th>Why it changed / Priority reason</th>
              </tr>
            </thead>
            <tbody>
              ${result.changes
                .map((ch) => {
                  const subj = helpers.getSubject(ch.subjectId);
                  return `
                    <tr>
                      <td>${changeBadge(ch.type)}</td>
                      <td class="font-semibold">${escapeHtml(ch.topic)}</td>
                      <td>${escapeHtml(subj ? subj.name : 'General')}</td>
                      <td>
                        ${ch.fromDate ? `<span class="text-muted" style="font-size:0.78rem;">${escapeHtml(formatShortDate(ch.fromDate))} →</span> ` : ''}
                        <strong>${escapeHtml(formatShortDate(ch.toDate))}</strong>
                        ${ch.timeSlot ? `<div class="text-muted" style="font-size:0.76rem;">${escapeHtml(ch.timeSlot)} (${formatDuration(ch.durationMinutes)})</div>` : ''}
                      </td>
                      <td class="text-secondary text-sm">${escapeHtml(ch.reason)}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
        ${
          result.unscheduledCount > 0
            ? `<p class="form-hint mt-2">${result.unscheduledCount} extra lower-priority item${result.unscheduledCount === 1 ? '' : 's'} did not fit within this week's available time and can be planned next week.</p>`
            : ''
        }
      </section>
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
      .sort((a, b) => a.date.localeCompare(b.date) || (a.timeSlot || '').localeCompare(b.timeSlot || '') || Number(a.completed) - Number(b.completed));

    const missedAll = getMissedSessions(state, { daysBack: 14 });
    const totalWeekPlanned = weekSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const totalWeekCompleted = weekSessions
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

    // Upcoming spaced repetition reviews inside the planner
    const dueReviews = (state.topics || [])
      .map((t) => ({ topic: t, due: getDueStatus(t, today), conf: getConfidenceMeta(t.confidence) }))
      .filter((x) => x.due.daysDiff <= 3)
      .sort((a, b) => (a.topic.nextReviewDate || '').localeCompare(b.topic.nextReviewDate || ''))
      .slice(0, 4);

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
                    ? daySess.map((s) => renderSessionCard(s, helpers, today)).join('')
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
              const missed = isMissed(s, today);
              return `
                <article class="task-row ${s.completed ? 'is-completed' : ''} ${missed ? 'is-overdue' : ''}">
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
                      ${s.timeSlot ? `<span class="meta-inline">${escapeHtml(s.timeSlot)}</span>` : ''}
                      <span class="meta-inline">${icon('clock')} ${formatDuration(s.durationMinutes)}</span>
                      ${missed ? '<span class="badge badge--overdue">Missed</span>' : ''}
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
          <div class="empty-state__text">Click "Generate Revised Plan" to preview a suggested, non-overlapping schedule, or add a custom session.</div>
        </div>`;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 3 · Revision Planner</span>
        <div class="module-tabs" role="tablist" aria-label="Revision Planner views">
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="revision-plan">${icon('calendar')} Weekly Plan</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="spaced-repetition">${icon('brain')} Spaced Repetition</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="focus-mode">${icon('timer')} Focus Mode</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Adaptive Revision Planner</h1>
          <p class="page-header__subtitle">Record exam dates, detect missed sessions, and preview a revised non-overlapping schedule before applying changes.</p>
        </div>
        <div class="page-header__actions">
          <button type="button" class="btn btn--secondary" data-rp-action="add-exam">${icon('plus')} Add Exam</button>
          <button type="button" class="btn btn--secondary" data-rp-action="add-session">${icon('plus')} Add Session</button>
          <button type="button" class="btn btn--primary" data-rp-action="generate-plan">${icon('sparkles')} Generate Revised Plan</button>
        </div>
      </header>

      ${
        missedAll.length > 0
          ? `<div class="notice-banner notice-banner--warn" role="status">
              <span class="notice-banner__icon">${icon('clock')}</span>
              <div class="notice-banner__body">
                <strong>${missedAll.length} missed study session${missedAll.length === 1 ? '' : 's'} detected</strong> from the past 2 weeks
                (${missedAll.slice(0, 2).map((m) => escapeHtml(m.topic)).join(', ')}${missedAll.length > 2 ? ', …' : ''}).
                Generate a revised schedule to carry them forward safely without overloading any day.
              </div>
              <div class="notice-banner__actions">
                <button type="button" class="btn btn--primary btn--sm" data-rp-action="generate-plan">${icon('refresh')} Review Revised Plan</button>
              </div>
            </div>`
          : ''
      }

      ${pendingProposal && pendingProposal.weekStart === selectedWeekStart ? renderProposalPanel(pendingProposal, helpers) : ''}

      <section class="grid-planner">
        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('graduation')} Upcoming Exams</h2>
              <p class="card__subtitle">Earlier exams and low-confidence subjects receive higher priority</p>
            </div>
            <button type="button" class="btn btn--soft btn--sm" data-rp-action="add-exam">${icon('plus')} Add</button>
          </div>
          ${examsHtml}
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('clock')} Study Availability</h2>
              <p class="card__subtitle">Caps daily hours and prevents overlapping study slots</p>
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
              <span class="form-hint">10 min breaks added between slots</span>
            </div>
          </div>
        </div>
      </section>

      <section class="card" aria-labelledby="rp-sr-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="rp-sr-heading">${icon('brain')} Upcoming Spaced-Repetition Reviews</h2>
            <p class="card__subtitle">Quickly rate recall right here — reviews also feed into your revised schedule</p>
          </div>
          <button type="button" class="btn btn--ghost btn--sm" data-go-tab="spaced-repetition">All topics ${icon('arrowRight')}</button>
        </div>
        ${
          dueReviews.length
            ? `<div class="item-list">
                ${dueReviews
                  .map(({ topic, due, conf }) => {
                    const subj = helpers.getSubject(topic.subjectId);
                    return `
                    <div class="sr-inline-row">
                      <div style="min-width:0;flex:1;">
                        <div class="font-semibold" style="font-size:0.92rem;">${escapeHtml(topic.title)}</div>
                        <div class="task-row__meta mt-2" style="margin-top:3px;">
                          <span class="text-secondary text-sm">${escapeHtml(subj ? subj.name : 'General')}</span>
                          <span class="badge ${due.daysDiff <= 0 ? 'badge--today' : 'badge--priority-low'}">${escapeHtml(due.label)}</span>
                          <span class="badge" style="background:${conf.bg};color:${conf.color};">Conf ${topic.confidence || 3}/5</span>
                        </div>
                      </div>
                      <div class="flex flex-wrap gap-2">
                        <button type="button" class="btn btn--sm sr-rate-btn sr-rate-btn--hard" data-review-topic="${escapeHtml(topic.id)}" data-rating="hard">Hard</button>
                        <button type="button" class="btn btn--sm sr-rate-btn sr-rate-btn--okay" data-review-topic="${escapeHtml(topic.id)}" data-rating="okay">Okay</button>
                        <button type="button" class="btn btn--sm sr-rate-btn sr-rate-btn--easy" data-review-topic="${escapeHtml(topic.id)}" data-rating="easy">Easy</button>
                      </div>
                    </div>
                  `;
                  })
                  .join('')}
              </div>`
            : `<div class="empty-state" style="padding:20px;">
                <div class="empty-state__title">No spaced-repetition reviews due in the next 3 days</div>
                <div class="empty-state__text">Add study topics in Spaced Repetition to schedule smart memory checks here.</div>
                <button type="button" class="btn btn--secondary btn--sm" data-go-tab="spaced-repetition">Open Spaced Repetition</button>
              </div>`
        }
      </section>

      <div class="notice-banner" role="note">
        <span class="notice-banner__icon">${icon('info')}</span>
        <div class="notice-banner__body">
          <strong>Suggested schedule:</strong> Adaptive plans prioritize missed sessions, due spaced-repetition reviews, low-confidence subjects, and earlier exams within your daily budget. You can review changes first, then edit, reschedule, or mark any session complete.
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

    // Wire sub-tabs
    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });

    // Wire spaced repetition quick reviews
    container.querySelectorAll('[data-review-topic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.recordTopicReview(btn.getAttribute('data-review-topic'), btn.getAttribute('data-rating'));
      });
    });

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
      btn.addEventListener('click', () =>
        ctx.openSessionModal(null, { defaultDate: today >= weekDates[0] && today <= weekDates[6] ? today : weekDates[0] })
      );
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
        pendingProposal = null;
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
        pendingProposal = null;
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
        pendingProposal = null;
        ctx.commit({ rerender: false });
        ui.toast('Preferred session length updated.', 'success');
      });
    }

    // Generate adaptive revised plan (ALWAYS preview first before replacing!)
    container.querySelectorAll('[data-rp-action="generate-plan"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hasWork =
          state.tasks.some((t) => !t.completed) ||
          state.exams.some((e) => e.date >= today) ||
          missedAll.length > 0 ||
          (state.topics || []).length > 0;
        if (!hasWork) {
          ui.toast('Add at least one task, exam, or topic first.', 'info');
          return;
        }
        const targetStart = selectedWeekStart;
        const result = generateAdaptivePlan(state, targetStart);
        if (result.error) {
          ui.toast(result.error, 'error');
          return;
        }
        pendingProposal = {
          weekStart: targetStart,
          weekSet: new Set(getWeekDates(targetStart)),
          result,
        };
        render(container, ctx);
        const panel = container.querySelector('#adaptive-proposal-panel');
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        ui.toast('Draft revised plan ready — review the changes and accept to apply.', 'info');
      });
    });

    // Accept or discard proposal
    container.querySelectorAll('[data-proposal-action="discard"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingProposal = null;
        render(container, ctx);
        ui.toast('Suggested changes discarded. Your current plan is unchanged.', 'info');
      });
    });
    container.querySelectorAll('[data-proposal-action="accept"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!pendingProposal) return;
        const { weekSet: pWeekSet, result } = pendingProposal;
        const carriedSet = new Set(result.missedCarriedIds || []);
        // Preserve completed sessions + sessions outside target week (except carried-forward missed ones)
        state.sessions = state.sessions
          .filter((s) => {
            if (s.completed) return true;
            if (carriedSet.has(s.id)) return false;
            if (pWeekSet.has(s.date)) return false;
            return true;
          })
          .concat(result.sessions);
        pendingProposal = null;
        ctx.commit({ rerender: true });
        ui.toast(
          `Revised plan accepted: ${result.sessions.length} non-overlapping session${result.sessions.length === 1 ? '' : 's'} scheduled.`,
          'success'
        );
      });
    });

    // Week navigation
    container.querySelectorAll('[data-week-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedWeekStart = addDaysISO(selectedWeekStart, Number(btn.getAttribute('data-week-shift')));
        pendingProposal = null;
        render(container, ctx);
      });
    });
    const todayBtn = container.querySelector('[data-week-today]');
    if (todayBtn) {
      todayBtn.addEventListener('click', () => {
        selectedWeekStart = startOfWeekISO(todayISO());
        pendingProposal = null;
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
