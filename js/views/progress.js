/**
 * StudySprint — Module 4: Progress View
 * Shows completed vs. pending tasks (donut + counts), planned vs. completed study
 * time by week (grouped bar chart), and progress breakdown by subject with a
 * date-range / week selector.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const {
    escapeHtml,
    todayISO,
    startOfWeekISO,
    addDaysISO,
    formatShortDate,
    formatWeekRange,
    formatDuration,
    formatHoursDecimal,
    isTaskOverdue,
  } = global.StudySprint.utils;
  const { renderGroupedBarChart, renderTaskDonut } = global.StudySprint.charts;

  let rangeMode = 'thisWeek'; // thisWeek | lastWeek | last4Weeks | all

  function getRangeBounds() {
    const thisStart = startOfWeekISO(todayISO());
    if (rangeMode === 'thisWeek') {
      return { start: thisStart, end: addDaysISO(thisStart, 6), label: `This week (${formatWeekRange(thisStart)})`, weeks: 1 };
    }
    if (rangeMode === 'lastWeek') {
      const prev = addDaysISO(thisStart, -7);
      return { start: prev, end: addDaysISO(prev, 6), label: `Last week (${formatWeekRange(prev)})`, weeks: 1 };
    }
    if (rangeMode === 'last4Weeks') {
      const s = addDaysISO(thisStart, -21);
      return { start: s, end: addDaysISO(thisStart, 6), label: 'Last 4 weeks', weeks: 4 };
    }
    return { start: null, end: null, label: 'All recorded data', weeks: 4 };
  }

  function inRange(iso, start, end) {
    if (!start || !end) return true;
    return Boolean(iso && iso >= start && iso <= end);
  }

  function render(container, ctx) {
    const { state } = ctx;
    const bounds = getRangeBounds();
    const thisWeekStart = startOfWeekISO(todayISO());

    const rangeTasks = state.tasks.filter((t) =>
      rangeMode === 'all' ? true : inRange(t.dueDate, bounds.start, bounds.end) || inRange(t.completedAt, bounds.start, bounds.end)
    );
    const completedTasks = rangeTasks.filter((t) => t.completed);
    const overdueTasks = rangeTasks.filter(isTaskOverdue);
    const pendingOnTime = rangeTasks.length - completedTasks.length - overdueTasks.length;
    const taskRate = rangeTasks.length ? Math.round((completedTasks.length / rangeTasks.length) * 100) : 0;

    const rangeSessions = state.sessions.filter((s) => inRange(s.date, bounds.start, bounds.end));
    const plannedMin = rangeSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const completedMin = rangeSessions
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const studyRate = plannedMin ? Math.round((completedMin / plannedMin) * 100) : 0;

    // Weekly chart: always show a helpful 4-week rolling comparison
    const weekSeries = [];
    for (let w = 3; w >= 0; w--) {
      const wStart = addDaysISO(thisWeekStart, -w * 7);
      const wEnd = addDaysISO(wStart, 6);
      const wSess = state.sessions.filter((s) => s.date >= wStart && s.date <= wEnd);
      weekSeries.push({
        label: w === 0 ? 'This wk' : w === 1 ? 'Last wk' : `${w}w ago`,
        sublabel: formatShortDate(wStart),
        plannedMinutes: wSess.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0),
        completedMinutes: wSess
          .filter((s) => s.completed)
          .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0),
      });
    }

    // Subject progress breakdown
    const subjectStats = state.subjects.map((subj) => {
      const sTasks = rangeTasks.filter((t) => t.subjectId === subj.id);
      const sDone = sTasks.filter((t) => t.completed).length;
      const sPct = sTasks.length ? Math.round((sDone / sTasks.length) * 100) : 0;
      const sSess = rangeSessions.filter((s) => s.subjectId === subj.id);
      const sPlanMin = sSess.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
      const sDoneMin = sSess
        .filter((s) => s.completed)
        .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
      return { subj, totalTasks: sTasks.length, doneTasks: sDone, pct: sPct, plannedMin: sPlanMin, doneMin: sDoneMin };
    });

    const hasAnyData = state.tasks.length > 0 || state.sessions.length > 0;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 4 · Progress Tracking</span>
        <div class="module-tabs" role="tablist" aria-label="Progress Tracking views">
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go="progress">${icon('chart')} Overview</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go="exam-readiness">${icon('graduation')} Exam Readiness</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go="weekly-report">${icon('clipboard')} Weekly Report</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go="milestones">${icon('award')} Milestones</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Progress Tracking</h1>
          <p class="page-header__subtitle">Track completed tasks, planned vs. finished study hours, and subject-by-subject momentum.</p>
        </div>
        <div class="segmented" role="group" aria-label="Select reporting range">
          <button type="button" class="segmented__btn ${rangeMode === 'thisWeek' ? 'is-active' : ''}" data-range="thisWeek">This Week</button>
          <button type="button" class="segmented__btn ${rangeMode === 'lastWeek' ? 'is-active' : ''}" data-range="lastWeek">Last Week</button>
          <button type="button" class="segmented__btn ${rangeMode === 'last4Weeks' ? 'is-active' : ''}" data-range="last4Weeks">4 Weeks</button>
          <button type="button" class="segmented__btn ${rangeMode === 'all' ? 'is-active' : ''}" data-range="all">All Time</button>
        </div>
      </header>

      <p class="text-secondary text-sm">Showing metrics for: <strong>${escapeHtml(bounds.label)}</strong></p>

      ${
        !hasAnyData
          ? `<div class="card">
              <div class="empty-state">
                <div class="empty-state__icon">${icon('chart')}</div>
                <div class="empty-state__title">No progress data yet</div>
                <div class="empty-state__text">Add subjects, study tasks, and revision sessions to see your charts and subject breakdowns come to life.</div>
                <div class="flex gap-2 flex-wrap">
                  <button type="button" class="btn btn--primary btn--sm" data-go="subjects-tasks">Add Tasks</button>
                  <button type="button" class="btn btn--secondary btn--sm" data-go="revision-plan">Open Revision Plan</button>
                </div>
              </div>
            </div>`
          : `
      <section class="grid-stats" aria-label="Progress summary">
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Task Completion</span>
            <span class="stat-card__icon stat-card__icon--accent">${icon('target')}</span>
          </div>
          <div class="stat-card__value">${taskRate}%</div>
          <div class="stat-card__meta">${completedTasks.length} of ${rangeTasks.length} tasks done</div>
        </article>

        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Pending Tasks</span>
            <span class="stat-card__icon ${overdueTasks.length ? 'stat-card__icon--warn' : ''}">${icon('checkSquare')}</span>
          </div>
          <div class="stat-card__value">${rangeTasks.length - completedTasks.length}</div>
          <div class="stat-card__meta">${overdueTasks.length ? `${overdueTasks.length} overdue` : 'None overdue'}</div>
        </article>

        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Planned Study Time</span>
            <span class="stat-card__icon">${icon('calendar')}</span>
          </div>
          <div class="stat-card__value">${formatHoursDecimal(plannedMin)}h</div>
          <div class="stat-card__meta">${rangeSessions.length} scheduled session${rangeSessions.length === 1 ? '' : 's'}</div>
        </article>

        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Completed Study Time</span>
            <span class="stat-card__icon stat-card__icon--accent">${icon('clock')}</span>
          </div>
          <div class="stat-card__value">${formatHoursDecimal(completedMin)}h</div>
          <div class="stat-card__meta">${studyRate}% of planned time finished</div>
        </article>
      </section>

      <section class="grid-2">
        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('checkCircle')} Completed vs. Pending Tasks</h2>
              <p class="card__subtitle">Task status breakdown for ${escapeHtml(bounds.label)}</p>
            </div>
          </div>
          ${renderTaskDonut(completedTasks.length, Math.max(0, pendingOnTime), overdueTasks.length)}
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('chart')} Study Time by Week</h2>
              <p class="card__subtitle">Planned vs. completed hours over the past 4 weeks</p>
            </div>
          </div>
          ${renderGroupedBarChart(weekSeries, {
            height: 220,
            slotWidth: 84,
            hasSublabel: true,
            ariaLabel: 'Weekly planned versus completed study hours over the past four weeks',
          })}
        </div>
      </section>

      <section class="card">
        <div class="card__header">
          <div>
            <h2 class="card__title">${icon('book')} Progress by Subject</h2>
            <p class="card__subtitle">Task completion and study time across your subjects (${escapeHtml(bounds.label)})</p>
          </div>
        </div>
        ${
          subjectStats.length
            ? `<div class="item-list">
                ${subjectStats
                  .map(
                    ({ subj, totalTasks, doneTasks, pct, plannedMin: pMin, doneMin }) => `
                  <div class="progress-row" style="padding:12px 14px; background:var(--bg-page); border:1px solid var(--border); border-radius:var(--radius-md);">
                    <div class="progress-row__label">
                      <span class="flex items-center gap-2 font-semibold">
                        <span class="subject-dot" style="background:${escapeHtml(subj.color)};"></span>
                        ${escapeHtml(subj.name)}
                        ${subj.code ? `<span class="text-muted text-sm" style="font-weight:400;">(${escapeHtml(subj.code)})</span>` : ''}
                      </span>
                      <span class="text-secondary text-sm">
                        <strong>${pct}%</strong> · ${doneTasks}/${totalTasks} tasks · ${formatDuration(doneMin)} / ${formatDuration(pMin)} studied
                      </span>
                    </div>
                    <div class="progress-track" aria-label="${escapeHtml(subj.name)} progress ${pct}%">
                      <div class="progress-fill" style="width:${pct}%; background:${escapeHtml(subj.color)};"></div>
                    </div>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : `<div class="empty-state">
                <div class="empty-state__title">No subjects yet</div>
                <div class="empty-state__text">Add subjects in Subjects &amp; Tasks to see per-subject progress bars.</div>
              </div>`
        }
      </section>
      `
      }
    `;

    container.querySelectorAll('[data-range]').forEach((btn) => {
      btn.addEventListener('click', () => {
        rangeMode = btn.getAttribute('data-range');
        render(container, ctx);
      });
    });

    container.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go')));
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.progress = { render };
})(window);
