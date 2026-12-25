/**
 * StudySprint — Module 4 Tab: Exam Readiness Dashboard
 * Shows days until each exam, completed revision activities, remaining topics/tasks,
 * and a clearly explained activity-based Preparation Indicator (explicitly NOT a
 * guaranteed exam score).
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml, todayISO, diffDays, formatDayMonth, formatDuration, hexToRgba } = global.StudySprint.utils;
  const { getConfidenceMeta } = global.StudySprint.sr;

  function computeExamReadiness(state, exam) {
    const today = todayISO();
    const daysLeft = diffDays(today, exam.date);

    const subjTasks = state.tasks.filter((t) => t.subjectId === exam.subjectId);
    const doneTasks = subjTasks.filter((t) => t.completed);
    const remainingTasks = subjTasks.filter((t) => !t.completed);

    const subjSessions = state.sessions.filter((s) => s.subjectId === exam.subjectId);
    const doneSessions = subjSessions.filter((s) => s.completed);
    const studiedMinutes = doneSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);

    const subjTopics = (state.topics || []).filter((t) => t.subjectId === exam.subjectId);
    const dueTopics = subjTopics.filter((t) => !t.nextReviewDate || t.nextReviewDate <= today);
    const remainingTopics = subjTopics.filter((t) => (Number(t.confidence) || 3) < 4 || !t.lastReviewedAt);
    const avgConf = subjTopics.length
      ? subjTopics.reduce((sum, t) => sum + (Number(t.confidence) || 3), 0) / subjTopics.length
      : null;

    // Transparent weighted preparation indicator (activity & self-rating only)
    const components = [];
    if (subjTasks.length > 0) {
      components.push({
        label: 'Tasks completed',
        detail: `${doneTasks.length} of ${subjTasks.length}`,
        score: doneTasks.length / subjTasks.length,
        weight: 30,
      });
    }
    components.push({
      label: 'Revision sessions logged',
      detail: `${doneSessions.length} session${doneSessions.length === 1 ? '' : 's'} (${formatDuration(studiedMinutes)})`,
      score: Math.min(1, doneSessions.length / 4),
      weight: 35,
    });
    if (subjTopics.length > 0) {
      components.push({
        label: 'Topic confidence',
        detail: `${avgConf.toFixed(1)} / 5 avg`,
        score: (avgConf - 1) / 4,
        weight: 20,
      });
      const currentRatio = (subjTopics.length - dueTopics.length) / subjTopics.length;
      components.push({
        label: 'Spaced reviews up to date',
        detail: `${subjTopics.length - dueTopics.length} of ${subjTopics.length}`,
        score: currentRatio,
        weight: 15,
      });
    }

    const totalWeight = components.reduce((s, c) => s + c.weight, 0);
    const indicator = Math.round(
      components.reduce((s, c) => s + c.score * (c.weight / totalWeight) * 100, 0)
    );

    const statusLabel =
      indicator >= 75
        ? 'Well underway'
        : indicator >= 45
        ? 'Building momentum'
        : 'Needs steady revision';

    return {
      daysLeft,
      doneTasks,
      remainingTasks,
      doneSessions,
      studiedMinutes,
      subjTopics,
      remainingTopics,
      dueTopics,
      avgConf,
      components,
      indicator,
      statusLabel,
    };
  }

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const today = todayISO();
    const upcomingExams = state.exams
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));

    const cardsHtml = upcomingExams.length
      ? `<div class="item-list">
          ${upcomingExams
            .map((exam) => {
              const subj = helpers.getSubject(exam.subjectId);
              const color = subj ? subj.color : '#1b5e43';
              const r = computeExamReadiness(state, exam);
              const confMeta = r.avgConf !== null ? getConfidenceMeta(r.avgConf) : null;
              const isSoon = r.daysLeft <= 7;

              return `
                <article class="card readiness-card">
                  <div class="readiness-card__top">
                    <div class="flex items-center gap-3" style="min-width:0;flex:1;">
                      <div class="exam-countdown ${isSoon ? 'exam-countdown--soon' : ''}">
                        <span class="exam-countdown__num">${r.daysLeft === 0 ? 'Today' : r.daysLeft}</span>
                        <span class="exam-countdown__label">${r.daysLeft === 0 ? 'Exam' : r.daysLeft === 1 ? 'Day left' : 'Days left'}</span>
                      </div>
                      <div style="min-width:0;">
                        <h3 style="font-size:1.12rem;">${escapeHtml(exam.title)}</h3>
                        <div class="task-row__meta mt-2" style="margin-top:4px;">
                          <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)};color:${color};">
                            <span class="badge--dot"></span>${escapeHtml(subj ? subj.name : 'Subject')}
                          </span>
                          <span class="meta-inline">${icon('calendar')} ${escapeHtml(formatDayMonth(exam.date))}</span>
                          ${confMeta ? `<span class="badge" style="background:${confMeta.bg};color:${confMeta.color};">Avg confidence: ${r.avgConf.toFixed(1)}/5</span>` : ''}
                        </div>
                      </div>
                    </div>

                    <div class="readiness-gauge">
                      <div class="readiness-gauge__val">${r.indicator}%</div>
                      <div class="readiness-gauge__label">${escapeHtml(r.statusLabel)}</div>
                    </div>
                  </div>

                  <div class="progress-track mt-3" aria-label="${escapeHtml(exam.title)} preparation indicator ${r.indicator}%">
                    <div class="progress-fill ${r.indicator < 45 ? 'progress-fill--warn' : ''}" style="width:${r.indicator}%;"></div>
                  </div>

                  <div class="info-list mt-3">
                    <div class="info-tile">
                      <div class="info-tile__label">Completed Activities</div>
                      <div class="info-tile__val" style="font-size:1.08rem;">${r.doneSessions.length} sess · ${r.doneTasks.length} tasks</div>
                    </div>
                    <div class="info-tile">
                      <div class="info-tile__label">Study Time Logged</div>
                      <div class="info-tile__val" style="font-size:1.08rem;">${formatDuration(r.studiedMinutes)}</div>
                    </div>
                    <div class="info-tile">
                      <div class="info-tile__label">Remaining Tasks</div>
                      <div class="info-tile__val" style="font-size:1.08rem;">${r.remainingTasks.length}</div>
                    </div>
                    <div class="info-tile">
                      <div class="info-tile__label">Topics to Strengthen</div>
                      <div class="info-tile__val" style="font-size:1.08rem;">${r.remainingTopics.length}${r.dueTopics.length ? ` (${r.dueTopics.length} due)` : ''}</div>
                    </div>
                  </div>

                  <div class="mt-3">
                    <div class="form-label mb-2">How this preparation indicator was calculated</div>
                    <div class="breakdown-grid">
                      ${r.components
                        .map(
                          (c) => `
                        <div class="breakdown-item">
                          <div class="flex justify-between text-sm">
                            <span>${escapeHtml(c.label)}</span>
                            <strong>${escapeHtml(c.detail)}</strong>
                          </div>
                          <div class="progress-track progress-track--sm mt-2" style="margin-top:5px;">
                            <div class="progress-fill" style="width:${Math.round(c.score * 100)}%;"></div>
                          </div>
                        </div>
                      `
                        )
                        .join('')}
                    </div>
                  </div>

                  <div class="flex flex-wrap gap-2 mt-3">
                    <button type="button" class="btn btn--soft btn--sm" data-go-tab="revision-plan">${icon('calendar')} Plan Revision</button>
                    <button type="button" class="btn btn--soft btn--sm" data-go-tab="focus-mode">${icon('timer')} Start Focus Sprint</button>
                    <button type="button" class="btn btn--ghost btn--sm" data-go-tab="confidence">${icon('gauge')} Update Confidence</button>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `<div class="card">
          <div class="empty-state">
            <div class="empty-state__icon">${icon('graduation')}</div>
            <div class="empty-state__title">No upcoming exams found</div>
            <div class="empty-state__text">Add an exam date inside the Revision Planner to track your preparation activities and remaining topics here.</div>
            <button type="button" class="btn btn--primary btn--sm" data-go-tab="revision-plan">${icon('plus')} Add Exam in Planner</button>
          </div>
        </div>`;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 4 · Progress Tracking</span>
        <div class="module-tabs" role="tablist" aria-label="Progress Tracking views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="progress">${icon('chart')} Overview</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="exam-readiness">${icon('graduation')} Exam Readiness</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="weekly-report">${icon('clipboard')} Weekly Report</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="milestones">${icon('award')} Milestones</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Exam Readiness Dashboard</h1>
          <p class="page-header__subtitle">See days remaining, completed revision activities, remaining topics, and a transparent preparation indicator for each upcoming exam.</p>
        </div>
      </header>

      <div class="notice-banner" role="note">
        <span class="notice-banner__icon">${icon('info')}</span>
        <div class="notice-banner__body">
          <strong>Activity indicator, not a score prediction:</strong> This preparation indicator summarizes your recorded study sessions, completed tasks, topic confidence ratings, and spaced-repetition reviews. It is meant to guide what to revise next and is <strong>not</strong> a guaranteed exam grade or score.
        </div>
      </div>

      ${cardsHtml}
    `;

    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.examReadiness = { render };
})(window);
