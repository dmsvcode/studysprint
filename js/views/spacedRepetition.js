/**
 * StudySprint — Module 3 Tab: Spaced Repetition
 * Lets students add/review study topics, rate recall as Hard, Okay, or Easy,
 * automatically schedules the next review date, and records review history.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml, formatShortDate, formatDayMonth, hexToRgba } = global.StudySprint.utils;
  const { getConfidenceMeta, getDueStatus } = global.StudySprint.sr;

  let activeFilter = 'all'; // all | due | upcoming | later

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const topics = state.topics || [];
    const history = state.reviewHistory || [];

    const enriched = topics
      .map((t) => ({ topic: t, due: getDueStatus(t), conf: getConfidenceMeta(t.confidence) }))
      .sort((a, b) => (a.topic.nextReviewDate || '').localeCompare(b.topic.nextReviewDate || ''));

    const dueItems = enriched.filter((x) => x.due.kind === 'overdue' || x.due.kind === 'due');
    const upcomingItems = enriched.filter((x) => x.due.kind === 'upcoming');
    const laterItems = enriched.filter((x) => x.due.kind === 'later');

    const shown =
      activeFilter === 'due'
        ? dueItems
        : activeFilter === 'upcoming'
        ? upcomingItems
        : activeFilter === 'later'
        ? laterItems
        : enriched;

    const listHtml =
      topics.length === 0
        ? `<div class="empty-state">
            <div class="empty-state__icon">${icon('brain')}</div>
            <div class="empty-state__title">No study topics yet</div>
            <div class="empty-state__text">Add topics you want to remember long-term. After reviewing a topic, rate your recall as Hard, Okay, or Easy to schedule the next review.</div>
            <button type="button" class="btn btn--primary btn--sm" data-sr-action="add-topic">${icon('plus')} Add Topic</button>
          </div>`
        : shown.length === 0
        ? `<div class="empty-state">
            <div class="empty-state__icon">${icon('checkCircle')}</div>
            <div class="empty-state__title">${activeFilter === 'due' ? 'You are all caught up for today!' : 'No topics in this group'}</div>
            <div class="empty-state__text">${activeFilter === 'due' ? 'Switch to "All topics" to review ahead or add a new topic.' : 'Choose another filter above to browse your topics.'}</div>
            <button type="button" class="btn btn--secondary btn--sm" data-sr-filter="all">Show All Topics</button>
          </div>`
        : `<div class="item-list">
            ${shown
              .map(({ topic, due, conf }) => {
                const subj = helpers.getSubject(topic.subjectId);
                const color = subj ? subj.color : '#1b5e43';
                const isDue = due.kind === 'overdue' || due.kind === 'due';
                return `
                  <article class="sr-card ${isDue ? 'is-due' : ''}">
                    <div class="sr-card__body">
                      <div class="flex items-center flex-wrap gap-2">
                        <span class="sr-card__title">${escapeHtml(topic.title)}</span>
                        <span class="badge ${due.kind === 'overdue' ? 'badge--overdue' : isDue ? 'badge--today' : 'badge--priority-low'}">${escapeHtml(due.label)}</span>
                        <span class="badge" style="background:${conf.bg};color:${conf.color};">Confidence: ${topic.confidence || 3}/5</span>
                      </div>
                      ${topic.notes ? `<p class="task-row__notes">${escapeHtml(topic.notes)}</p>` : ''}
                      <div class="task-row__meta">
                        <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">
                          <span class="badge--dot"></span>${escapeHtml(subj ? subj.name : 'General')}
                        </span>
                        <span class="meta-inline">${icon('calendar')} Next: ${escapeHtml(formatShortDate(topic.nextReviewDate))}</span>
                        <span class="meta-inline">${icon('refresh')} Interval: ${topic.intervalDays || 0}d · Reviews: ${topic.repetitionCount || 0}</span>
                        ${topic.lastRating ? `<span class="meta-inline">Last: <strong>${escapeHtml(topic.lastRating)}</strong></span>` : ''}
                      </div>
                    </div>

                    <div class="sr-card__actions">
                      <span class="form-hint" style="margin-right:4px;">Rate recall:</span>
                      <button type="button" class="btn btn--sm sr-rate-btn sr-rate-btn--hard" data-review-topic="${escapeHtml(topic.id)}" data-rating="hard">Hard <small>(1d)</small></button>
                      <button type="button" class="btn btn--sm sr-rate-btn sr-rate-btn--okay" data-review-topic="${escapeHtml(topic.id)}" data-rating="okay">Okay</button>
                      <button type="button" class="btn btn--sm sr-rate-btn sr-rate-btn--easy" data-review-topic="${escapeHtml(topic.id)}" data-rating="easy">Easy</button>
                      <button type="button" class="icon-btn" data-edit-topic="${escapeHtml(topic.id)}" aria-label="Edit topic">${icon('edit')}</button>
                      <button type="button" class="icon-btn icon-btn--danger" data-delete-topic="${escapeHtml(topic.id)}" aria-label="Delete topic">${icon('trash')}</button>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`;

    const historyHtml = history.length
      ? `<div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Topic</th>
                <th>Subject</th>
                <th>Rating</th>
                <th>Interval</th>
                <th>Next Review</th>
              </tr>
            </thead>
            <tbody>
              ${history
                .slice(0, 15)
                .map((r) => {
                  const subj = helpers.getSubject(r.subjectId);
                  const rClass =
                    r.rating === 'hard'
                      ? 'badge--overdue'
                      : r.rating === 'easy'
                      ? 'badge--done'
                      : 'badge--priority-medium';
                  return `
                    <tr>
                      <td>${escapeHtml(formatShortDate(r.date))}</td>
                      <td class="font-semibold">${escapeHtml(r.topicTitle)}</td>
                      <td>${escapeHtml(subj ? subj.name : 'General')}</td>
                      <td><span class="badge ${rClass}" style="text-transform:capitalize;">${escapeHtml(r.rating)}</span></td>
                      <td>${r.prevIntervalDays}d → ${r.nextIntervalDays}d</td>
                      <td>${escapeHtml(formatDayMonth(r.nextReviewDate))}</td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('clipboard')}</div>
          <div class="empty-state__title">No review history recorded yet</div>
          <div class="empty-state__text">Click Hard, Okay, or Easy on a topic above to log your first spaced-repetition review.</div>
        </div>`;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 3 · Revision Planner</span>
        <div class="module-tabs" role="tablist" aria-label="Revision Planner views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="revision-plan">${icon('calendar')} Weekly Plan</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="spaced-repetition">${icon('brain')} Spaced Repetition</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="focus-mode">${icon('timer')} Focus Mode</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Spaced Repetition</h1>
          <p class="page-header__subtitle">Record study topics, rate how easily you recalled each one, and let StudySprint schedule your next review automatically.</p>
        </div>
        <div class="page-header__actions">
          <button type="button" class="btn btn--secondary" data-go-tab="confidence">${icon('gauge')} Confidence View</button>
          <button type="button" class="btn btn--primary" data-sr-action="add-topic">${icon('plus')} Add Study Topic</button>
        </div>
      </header>

      <section class="grid-stats" aria-label="Review queue summary">
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Due Now</span>
            <span class="stat-card__icon ${dueItems.length ? 'stat-card__icon--warn' : 'stat-card__icon--accent'}">${icon('brain')}</span>
          </div>
          <div class="stat-card__value">${dueItems.length}</div>
          <div class="stat-card__meta">Shown inside your Revision Planner</div>
        </article>
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Next 7 Days</span>
            <span class="stat-card__icon">${icon('calendar')}</span>
          </div>
          <div class="stat-card__value">${upcomingItems.length}</div>
          <div class="stat-card__meta">Scheduled upcoming reviews</div>
        </article>
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Later / Steady</span>
            <span class="stat-card__icon stat-card__icon--accent">${icon('checkCircle')}</span>
          </div>
          <div class="stat-card__value">${laterItems.length}</div>
          <div class="stat-card__meta">More than 7 days out</div>
        </article>
        <article class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">Reviews Logged</span>
            <span class="stat-card__icon">${icon('refresh')}</span>
          </div>
          <div class="stat-card__value">${history.length}</div>
          <div class="stat-card__meta">Total saved recall ratings</div>
        </article>
      </section>

      <div class="notice-banner" role="note">
        <span class="notice-banner__icon">${icon('info')}</span>
        <div class="notice-banner__body">
          <strong>How intervals adjust:</strong>
          <strong>Hard</strong> resets the interval to <strong>1 day</strong> so you revisit it soon;
          <strong>Okay</strong> increases it steadily (2 → 3 → 5 → 8+ days);
          <strong>Easy</strong> pushes it further out (4 → 6 → 13+ days). All ratings also update your topic confidence and feed into the Adaptive Revision Planner.
        </div>
      </div>

      <section class="card">
        <div class="card__header">
          <div>
            <h2 class="card__title">${icon('brain')} Study Topics Queue</h2>
            <p class="card__subtitle">Showing ${shown.length} of ${topics.length} topic${topics.length === 1 ? '' : 's'}</p>
          </div>
          <div class="segmented" role="group" aria-label="Filter review queue">
            <button type="button" class="segmented__btn ${activeFilter === 'all' ? 'is-active' : ''}" data-sr-filter="all">All (${enriched.length})</button>
            <button type="button" class="segmented__btn ${activeFilter === 'due' ? 'is-active' : ''}" data-sr-filter="due">Due (${dueItems.length})</button>
            <button type="button" class="segmented__btn ${activeFilter === 'upcoming' ? 'is-active' : ''}" data-sr-filter="upcoming">Next 7d (${upcomingItems.length})</button>
            <button type="button" class="segmented__btn ${activeFilter === 'later' ? 'is-active' : ''}" data-sr-filter="later">Later (${laterItems.length})</button>
          </div>
        </div>
        ${listHtml}
      </section>

      <section class="card">
        <div class="card__header">
          <div>
            <h2 class="card__title">${icon('clipboard')} Review History</h2>
            <p class="card__subtitle">Most recent 15 spaced-repetition ratings saved locally</p>
          </div>
        </div>
        ${historyHtml}
      </section>
    `;

    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });
    container.querySelectorAll('[data-sr-action="add-topic"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openTopicModal());
    });
    container.querySelectorAll('[data-sr-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-sr-filter');
        render(container, ctx);
      });
    });
    container.querySelectorAll('[data-review-topic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ctx.recordTopicReview(btn.getAttribute('data-review-topic'), btn.getAttribute('data-rating'));
      });
    });
    container.querySelectorAll('[data-edit-topic]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openTopicModal(btn.getAttribute('data-edit-topic')));
    });
    container.querySelectorAll('[data-delete-topic]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.deleteTopic(btn.getAttribute('data-delete-topic')));
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.spacedRepetition = { render };
})(window);
