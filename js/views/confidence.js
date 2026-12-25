/**
 * StudySprint — Module 2 Tab: Subject Confidence Tracker & Study Topics
 * Lets students rate their understanding of individual topics (1–5), view
 * per-subject confidence summaries, and explains how low-confidence ratings
 * automatically boost revision planner priorities.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml, hexToRgba, formatShortDate } = global.StudySprint.utils;
  const { CONFIDENCE_LEVELS, getConfidenceMeta, getSubjectConfidenceSummary, getDueStatus } = global.StudySprint.sr;

  let filterSubject = 'all';
  let filterLevel = 'all'; // all | low | moderate | strong

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const topics = state.topics || [];

    const filteredTopics = topics
      .filter((t) => {
        if (filterSubject !== 'all' && t.subjectId !== filterSubject) return false;
        const c = Number(t.confidence) || 3;
        if (filterLevel === 'low' && c > 2) return false;
        if (filterLevel === 'moderate' && c !== 3) return false;
        if (filterLevel === 'strong' && c < 4) return false;
        return true;
      })
      .sort((a, b) => (Number(a.confidence) || 3) - (Number(b.confidence) || 3));

    const lowTotal = topics.filter((t) => (Number(t.confidence) || 3) <= 2).length;

    const subjectCardsHtml = state.subjects.length
      ? `<div class="grid-subjects">
          ${state.subjects
            .map((subj) => {
              const summary = getSubjectConfidenceSummary(state, subj.id);
              const pct = summary.avg ? Math.round((summary.avg / 5) * 100) : 0;
              return `
                <article class="subject-card" style="border-top: 3px solid ${escapeHtml(subj.color)};">
                  <div class="subject-card__top">
                    <div class="subject-card__name-wrap">
                      <span class="subject-card__swatch" style="background:${escapeHtml(subj.color)};"></span>
                      <div style="min-width:0;">
                        <div class="subject-card__name">${escapeHtml(subj.name)}</div>
                        <div class="subject-card__code">${summary.count} topic${summary.count === 1 ? '' : 's'} tracked</div>
                      </div>
                    </div>
                    ${
                      summary.meta
                        ? `<span class="badge" style="background:${summary.meta.bg};color:${summary.meta.color};">${summary.avg.toFixed(1)}/5</span>`
                        : `<span class="badge badge--priority-low">No topics</span>`
                    }
                  </div>
                  <div class="progress-track progress-track--sm" aria-label="${escapeHtml(subj.name)} confidence ${pct}%">
                    <div class="progress-fill" style="width:${pct}%; background:${summary.meta ? summary.meta.color : escapeHtml(subj.color)};"></div>
                  </div>
                  <div class="subject-card__stats">
                    <span>${summary.meta ? summary.meta.label : 'Add a topic to rate'}</span>
                    ${
                      summary.lowCount > 0
                        ? `<span class="text-warn font-semibold">${summary.lowCount} priority</span>`
                        : `<span>${summary.count ? 'Steady' : ''}</span>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('book')}</div>
          <div class="empty-state__title">No subjects yet</div>
          <div class="empty-state__text">Create a subject first so you can add study topics and rate your confidence.</div>
          <button type="button" class="btn btn--primary btn--sm" data-conf-action="add-subject">${icon('plus')} Add Subject</button>
        </div>`;

    const topicsHtml =
      topics.length === 0
        ? `<div class="empty-state">
            <div class="empty-state__icon">${icon('brain')}</div>
            <div class="empty-state__title">No study topics recorded yet</div>
            <div class="empty-state__text">Add individual topics (e.g., "AVL Tree Rotations" or "Eigenvalues") and rate how comfortable you feel with each one.</div>
            <button type="button" class="btn btn--primary btn--sm" data-conf-action="add-topic">${icon('plus')} Add First Topic</button>
          </div>`
        : filteredTopics.length === 0
        ? `<div class="empty-state">
            <div class="empty-state__icon">${icon('search')}</div>
            <div class="empty-state__title">No topics match these filters</div>
            <div class="empty-state__text">Clear your filter selections to view all recorded topics.</div>
            <button type="button" class="btn btn--secondary btn--sm" data-conf-action="clear-filters">Clear Filters</button>
          </div>`
        : `<div class="item-list">
            ${filteredTopics
              .map((topic) => {
                const subj = helpers.getSubject(topic.subjectId);
                const color = subj ? subj.color : '#1b5e43';
                const confVal = Number(topic.confidence) || 3;
                const meta = getConfidenceMeta(confVal);
                const due = getDueStatus(topic);
                const priorityReason =
                  confVal <= 2
                    ? 'Boosted in Revision Planner because confidence is low'
                    : confVal === 3
                    ? 'Moderate priority in Revision Planner'
                    : 'Maintenance spacing — reviewed less often';

                return `
                  <article class="topic-card ${confVal <= 2 ? 'is-low-confidence' : ''}">
                    <div class="topic-card__main">
                      <div class="topic-card__header">
                        <div class="topic-card__title">${escapeHtml(topic.title)}</div>
                        <span class="badge" style="background:${meta.bg}; color:${meta.color}; border:1px solid ${hexToRgba(meta.color, 0.25)};">${escapeHtml(meta.label)} (${confVal}/5)</span>
                      </div>
                      ${topic.notes ? `<p class="task-row__notes">${escapeHtml(topic.notes)}</p>` : ''}
                      <div class="task-row__meta">
                        <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">
                          <span class="badge--dot"></span>${escapeHtml(subj ? subj.name : 'Unassigned')}
                        </span>
                        <span class="meta-inline">${icon('calendar')} Next review: ${escapeHtml(due.label)}${topic.nextReviewDate ? ` (${escapeHtml(formatShortDate(topic.nextReviewDate))})` : ''}</span>
                        <span class="meta-inline">${icon('info')} ${escapeHtml(priorityReason)}</span>
                      </div>
                    </div>

                    <div class="topic-card__controls">
                      <div class="conf-rating" role="group" aria-label="Rate confidence for ${escapeHtml(topic.title)}">
                        ${CONFIDENCE_LEVELS.map(
                          (lvl) => `
                          <button
                            type="button"
                            class="conf-btn ${confVal === lvl.value ? 'is-active' : ''}"
                            style="${confVal === lvl.value ? `background:${lvl.color};border-color:${lvl.color};color:#fff;` : ''}"
                            data-rate-topic="${escapeHtml(topic.id)}"
                            data-rate-value="${lvl.value}"
                            title="${escapeHtml(lvl.label)} (${lvl.value}/5)"
                            aria-pressed="${confVal === lvl.value}"
                          >${lvl.value}</button>
                        `
                        ).join('')}
                      </div>
                      <div class="flex items-center gap-2">
                        <button type="button" class="btn btn--soft btn--sm" data-go-sr="spaced-repetition">${icon('brain')} Review</button>
                        <button type="button" class="icon-btn" data-edit-topic="${escapeHtml(topic.id)}" aria-label="Edit topic">${icon('edit')}</button>
                        <button type="button" class="icon-btn icon-btn--danger" data-delete-topic="${escapeHtml(topic.id)}" aria-label="Delete topic">${icon('trash')}</button>
                      </div>
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>`;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 2 · Subjects &amp; Tasks</span>
        <div class="module-tabs" role="tablist" aria-label="Subjects and Tasks views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="subjects-tasks">${icon('checkSquare')} Subjects &amp; Tasks</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="confidence">${icon('gauge')} Confidence Tracker</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Subject Confidence Tracker</h1>
          <p class="page-header__subtitle">Rate how well you understand each topic from 1 (Needs work) to 5 (Solid grasp). Low ratings automatically lift revision priority.</p>
        </div>
        <div class="page-header__actions">
          <button type="button" class="btn btn--secondary" data-go-sr="spaced-repetition">${icon('brain')} Open Spaced Repetition</button>
          <button type="button" class="btn btn--primary" data-conf-action="add-topic">${icon('plus')} Add Study Topic</button>
        </div>
      </header>

      <div class="notice-banner notice-banner--mint" role="note">
        <span class="notice-banner__icon">${icon('info')}</span>
        <div class="notice-banner__body">
          <strong>How confidence shapes your plan:</strong> Topics rated <strong>1–2 (Needs work / Still shaky)</strong> receive a priority boost inside the Adaptive Revision Planner and appear earlier in your weekly schedule.
          ${lowTotal > 0 ? `Currently <strong>${lowTotal} topic${lowTotal === 1 ? '' : 's'}</strong> are flagged for extra attention.` : ''}
        </div>
      </div>

      <section class="card" aria-labelledby="conf-subj-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="conf-subj-heading">${icon('book')} Confidence by Subject</h2>
            <p class="card__subtitle">Average understanding across recorded topics per subject</p>
          </div>
        </div>
        ${subjectCardsHtml}
      </section>

      <section class="card" aria-labelledby="conf-topics-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="conf-topics-heading">${icon('gauge')} Topic Understanding Ratings</h2>
            <p class="card__subtitle">Click 1–5 to update your confidence immediately</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <select id="conf-filter-subject" class="select" style="width:auto;min-width:150px;" aria-label="Filter by subject">
              <option value="all">All subjects</option>
              ${state.subjects
                .map((s) => `<option value="${escapeHtml(s.id)}" ${filterSubject === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`)
                .join('')}
            </select>
            <select id="conf-filter-level" class="select" style="width:auto;min-width:150px;" aria-label="Filter by confidence level">
              <option value="all" ${filterLevel === 'all' ? 'selected' : ''}>All levels</option>
              <option value="low" ${filterLevel === 'low' ? 'selected' : ''}>Needs attention (1–2)</option>
              <option value="moderate" ${filterLevel === 'moderate' ? 'selected' : ''}>Getting there (3)</option>
              <option value="strong" ${filterLevel === 'strong' ? 'selected' : ''}>Confident (4–5)</option>
            </select>
          </div>
        </div>
        ${topicsHtml}
      </section>
    `;

    container.querySelectorAll('[data-go-tab], [data-go-sr]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab') || btn.getAttribute('data-go-sr')));
    });
    container.querySelectorAll('[data-conf-action="add-topic"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openTopicModal());
    });
    container.querySelectorAll('[data-conf-action="add-subject"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openSubjectModal());
    });
    container.querySelectorAll('[data-conf-action="clear-filters"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterSubject = 'all';
        filterLevel = 'all';
        render(container, ctx);
      });
    });
    container.querySelectorAll('[data-rate-topic]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-rate-topic');
        const val = Number(btn.getAttribute('data-rate-value'));
        ctx.updateTopicConfidence(id, val);
      });
    });
    container.querySelectorAll('[data-edit-topic]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openTopicModal(btn.getAttribute('data-edit-topic')));
    });
    container.querySelectorAll('[data-delete-topic]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.deleteTopic(btn.getAttribute('data-delete-topic')));
    });

    const fSubj = container.querySelector('#conf-filter-subject');
    if (fSubj) fSubj.addEventListener('change', (e) => { filterSubject = e.target.value; render(container, ctx); });
    const fLvl = container.querySelector('#conf-filter-level');
    if (fLvl) fLvl.addEventListener('change', (e) => { filterLevel = e.target.value; render(container, ctx); });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.confidence = { render };
})(window);
