/**
 * StudySprint — Module 2: Subjects & Tasks View
 * Full CRUD for subjects and tasks, live search, filters (subject, status, due date),
 * sorting, gentle overdue indicators, and accessible empty states.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const {
    escapeHtml,
    todayISO,
    diffDays,
    formatShortDate,
    formatDuration,
    isTaskOverdue,
    relativeDueLabel,
    hexToRgba,
    priorityRank,
  } = global.StudySprint.utils;

  // Keep filter state across rerenders during the session
  const filters = {
    search: '',
    subjectId: 'all',
    status: 'all', // all | pending | completed | overdue
    dueDate: 'all', // all | overdue | today | week | later
    sortBy: 'dueDate', // dueDate | priority | subject
  };

  function filterTasks(tasks, subjectsById) {
    const today = todayISO();
    const q = filters.search.trim().toLowerCase();

    return tasks
      .filter((t) => {
        if (filters.subjectId !== 'all' && t.subjectId !== filters.subjectId) return false;

        const overdue = isTaskOverdue(t);
        if (filters.status === 'pending' && t.completed) return false;
        if (filters.status === 'completed' && !t.completed) return false;
        if (filters.status === 'overdue' && !overdue) return false;

        if (filters.dueDate !== 'all') {
          if (!t.dueDate) return false;
          const d = diffDays(today, t.dueDate);
          if (filters.dueDate === 'overdue' && !(d < 0 && !t.completed)) return false;
          if (filters.dueDate === 'today' && d !== 0) return false;
          if (filters.dueDate === 'week' && !(d >= 0 && d <= 7)) return false;
          if (filters.dueDate === 'later' && !(d > 7)) return false;
        }

        if (q) {
          const subj = subjectsById[t.subjectId];
          const haystack = `${t.title} ${t.notes || ''} ${subj ? subj.name + ' ' + (subj.code || '') : ''}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        // Always group completed tasks below incomplete tasks when sorting by due date
        if (filters.sortBy === 'dueDate' && a.completed !== b.completed) {
          return Number(a.completed) - Number(b.completed);
        }
        if (filters.sortBy === 'priority') {
          const p = priorityRank(b.priority) - priorityRank(a.priority);
          if (p !== 0) return p;
        }
        if (filters.sortBy === 'subject') {
          const na = subjectsById[a.subjectId]?.name || '';
          const nb = subjectsById[b.subjectId]?.name || '';
          const cmp = na.localeCompare(nb);
          if (cmp !== 0) return cmp;
        }
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
  }

  function renderTaskListHtml(filteredTasks, state, helpers, hasActiveFilters) {
    if (state.tasks.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-state__icon">${icon('checkSquare')}</div>
          <div class="empty-state__title">No study tasks yet</div>
          <div class="empty-state__text">Add your first task with a subject, due date, priority, and estimated study time to start tracking progress.</div>
          <button type="button" class="btn btn--primary btn--sm" data-st-action="add-task">${icon('plus')} Add Your First Task</button>
        </div>
      `;
    }

    if (filteredTasks.length === 0 && hasActiveFilters) {
      return `
        <div class="empty-state">
          <div class="empty-state__icon">${icon('search')}</div>
          <div class="empty-state__title">No tasks match your filters</div>
          <div class="empty-state__text">Try clearing your search term or switching one of the filter dropdowns.</div>
          <button type="button" class="btn btn--secondary btn--sm" data-st-action="clear-filters">Clear Filters</button>
        </div>
      `;
    }

    return `<div class="item-list">
      ${filteredTasks
        .map((t) => {
          const subj = helpers.getSubject(t.subjectId);
          const color = subj ? subj.color : '#1b5e43';
          const overdue = isTaskOverdue(t);
          const dueLabel = relativeDueLabel(t.dueDate, t.completed);
          const pClass =
            t.priority === 'high'
              ? 'badge--priority-high'
              : t.priority === 'medium'
              ? 'badge--priority-medium'
              : 'badge--priority-low';
          const pText = t.priority.charAt(0).toUpperCase() + t.priority.slice(1);

          return `
            <article class="task-row ${overdue ? 'is-overdue' : ''} ${t.completed ? 'is-completed' : ''}">
              <button
                type="button"
                class="check-circle ${t.completed ? 'is-checked' : ''}"
                data-toggle-task="${escapeHtml(t.id)}"
                aria-label="${t.completed ? 'Mark task incomplete' : 'Mark task complete'}: ${escapeHtml(t.title)}"
                aria-pressed="${t.completed}"
              >${icon('check')}</button>

              <div class="task-row__body">
                <div class="task-row__title">${escapeHtml(t.title)}</div>
                ${t.notes ? `<div class="task-row__notes">${escapeHtml(t.notes)}</div>` : ''}
                <div class="task-row__meta">
                  <span class="badge badge--subject" style="background:${hexToRgba(color, 0.12)}; color:${color};">
                    <span class="badge--dot"></span>${escapeHtml(subj ? subj.name : 'Unassigned')}
                  </span>
                  <span class="badge ${pClass}">${pText} priority</span>
                  ${
                    overdue
                      ? `<span class="badge badge--overdue" title="Due ${escapeHtml(formatShortDate(t.dueDate))}">${icon('alert')} Catch up: ${escapeHtml(dueLabel)}</span>`
                      : t.completed
                      ? `<span class="badge badge--done">${icon('check')} Completed</span>`
                      : `<span class="meta-inline">${icon('calendar')} ${escapeHtml(formatShortDate(t.dueDate))} (${escapeHtml(dueLabel)})</span>`
                  }
                  <span class="meta-inline">${icon('clock')} ${formatDuration(t.estimatedMinutes)}</span>
                </div>
              </div>

              <div class="task-row__actions">
                <button type="button" class="icon-btn" data-edit-task="${escapeHtml(t.id)}" aria-label="Edit task: ${escapeHtml(t.title)}">${icon('edit')}</button>
                <button type="button" class="icon-btn icon-btn--danger" data-delete-task="${escapeHtml(t.id)}" aria-label="Delete task: ${escapeHtml(t.title)}">${icon('trash')}</button>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>`;
  }

  function bindTaskRowEvents(container, ctx) {
    container.querySelectorAll('[data-toggle-task]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.toggleTaskComplete(btn.getAttribute('data-toggle-task')));
    });
    container.querySelectorAll('[data-edit-task]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openTaskModal(btn.getAttribute('data-edit-task')));
    });
    container.querySelectorAll('[data-delete-task]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.deleteTask(btn.getAttribute('data-delete-task')));
    });
    container.querySelectorAll('[data-st-action="add-task"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openTaskModal());
    });
    container.querySelectorAll('[data-st-action="clear-filters"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filters.search = '';
        filters.subjectId = 'all';
        filters.status = 'all';
        filters.dueDate = 'all';
        filters.sortBy = 'dueDate';
        render(container, ctx);
      });
    });
  }

  function render(container, ctx) {
    const { state, helpers } = ctx;
    const subjectsById = {};
    state.subjects.forEach((s) => (subjectsById[s.id] = s));

    const overdueCount = state.tasks.filter(isTaskOverdue).length;
    const filteredTasks = filterTasks(state.tasks, subjectsById);
    const hasActiveFilters =
      filters.search.trim() !== '' ||
      filters.subjectId !== 'all' ||
      filters.status !== 'all' ||
      filters.dueDate !== 'all';

    const subjectsHtml = state.subjects.length
      ? `<div class="grid-subjects">
          ${state.subjects
            .map((subj) => {
              const sTasks = state.tasks.filter((t) => t.subjectId === subj.id);
              const done = sTasks.filter((t) => t.completed).length;
              const pct = sTasks.length ? Math.round((done / sTasks.length) * 100) : 0;
              const conf = global.StudySprint.sr.getSubjectConfidenceSummary(state, subj.id);
              return `
                <article class="subject-card" style="border-top: 3px solid ${escapeHtml(subj.color)};">
                  <div class="subject-card__top">
                    <div class="subject-card__name-wrap">
                      <span class="subject-card__swatch" style="background:${escapeHtml(subj.color)};"></span>
                      <div style="min-width:0;">
                        <div class="subject-card__name" title="${escapeHtml(subj.name)}">${escapeHtml(subj.name)}</div>
                        <div class="subject-card__code">${escapeHtml(subj.code || 'Subject')}</div>
                      </div>
                    </div>
                    <div class="flex gap-2">
                      <button type="button" class="icon-btn" style="width:30px;height:30px;" data-edit-subject="${escapeHtml(subj.id)}" aria-label="Edit subject: ${escapeHtml(subj.name)}">${icon('edit')}</button>
                      <button type="button" class="icon-btn icon-btn--danger" style="width:30px;height:30px;" data-delete-subject="${escapeHtml(subj.id)}" aria-label="Delete subject: ${escapeHtml(subj.name)}">${icon('trash')}</button>
                    </div>
                  </div>
                  <div class="progress-track progress-track--sm" aria-label="${escapeHtml(subj.name)} completion ${pct}%">
                    <div class="progress-fill" style="width:${pct}%; background:${escapeHtml(subj.color)};"></div>
                  </div>
                  <div class="subject-card__stats">
                    <span>${done} / ${sTasks.length} tasks done</span>
                    ${
                      conf.meta
                        ? `<span class="badge" style="background:${conf.meta.bg};color:${conf.meta.color};padding:2px 7px;font-size:0.72rem;">Conf ${conf.avg.toFixed(1)}/5</span>`
                        : `<span class="font-semibold">${pct}%</span>`
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>`
      : `<div class="empty-state">
          <div class="empty-state__icon">${icon('book')}</div>
          <div class="empty-state__title">No subjects added yet</div>
          <div class="empty-state__text">Create subjects for your courses (for example, Data Structures or Linear Algebra) to group tasks and exams neatly.</div>
          <button type="button" class="btn btn--primary btn--sm" data-st-action="add-subject">${icon('plus')} Add Subject</button>
        </div>`;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 2 · Subjects &amp; Tasks</span>
        <div class="module-tabs" role="tablist" aria-label="Subjects and Tasks views">
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="subjects-tasks">${icon('checkSquare')} Subjects &amp; Tasks</button>
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="confidence">${icon('gauge')} Confidence Tracker</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Subjects &amp; Tasks</h1>
          <p class="page-header__subtitle">Organize your courses, capture study tasks with due dates and priorities, and check items off as you go.</p>
        </div>
        <div class="page-header__actions">
          <button type="button" class="btn btn--secondary" data-st-action="add-subject">${icon('plus')} Add Subject</button>
          <button type="button" class="btn btn--primary" data-st-action="add-task">${icon('plus')} Add Task</button>
        </div>
      </header>

      <section class="card" aria-labelledby="subjects-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="subjects-heading">${icon('book')} Your Subjects</h2>
            <p class="card__subtitle">${state.subjects.length} subject${state.subjects.length === 1 ? '' : 's'} tracked</p>
          </div>
        </div>
        ${subjectsHtml}
      </section>

      ${
        overdueCount > 0
          ? `<div class="notice-banner notice-banner--warn" role="status">
              <span class="notice-banner__icon">${icon('clock')}</span>
              <div class="notice-banner__body">
                You have <strong>${overdueCount} overdue task${overdueCount === 1 ? '' : 's'}</strong> highlighted softly below. Feel free to reschedule them or tackle them in your next study block — no stress.
              </div>
              <button type="button" class="btn btn--secondary btn--sm" data-st-action="show-overdue">View overdue</button>
            </div>`
          : ''
      }

      <section class="card" aria-labelledby="tasks-heading">
        <div class="card__header">
          <div>
            <h2 class="card__title" id="tasks-heading">${icon('checkSquare')} Study Tasks</h2>
            <p class="card__subtitle" id="task-count-label">Showing ${filteredTasks.length} of ${state.tasks.length} task${state.tasks.length === 1 ? '' : 's'}</p>
          </div>
          ${
            hasActiveFilters
              ? `<button type="button" class="btn btn--ghost btn--sm" data-st-action="clear-filters">Reset filters</button>`
              : ''
          }
        </div>

        <div class="filter-bar mb-3" role="search" aria-label="Filter study tasks">
          <div class="form-group search-field">
            <label class="form-label" for="task-search-input">Search</label>
            <div class="search-input-wrap">
              ${icon('search')}
              <input
                type="search"
                id="task-search-input"
                class="input"
                placeholder="Search title, notes, or subject..."
                value="${escapeHtml(filters.search)}"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="filter-subject">Subject</label>
            <select id="filter-subject" class="select">
              <option value="all">All subjects</option>
              ${state.subjects
                .map(
                  (s) =>
                    `<option value="${escapeHtml(s.id)}" ${filters.subjectId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                )
                .join('')}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="filter-status">Status</label>
            <select id="filter-status" class="select">
              <option value="all" ${filters.status === 'all' ? 'selected' : ''}>All statuses</option>
              <option value="pending" ${filters.status === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="overdue" ${filters.status === 'overdue' ? 'selected' : ''}>Overdue</option>
              <option value="completed" ${filters.status === 'completed' ? 'selected' : ''}>Completed</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="filter-due">Due date</label>
            <select id="filter-due" class="select">
              <option value="all" ${filters.dueDate === 'all' ? 'selected' : ''}>All dates</option>
              <option value="overdue" ${filters.dueDate === 'overdue' ? 'selected' : ''}>Overdue</option>
              <option value="today" ${filters.dueDate === 'today' ? 'selected' : ''}>Due today</option>
              <option value="week" ${filters.dueDate === 'week' ? 'selected' : ''}>Next 7 days</option>
              <option value="later" ${filters.dueDate === 'later' ? 'selected' : ''}>Later</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="filter-sort">Sort by</label>
            <select id="filter-sort" class="select">
              <option value="dueDate" ${filters.sortBy === 'dueDate' ? 'selected' : ''}>Due date</option>
              <option value="priority" ${filters.sortBy === 'priority' ? 'selected' : ''}>Priority</option>
              <option value="subject" ${filters.sortBy === 'subject' ? 'selected' : ''}>Subject</option>
            </select>
          </div>
        </div>

        <div id="tasks-list-mount">
          ${renderTaskListHtml(filteredTasks, state, helpers, hasActiveFilters)}
        </div>
      </section>
    `;

    // Wire sub-tab navigation
    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });

    // Wire subject actions
    container.querySelectorAll('[data-st-action="add-subject"]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openSubjectModal());
    });
    container.querySelectorAll('[data-edit-subject]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.openSubjectModal(btn.getAttribute('data-edit-subject')));
    });
    container.querySelectorAll('[data-delete-subject]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.deleteSubject(btn.getAttribute('data-delete-subject')));
    });
    container.querySelectorAll('[data-st-action="show-overdue"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filters.status = 'overdue';
        filters.dueDate = 'all';
        render(container, ctx);
      });
    });

    // Live search updates ONLY the task list mount so input focus is never lost
    const updateListOnly = () => {
      const mount = container.querySelector('#tasks-list-mount');
      const label = container.querySelector('#task-count-label');
      const list = filterTasks(state.tasks, subjectsById);
      const active =
        filters.search.trim() !== '' ||
        filters.subjectId !== 'all' ||
        filters.status !== 'all' ||
        filters.dueDate !== 'all';
      if (mount) {
        mount.innerHTML = renderTaskListHtml(list, state, helpers, active);
        bindTaskRowEvents(mount, ctx);
      }
      if (label) {
        label.textContent = `Showing ${list.length} of ${state.tasks.length} task${state.tasks.length === 1 ? '' : 's'}`;
      }
    };

    const searchInput = container.querySelector('#task-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        filters.search = e.target.value;
        updateListOnly();
      });
    }

    const subjSel = container.querySelector('#filter-subject');
    if (subjSel) subjSel.addEventListener('change', (e) => { filters.subjectId = e.target.value; render(container, ctx); });

    const statusSel = container.querySelector('#filter-status');
    if (statusSel) statusSel.addEventListener('change', (e) => { filters.status = e.target.value; render(container, ctx); });

    const dueSel = container.querySelector('#filter-due');
    if (dueSel) dueSel.addEventListener('change', (e) => { filters.dueDate = e.target.value; render(container, ctx); });

    const sortSel = container.querySelector('#filter-sort');
    if (sortSel) sortSel.addEventListener('change', (e) => { filters.sortBy = e.target.value; updateListOnly(); });

    bindTaskRowEvents(container, ctx);
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.subjectsTasks = { render };
})(window);
