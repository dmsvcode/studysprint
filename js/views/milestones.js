/**
 * StudySprint — Module 4 Tab: Encouraging Study Milestones & Weekly Consistency
 * Optional badges celebrating tasks completed, focus sprints, spaced-repetition
 * reviews, and steady weekly study days — never penalizing students for breaks.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml, formatDuration } = global.StudySprint.utils;
  const { evaluateMilestones } = global.StudySprint.milestones;

  function render(container, ctx) {
    const { state } = ctx;
    const enabled = state.preferences.showMilestones !== false;
    const data = evaluateMilestones(state);

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 4 · Progress Tracking</span>
        <div class="module-tabs" role="tablist" aria-label="Progress Tracking views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="progress">${icon('chart')} Overview</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="exam-readiness">${icon('graduation')} Exam Readiness</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="weekly-report">${icon('clipboard')} Weekly Report</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="milestones">${icon('award')} Milestones</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Study Milestones</h1>
          <p class="page-header__subtitle">Gentle, optional badges celebrating steady progress. Taking rest days never resets your achievements.</p>
        </div>
        <label class="toggle-pill">
          <input type="checkbox" id="toggle-milestones" ${enabled ? 'checked' : ''} />
          <span>Show badges</span>
        </label>
      </header>

      <section class="grid-stats" aria-label="Milestone summary">
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Badges Earned</span>
            <span class="stat-card__icon stat-card__icon--accent">${icon('award')}</span>
          </div>
          <div class="stat-card__value">${data.earnedCount} <span style="font-size:1rem;color:var(--text-muted);font-weight:600;">/ ${data.totalCount}</span></div>
          <div class="stat-card__meta">Permanent — never lost on breaks</div>
        </article>
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Active Days (This Week)</span>
            <span class="stat-card__icon stat-card__icon--accent">${icon('leaf')}</span>
          </div>
          <div class="stat-card__value">${data.consistency.thisWeekActive}</div>
          <div class="stat-card__meta">${data.consistency.totalActiveLast4} active days over 4 weeks</div>
        </article>
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Completed Study Time</span>
            <span class="stat-card__icon">${icon('clock')}</span>
          </div>
          <div class="stat-card__value">${formatDuration(data.totals.totalStudiedMin)}</div>
          <div class="stat-card__meta">${data.totals.focusSessions} Focus Mode sprint${data.totals.focusSessions === 1 ? '' : 's'}</div>
        </article>
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Reviews &amp; Tasks</span>
            <span class="stat-card__icon">${icon('checkCircle')}</span>
          </div>
          <div class="stat-card__value">${data.totals.completedTasks + data.totals.reviewCount}</div>
          <div class="stat-card__meta">${data.totals.completedTasks} tasks · ${data.totals.reviewCount} reviews</div>
        </article>
      </section>

      <section class="card" aria-labelledby="consistency-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="consistency-heading">${icon('leaf')} Weekly Study Consistency</h2>
            <p class="card__subtitle">Every calm study day counts — rest days are part of sustainable learning</p>
          </div>
        </div>
        <div class="consistency-grid">
          ${data.consistency.weeks
            .map(
              (wk) => `
            <div class="consistency-row">
              <div class="consistency-row__label">
                <strong>${escapeHtml(wk.label)}</strong>
                <span class="text-muted text-sm">${wk.activeCount} day${wk.activeCount === 1 ? '' : 's'}</span>
              </div>
              <div class="consistency-dots">
                ${wk.days
                  .map(
                    (d) => `
                  <div class="consistency-dot ${d.active ? 'is-active' : ''} ${d.isToday ? 'is-today' : ''} ${d.isFuture ? 'is-future' : ''}" title="${escapeHtml(d.fullDay)} (${escapeHtml(d.iso)}): ${d.active ? 'Activity logged' : d.isFuture ? 'Upcoming' : 'Rest day'}">
                    ${escapeHtml(d.dayLabel)}
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </section>

      ${
        enabled
          ? `<section class="card" aria-labelledby="badges-heading">
              <div class="card__header">
                <div>
                  <h2 class="card__title" id="badges-heading">${icon('award')} Optional Achievement Badges</h2>
                  <p class="card__subtitle">Small encouragements as you build steady study habits</p>
                </div>
              </div>
              <div class="badge-grid">
                ${data.badges
                  .map(
                    (b) => `
                  <article class="milestone-card ${b.earned ? 'is-earned' : ''}">
                    <div class="milestone-card__icon">${icon(b.icon)}</div>
                    <div class="milestone-card__body">
                      <div class="flex items-center justify-between gap-2">
                        <h3 class="milestone-card__title">${escapeHtml(b.title)}</h3>
                        ${b.earned ? '<span class="badge badge--done">Earned</span>' : ''}
                      </div>
                      <p class="text-secondary text-sm">${escapeHtml(b.desc)}</p>
                      <div class="progress-track progress-track--sm mt-2" style="margin-top:8px;">
                        <div class="progress-fill" style="width:${b.pct}%;"></div>
                      </div>
                      <span class="form-hint">${escapeHtml(b.progressText)}</span>
                    </div>
                  </article>
                `
                  )
                  .join('')}
              </div>
            </section>`
          : `<div class="notice-banner" role="status">
              <span class="notice-banner__icon">${icon('info')}</span>
              <div class="notice-banner__body">Optional badges are hidden right now. Flip <strong>Show badges</strong> above anytime if you'd like to display them again.</div>
            </div>`
      }
    `;

    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });
    const toggle = container.querySelector('#toggle-milestones');
    if (toggle) {
      toggle.addEventListener('change', (e) => {
        state.preferences.showMilestones = e.target.checked;
        ctx.commit({ rerender: true });
      });
    }
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.milestones = { render };
})(window);
