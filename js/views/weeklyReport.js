/**
 * StudySprint — Module 4 Tab: Weekly Study Report
 * Summarizes planned vs. completed study time, completed tasks, missed sessions,
 * subjects needing attention, practical activity-based suggestions, and Print /
 * Save as PDF support.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const {
    escapeHtml,
    todayISO,
    startOfWeekISO,
    addDaysISO,
    formatWeekRange,
    formatShortDate,
    formatDuration,
    formatHoursDecimal,
    isTaskOverdue,
  } = global.StudySprint.utils;
  const { getSubjectConfidenceSummary } = global.StudySprint.sr;

  let selectedWeekStart = startOfWeekISO(todayISO());

  function buildReport(state, weekStart) {
    const today = todayISO();
    const weekEnd = addDaysISO(weekStart, 6);
    const inWeek = (iso) => Boolean(iso && iso >= weekStart && iso <= weekEnd);

    const sessions = state.sessions.filter((s) => inWeek(s.date));
    const completedSessions = sessions.filter((s) => s.completed);
    const missedSessions = sessions.filter((s) => !s.completed && s.date < today);
    const upcomingSessions = sessions.filter((s) => !s.completed && s.date >= today);

    const plannedMin = sessions.reduce((s, x) => s + (Number(x.durationMinutes) || 0), 0);
    const completedMin = completedSessions.reduce((s, x) => s + (Number(x.durationMinutes) || 0), 0);
    const focusMin = completedSessions
      .filter((x) => x.source === 'focus' || x.focusRunId)
      .reduce((s, x) => s + (Number(x.durationMinutes) || 0), 0);

    const completedTasks = state.tasks.filter((t) => t.completed && inWeek(t.completedAt || t.dueDate));
    const duePendingTasks = state.tasks.filter((t) => !t.completed && inWeek(t.dueDate));
    const overdueTasks = state.tasks.filter(isTaskOverdue);
    const reviewsLogged = (state.reviewHistory || []).filter((r) => inWeek(r.date));

    // Identify subjects needing attention
    const attention = state.subjects
      .map((subj) => {
        const sMissed = missedSessions.filter((s) => s.subjectId === subj.id).length;
        const sOverdue = overdueTasks.filter((t) => t.subjectId === subj.id).length;
        const sUpcomingExam = state.exams.find(
          (e) => e.subjectId === subj.id && e.date >= today && e.date <= addDaysISO(today, 10)
        );
        const conf = getSubjectConfidenceSummary(state, subj.id);
        const reasons = [];
        let score = 0;

        if (sMissed > 0) {
          reasons.push(`${sMissed} missed session${sMissed === 1 ? '' : 's'}`);
          score += sMissed * 2;
        }
        if (sOverdue > 0) {
          reasons.push(`${sOverdue} overdue task${sOverdue === 1 ? '' : 's'}`);
          score += sOverdue * 2;
        }
        if (conf.lowCount > 0) {
          reasons.push(`${conf.lowCount} low-confidence topic${conf.lowCount === 1 ? '' : 's'}`);
          score += conf.lowCount * 2;
        }
        if (sUpcomingExam) {
          reasons.push(`${sUpcomingExam.title} coming up on ${formatShortDate(sUpcomingExam.date)}`);
          score += 3;
        }
        return { subj, reasons, score };
      })
      .filter((item) => item.reasons.length > 0)
      .sort((a, b) => b.score - a.score);

    // Practical, encouraging suggestions based on recorded activity
    const suggestions = [];
    if (missedSessions.length > 0) {
      suggestions.push(
        `You have ${missedSessions.length} missed session${missedSessions.length === 1 ? '' : 's'} this week. Use the Adaptive Revision Planner to preview a gentler catch-up schedule without exceeding your daily time budget.`
      );
    }
    if (attention.length > 0) {
      suggestions.push(
        `Give ${attention[0].subj.name} a short focused sprint early this week (${attention[0].reasons.join(', ')}).`
      );
    }
    if (reviewsLogged.length === 0 && (state.topics || []).length > 0) {
      suggestions.push(
        'Try logging 1–2 quick spaced-repetition recall checks (Hard / Okay / Easy) to keep key concepts fresh before exams.'
      );
    }
    if (focusMin === 0) {
      suggestions.push(
        'A single 25-minute Focus Mode sprint can help build momentum on your next pending task.'
      );
    }
    if (plannedMin > 0 && completedMin / plannedMin >= 0.7) {
      suggestions.push(
        `Strong follow-through — you completed ${Math.round((completedMin / plannedMin) * 100)}% of your planned time! Remember to protect your rest days too.`
      );
    }
    if (suggestions.length === 0) {
      suggestions.push('Add a few tasks or generate a weekly revision plan to unlock personalized weekly study tips.');
    }

    return {
      weekEnd,
      sessions,
      completedSessions,
      missedSessions,
      upcomingSessions,
      plannedMin,
      completedMin,
      focusMin,
      completedTasks,
      duePendingTasks,
      overdueTasks,
      reviewsLogged,
      attention,
      suggestions,
    };
  }

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const report = buildReport(state, selectedWeekStart);
    const completionPct = report.plannedMin ? Math.round((report.completedMin / report.plannedMin) * 100) : 0;

    container.innerHTML = `
      <div class="module-topbar no-print">
        <span class="module-topbar__eyebrow">Module 4 · Progress Tracking</span>
        <div class="module-tabs" role="tablist" aria-label="Progress Tracking views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="progress">${icon('chart')} Overview</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="exam-readiness">${icon('graduation')} Exam Readiness</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="weekly-report">${icon('clipboard')} Weekly Report</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="milestones">${icon('award')} Milestones</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Weekly Study Report</h1>
          <p class="page-header__subtitle">
            Summary for <strong>${escapeHtml(formatWeekRange(selectedWeekStart))}</strong> · Student: ${escapeHtml(state.profile.name)}${state.profile.course ? ` (${escapeHtml(state.profile.course)})` : ''}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2 no-print">
          <div class="week-stepper" role="group" aria-label="Select report week">
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-wr-shift="-7" aria-label="Previous week">${icon('chevronLeft')}</button>
            <span class="week-stepper__label">${escapeHtml(formatWeekRange(selectedWeekStart))}</span>
            <button type="button" class="icon-btn" style="width:32px;height:32px;" data-wr-shift="7" aria-label="Next week">${icon('chevronRight')}</button>
          </div>
          <button type="button" class="btn btn--primary" data-wr-action="print">${icon('printer')} Print / Save PDF</button>
        </div>
      </header>

      <div class="printable-report" id="weekly-report-doc">
        <section class="grid-stats" aria-label="Weekly study report metrics">
          <article class="stat-card">
            <div class="stat-card__top">
              <span class="stat-card__label">Planned vs. Completed</span>
              <span class="stat-card__icon stat-card__icon--accent">${icon('clock')}</span>
            </div>
            <div class="stat-card__value">${formatHoursDecimal(report.completedMin)}<span style="font-size:1rem;color:var(--text-muted);font-weight:600;"> / ${formatHoursDecimal(report.plannedMin)}h</span></div>
            <div class="stat-card__meta">${completionPct}% of planned time · ${formatDuration(report.focusMin)} in Focus Mode</div>
          </article>

          <article class="stat-card">
            <div class="stat-card__top">
              <span class="stat-card__label">Tasks Completed</span>
              <span class="stat-card__icon stat-card__icon--accent">${icon('checkCircle')}</span>
            </div>
            <div class="stat-card__value">${report.completedTasks.length}</div>
            <div class="stat-card__meta">${report.duePendingTasks.length} still pending this week</div>
          </article>

          <article class="stat-card">
            <div class="stat-card__top">
              <span class="stat-card__label">Missed Sessions</span>
              <span class="stat-card__icon ${report.missedSessions.length ? 'stat-card__icon--warn' : ''}">${icon('alert')}</span>
            </div>
            <div class="stat-card__value">${report.missedSessions.length}</div>
            <div class="stat-card__meta">${report.upcomingSessions.length} still scheduled ahead</div>
          </article>

          <article class="stat-card">
            <div class="stat-card__top">
              <span class="stat-card__label">Recall Reviews</span>
              <span class="stat-card__icon">${icon('brain')}</span>
            </div>
            <div class="stat-card__value">${report.reviewsLogged.length}</div>
            <div class="stat-card__meta">Spaced-repetition check-ins</div>
          </article>
        </section>

        <section class="grid-2 mt-4">
          <div class="card">
            <div class="card__header">
              <div>
                <h2 class="card__title">${icon('target')} Subjects Needing More Attention</h2>
                <p class="card__subtitle">Flagged from missed sessions, overdue tasks, low confidence, or upcoming exams</p>
              </div>
            </div>
            ${
              report.attention.length
                ? `<div class="item-list">
                    ${report.attention
                      .map(
                        ({ subj, reasons }) => `
                      <div class="sr-inline-row" style="border-left:4px solid ${escapeHtml(subj.color)};">
                        <div>
                          <div class="font-semibold">${escapeHtml(subj.name)}</div>
                          <div class="text-secondary text-sm">${escapeHtml(reasons.join(' · '))}</div>
                        </div>
                      </div>
                    `
                      )
                      .join('')}
                  </div>`
                : `<p class="text-secondary text-sm">All subjects look nicely balanced for this week — great steady pacing!</p>`
            }
          </div>

          <div class="card">
            <div class="card__header">
              <div>
                <h2 class="card__title">${icon('sparkles')} Practical Suggestions</h2>
                <p class="card__subtitle">Based only on your recorded activity in StudySprint</p>
              </div>
            </div>
            <ul class="limitation-list" style="margin-top:0;">
              ${report.suggestions.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('')}
            </ul>
          </div>
        </section>

        <section class="card mt-4">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('clipboard')} Sessions Breakdown (${formatWeekRange(selectedWeekStart)})</h2>
              <p class="card__subtitle">${report.completedSessions.length} completed · ${report.missedSessions.length} missed · ${report.upcomingSessions.length} upcoming</p>
            </div>
          </div>
          ${
            report.sessions.length
              ? `<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Session / Topic</th>
                        <th>Subject</th>
                        <th>Duration</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${report.sessions
                        .sort((a, b) => a.date.localeCompare(b.date))
                        .map((s) => {
                          const subj = helpers.getSubject(s.subjectId);
                          const missed = !s.completed && s.date < todayISO();
                          return `
                            <tr>
                              <td>${escapeHtml(formatShortDate(s.date))}</td>
                              <td class="font-semibold">${escapeHtml(s.topic)}</td>
                              <td>${escapeHtml(subj ? subj.name : 'General')}</td>
                              <td>${formatDuration(s.durationMinutes)}</td>
                              <td>
                                ${
                                  s.completed
                                    ? '<span class="badge badge--done">Completed</span>'
                                    : missed
                                    ? '<span class="badge badge--overdue">Missed</span>'
                                    : '<span class="badge badge--priority-low">Scheduled</span>'
                                }
                              </td>
                            </tr>
                          `;
                        })
                        .join('')}
                    </tbody>
                  </table>
                </div>`
              : `<div class="empty-state" style="padding:20px;">
                  <div class="empty-state__title">No sessions recorded for this week</div>
                  <div class="empty-state__text">Use the week selector above or generate a weekly plan in the Revision Planner.</div>
                </div>`
          }
        </section>

        <p class="form-hint mt-3">
          Report generated from local browser storage on ${escapeHtml(todayISO())}. Use <strong>Print / Save PDF</strong> and select “Save as PDF” in your browser’s print dialog.
        </p>
      </div>
    `;

    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });
    container.querySelectorAll('[data-wr-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedWeekStart = addDaysISO(selectedWeekStart, Number(btn.getAttribute('data-wr-shift')));
        render(container, ctx);
      });
    });
    container.querySelectorAll('[data-wr-action="print"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        global.print();
      });
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.weeklyReport = { render };
})(window);
