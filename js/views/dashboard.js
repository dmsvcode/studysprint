/**
 * StudySprint — Module 1: Dashboard View
 * Displays welcome greeting, today's date, summary KPI cards, today's sessions,
 * upcoming deadlines, compact weekly progress chart, and quick action buttons.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const {
    escapeHtml,
    todayISO,
    formatFullDate,
    formatShortDate,
    formatDuration,
    formatHoursDecimal,
    startOfWeekISO,
    getWeekDates,
    parseISODate,
    diffDays,
    isTaskOverdue,
    relativeDueLabel,
    hexToRgba,
    DAY_NAMES_SHORT,
  } = global.StudySprint.utils;
  const { renderGroupedBarChart } = global.StudySprint.charts;

  function greetingPrefix() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const today = todayISO();
    const weekStart = startOfWeekISO(today);
    const weekDates = getWeekDates(weekStart);
    const weekSet = new Set(weekDates);

    const upcomingExams = state.exams
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
    const nextExam = upcomingExams[0] || null;

    const pendingTasks = state.tasks.filter((t) => !t.completed);
    const overdueCount = pendingTasks.filter(isTaskOverdue).length;
    const completedTasks = state.tasks.filter((t) => t.completed);

    const weekSessions = state.sessions.filter((s) => weekSet.has(s.date));
    const weekPlannedMin = weekSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const weekCompletedMin = weekSessions
      .filter((s) => s.completed)
      .reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const goalMin = (Number(state.preferences.weeklyGoalHours) || 10) * 60;
    const goalPct = Math.min(100, Math.round((weekCompletedMin / goalMin) * 100));

    const todaySessions = state.sessions
      .filter((s) => s.date === today)
      .sort((a, b) => Number(a.completed) - Number(b.completed));

    // Upcoming deadlines: overdue + next 10 days (incomplete)
    const deadlines = pendingTasks
      .filter((t) => t.dueDate && diffDays(today, t.dueDate) <= 10)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6);

    // Daily chart items for current week
    const chartItems = weekDates.map((iso) => {
      const d = parseISODate(iso);
      const daySess = state.sessions.filter((s) => s.date === iso);
      return {
        label: d ? DAY_NAMES_SHORT[d.getDay()] : iso,
        plannedMinutes: daySess.reduce((acc, s) => acc + (Number(s.durationMinutes) || 0), 0),
        completedMinutes: daySess
          .filter((s) => s.completed)
          .reduce((acc, s) => acc + (Number(s.durationMinutes) || 0), 0),
      };
    });

    const sampleBannerHtml =
      state.hasSampleData && !state.sampleBannerDismissed
        ? `
        <div class="notice-banner notice-banner--mint" role="status">
          <span class="notice-banner__icon">${icon('sparkles')}</span>
          <div class="notice-banner__body">
            <strong>Sample data is loaded</strong> so you can explore StudySprint right away. You can edit anything, or remove sample data anytime from Settings.
          </div>
          <div class="notice-banner__actions">
            <button type="button" class="btn btn--secondary btn--sm" data-dash-action="remove-sample">Remove sample data</button>
            <button type="button" class="icon-btn" data-dash-action="dismiss-banner" aria-label="Dismiss notice">${icon('x')}</button>
          </div>
        </div>
      `
        : '';

    const todaySessionsHtml = todaySessions.length
      ? `<div class="item-list">
          ${todaySessions
            .map((s) => {
              const subj = helpers.getSubject(s.subjectId);
              const color = subj ? subj.color : '#1b5e43';
              return `
              <div class="task-row ${s.completed ? 'is-completed' : ''}" style="padding:12px 14px;">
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
                    <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">
                      <span class="badge--dot"></span>${escapeHtml(subj ? subj.name : 'General')}
                    </span>
                    <span class="meta-inline">${icon('clock')} ${formatDuration(s.durationMinutes)}</span>
                    ${s.completed ? '<span class="badge badge--done">Done</span>' : '<span class="badge badge--today">Today</span>'}
                  </div>
                </div>
              </div>`;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('calendar')}</div>
          <div class="empty-state__title">No study sessions scheduled today</div>
          <div class="empty-state__text">Generate a suggested weekly revision plan or add a quick session for today.</div>
          <button type="button" class="btn btn--secondary btn--sm" data-nav-go="revision-plan">Open Revision Plan</button>
        </div>`;

    const deadlinesHtml = deadlines.length
      ? `<div class="item-list">
          ${deadlines
            .map((t) => {
              const subj = helpers.getSubject(t.subjectId);
              const overdue = isTaskOverdue(t);
              const color = subj ? subj.color : '#1b5e43';
              return `
              <div class="task-row ${overdue ? 'is-overdue' : ''}" style="padding:12px 14px;">
                <button
                  type="button"
                  class="check-circle"
                  data-toggle-task="${escapeHtml(t.id)}"
                  aria-label="Mark task complete: ${escapeHtml(t.title)}"
                >${icon('check')}</button>
                <div class="task-row__body">
                  <div class="task-row__title">${escapeHtml(t.title)}</div>
                  <div class="task-row__meta">
                    <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">${escapeHtml(subj ? subj.name : 'Unassigned')}</span>
                    <span class="badge ${overdue ? 'badge--overdue' : diffDays(today, t.dueDate) === 0 ? 'badge--today' : 'badge--priority-low'}">
                      ${escapeHtml(relativeDueLabel(t.dueDate, false))}
                    </span>
                    <span class="meta-inline">${icon('clock')} ${formatDuration(t.estimatedMinutes)}</span>
                  </div>
                </div>
              </div>`;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('checkCircle')}</div>
          <div class="empty-state__title">No urgent deadlines</div>
          <div class="empty-state__text">You have no upcoming tasks due in the next 10 days. Nice breathing room!</div>
          <button type="button" class="btn btn--secondary btn--sm" data-dash-action="add-task">${icon('plus')} Add Task</button>
        </div>`;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 1 · Dashboard &amp; Settings</span>
        <div class="module-tabs" role="tablist" aria-label="Dashboard and Settings views">
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-nav-go="dashboard">${icon('dashboard')} Dashboard</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-nav-go="settings">${icon('settings')} Settings</button>
        </div>
      </div>

      ${sampleBannerHtml}

      <section class="welcome-hero" aria-label="Welcome summary">
        <div>
          <span class="welcome-hero__date">${icon('calendar')} ${escapeHtml(formatFullDate(today))}</span>
          <h1 class="welcome-hero__title">${greetingPrefix()}, ${escapeHtml(state.profile.name)}!</h1>
          <p class="welcome-hero__text">
            ${
              nextExam
                ? `Your next exam is <strong>${escapeHtml(nextExam.title)}</strong> (${escapeHtml(helpers.getSubjectName(nextExam.subjectId))}) ${
                    diffDays(today, nextExam.date) === 0
                      ? 'today'
                      : `in <strong>${diffDays(today, nextExam.date)} day${diffDays(today, nextExam.date) === 1 ? '' : 's'}</strong>`
                  }. Keep a steady pace with today’s sessions.`
                : 'Stay organized by adding your subjects, upcoming deadlines, and exam dates to build a calm weekly revision plan.'
            }
          </p>
        </div>
        <div class="welcome-hero__actions">
          <button type="button" class="btn btn--primary" data-dash-action="add-task">${icon('plus')} Add Task</button>
          <button type="button" class="btn btn--secondary" data-dash-action="add-subject">${icon('book')} Add Subject</button>
          <button type="button" class="btn btn--soft" data-nav-go="focus-mode">${icon('timer')} Focus Mode</button>
          <button type="button" class="btn btn--soft" data-nav-go="revision-plan">${icon('calendar')} Study Plan</button>
        </div>
      </section>

      <section class="grid-stats" aria-label="Key study metrics">
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Upcoming Exams</span>
            <span class="stat-card__icon ${nextExam && diffDays(today, nextExam.date) <= 7 ? 'stat-card__icon--warn' : 'stat-card__icon--accent'}">${icon('graduation')}</span>
          </div>
          <div class="stat-card__value">${upcomingExams.length}</div>
          <div class="stat-card__meta">
            ${nextExam ? `Next: ${escapeHtml(formatShortDate(nextExam.date))} (${escapeHtml(nextExam.title)})` : 'No upcoming exams'}
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Pending Tasks</span>
            <span class="stat-card__icon ${overdueCount > 0 ? 'stat-card__icon--warn' : ''}">${icon('checkSquare')}</span>
          </div>
          <div class="stat-card__value">${pendingTasks.length}</div>
          <div class="stat-card__meta">
            ${overdueCount > 0 ? `${overdueCount} ${overdueCount === 1 ? 'needs' : 'need'} gentle catch-up` : 'All pending tasks on track'}
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Completed Tasks</span>
            <span class="stat-card__icon stat-card__icon--accent">${icon('checkCircle')}</span>
          </div>
          <div class="stat-card__value">${completedTasks.length}</div>
          <div class="stat-card__meta">
            ${state.tasks.length ? `${Math.round((completedTasks.length / state.tasks.length) * 100)}% of all tasks finished` : 'Add tasks to track completion'}
          </div>
        </article>

        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Study Hours (Week)</span>
            <span class="stat-card__icon">${icon('clock')}</span>
          </div>
          <div class="stat-card__value">${formatHoursDecimal(weekCompletedMin)}<span style="font-size:1rem;font-weight:600;color:var(--text-muted);"> / ${formatHoursDecimal(weekPlannedMin)}h</span></div>
          <div class="stat-card__meta">
            <div class="progress-track progress-track--sm" style="margin-top:4px;" aria-label="Weekly goal progress ${goalPct}%">
              <div class="progress-fill" style="width:${goalPct}%"></div>
            </div>
            <span style="display:block;margin-top:4px;">${goalPct}% of ${state.preferences.weeklyGoalHours}h weekly goal</span>
          </div>
        </article>
      </section>

      <section class="grid-quick-tools" aria-label="Study tools overview">
        <button type="button" class="tool-card" data-nav-go="spaced-repetition">
          <span class="stat-card__icon stat-card__icon--accent">${icon('brain')}</span>
          <div style="text-align:left;min-width:0;">
            <div class="font-semibold">Spaced Repetition</div>
            <div class="text-muted text-sm">${(state.topics || []).filter((t) => !t.nextReviewDate || t.nextReviewDate <= today).length} topic review(s) due today</div>
          </div>
          <span class="tool-card__arrow">${icon('arrowRight')}</span>
        </button>
        <button type="button" class="tool-card" data-nav-go="exam-readiness">
          <span class="stat-card__icon">${icon('graduation')}</span>
          <div style="text-align:left;min-width:0;">
            <div class="font-semibold">Exam Readiness</div>
            <div class="text-muted text-sm">${upcomingExams.length} upcoming exam${upcomingExams.length === 1 ? '' : 's'} tracked</div>
          </div>
          <span class="tool-card__arrow">${icon('arrowRight')}</span>
        </button>
        <button type="button" class="tool-card" data-nav-go="weekly-report">
          <span class="stat-card__icon">${icon('clipboard')}</span>
          <div style="text-align:left;min-width:0;">
            <div class="font-semibold">Weekly Report</div>
            <div class="text-muted text-sm">Summary &amp; PDF export</div>
          </div>
          <span class="tool-card__arrow">${icon('arrowRight')}</span>
        </button>
        ${
          state.preferences.showMilestones !== false
            ? `<button type="button" class="tool-card" data-nav-go="milestones">
                <span class="stat-card__icon stat-card__icon--accent">${icon('award')}</span>
                <div style="text-align:left;min-width:0;">
                  <div class="font-semibold">Study Milestones</div>
                  <div class="text-muted text-sm">${global.StudySprint.milestones.evaluateMilestones(state).earnedCount} badges earned</div>
                </div>
                <span class="tool-card__arrow">${icon('arrowRight')}</span>
              </button>`
            : `<button type="button" class="tool-card" data-nav-go="confidence">
                <span class="stat-card__icon">${icon('gauge')}</span>
                <div style="text-align:left;min-width:0;">
                  <div class="font-semibold">Topic Confidence</div>
                  <div class="text-muted text-sm">${(state.topics || []).length} topics rated</div>
                </div>
                <span class="tool-card__arrow">${icon('arrowRight')}</span>
              </button>`
        }
      </section>

      <section class="grid-dashboard">
        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('clock')} Today’s Study Sessions</h2>
              <p class="card__subtitle">${todaySessions.filter((s) => s.completed).length} of ${todaySessions.length} completed today</p>
            </div>
            <button type="button" class="btn btn--ghost btn--sm" data-nav-go="revision-plan">Manage plan ${icon('arrowRight')}</button>
          </div>
          ${todaySessionsHtml}
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('alert')} Upcoming Deadlines</h2>
              <p class="card__subtitle">Tasks due soon or awaiting catch-up</p>
            </div>
            <button type="button" class="btn btn--ghost btn--sm" data-nav-go="subjects-tasks">All tasks ${icon('arrowRight')}</button>
          </div>
          ${deadlinesHtml}
        </div>
      </section>

      <section class="card">
        <div class="card__header">
          <div>
            <h2 class="card__title">${icon('chart')} Weekly Study Progress</h2>
            <p class="card__subtitle">Planned vs. completed study hours for this week</p>
          </div>
          <button type="button" class="btn btn--secondary btn--sm" data-nav-go="progress">Detailed Progress</button>
        </div>
        ${
          weekPlannedMin === 0 && weekCompletedMin === 0
            ? `<div class="empty-state">
                <div class="empty-state__icon">${icon('chart')}</div>
                <div class="empty-state__title">No study time logged this week yet</div>
                <div class="empty-state__text">Create a revision plan to fill your week with manageable study blocks.</div>
                <button type="button" class="btn btn--primary btn--sm" data-nav-go="revision-plan">Create Revision Plan</button>
              </div>`
            : renderGroupedBarChart(chartItems, { height: 220, ariaLabel: 'This week planned versus completed study hours' })
        }
      </section>
    `;

    // Wire actions
    container.querySelectorAll('[data-nav-go]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-nav-go')));
    });

    container.querySelectorAll('[data-dash-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-dash-action');
        if (action === 'add-task') ctx.openTaskModal();
        else if (action === 'add-subject') ctx.openSubjectModal();
        else if (action === 'dismiss-banner') {
          ctx.state.sampleBannerDismissed = true;
          ctx.commit({ rerender: true });
        } else if (action === 'remove-sample') {
          ctx.confirmRemoveSampleData();
        }
      });
    });

    container.querySelectorAll('[data-toggle-session]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.toggleSessionComplete(btn.getAttribute('data-toggle-session'));
      });
    });

    container.querySelectorAll('[data-toggle-task]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.toggleTaskComplete(btn.getAttribute('data-toggle-task'));
      });
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.dashboard = { render };
})(window);
