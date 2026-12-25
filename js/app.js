/**
 * StudySprint — Application Controller, Hash Router & CRUD Modals
 */
(function (global) {
  'use strict';

  const { hydrateIcons, icon } = global.StudySprint.icons;
  const { escapeHtml, todayISO, uid } = global.StudySprint.utils;
  const { SUBJECT_COLORS, createEmptyState, createSampleState } = global.StudySprint.data;
  const storage = global.StudySprint.storage;
  const ui = global.StudySprint.ui;
  const views = global.StudySprint.views;

  const ROUTES = {
    dashboard: { title: 'Dashboard & Settings — StudySprint', navGroup: 'dashboard', view: () => views.dashboard },
    settings: { title: 'Settings — Dashboard & Settings — StudySprint', navGroup: 'dashboard', view: () => views.settings },
    'subjects-tasks': { title: 'Subjects & Tasks — StudySprint', navGroup: 'subjects-tasks', view: () => views.subjectsTasks },
    confidence: { title: 'Confidence Tracker — Subjects & Tasks — StudySprint', navGroup: 'subjects-tasks', view: () => views.confidence },
    'revision-plan': { title: 'Revision Planner — StudySprint', navGroup: 'revision-plan', view: () => views.revisionPlanner },
    'spaced-repetition': { title: 'Spaced Repetition — Revision Planner — StudySprint', navGroup: 'revision-plan', view: () => views.spacedRepetition },
    'focus-mode': { title: 'Focus Mode — Revision Planner — StudySprint', navGroup: 'revision-plan', view: () => views.focusMode },
    progress: { title: 'Progress Tracking — StudySprint', navGroup: 'progress', view: () => views.progress },
    'exam-readiness': { title: 'Exam Readiness — Progress Tracking — StudySprint', navGroup: 'progress', view: () => views.examReadiness },
    'weekly-report': { title: 'Weekly Study Report — Progress Tracking — StudySprint', navGroup: 'progress', view: () => views.weeklyReport },
    milestones: { title: 'Study Milestones — Progress Tracking — StudySprint', navGroup: 'progress', view: () => views.milestones },
  };

  let state = storage.load();
  let currentRoute = 'dashboard';

  function getSubject(id) {
    return state.subjects.find((s) => s.id === id) || null;
  }

  function getSubjectName(id) {
    const s = getSubject(id);
    return s ? s.name : 'Unassigned';
  }

  function updateChrome() {
    const pendingCount = state.tasks.filter((t) => !t.completed).length;
    const badge = document.getElementById('nav-pending-badge');
    if (badge) {
      badge.textContent = String(pendingCount);
      badge.hidden = pendingCount === 0;
    }

    const nameEl = document.getElementById('sidebar-name');
    const courseEl = document.getElementById('sidebar-course');
    const avatarEl = document.getElementById('sidebar-avatar');
    if (nameEl) nameEl.textContent = state.profile.name || 'Student';
    if (courseEl) courseEl.textContent = state.profile.course || state.profile.term || 'Local Study Planner';
    if (avatarEl) avatarEl.textContent = (state.profile.name || 'S').charAt(0).toUpperCase();

    const activeNavGroup = (ROUTES[currentRoute] && ROUTES[currentRoute].navGroup) || 'dashboard';
    document.querySelectorAll('[data-nav]').forEach((el) => {
      const target = el.getAttribute('data-nav');
      const isActive = target === activeNavGroup;
      el.classList.toggle('is-active', isActive);
      if (isActive) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  function closeMobileDrawer() {
    const sidebar = document.getElementById('sidebar-nav');
    const backdrop = document.getElementById('sidebar-backdrop');
    const btn = document.getElementById('mobile-menu-btn');
    if (sidebar) sidebar.classList.remove('is-open');
    if (backdrop) backdrop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function openMobileDrawer() {
    const sidebar = document.getElementById('sidebar-nav');
    const backdrop = document.getElementById('sidebar-backdrop');
    const btn = document.getElementById('mobile-menu-btn');
    if (sidebar) sidebar.classList.add('is-open');
    if (backdrop) backdrop.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function renderCurrentView() {
    const main = document.getElementById('main-content');
    if (!main) return;
    const route = ROUTES[currentRoute] || ROUTES.dashboard;
    document.title = route.title;
    updateChrome();
    route.view().render(main, ctx);
    const activeTab = main.querySelector('.module-tab.is-active');
    const tabsWrap = activeTab ? activeTab.closest('.module-tabs') : null;
    if (activeTab && tabsWrap && tabsWrap.scrollWidth > tabsWrap.clientWidth) {
      const targetLeft =
        activeTab.offsetLeft - tabsWrap.offsetLeft - (tabsWrap.clientWidth - activeTab.offsetWidth) / 2;
      tabsWrap.scrollLeft = Math.max(0, Math.min(tabsWrap.scrollWidth - tabsWrap.clientWidth, targetLeft));
    }
  }

  function navigate(routeKey) {
    const clean = ROUTES[routeKey] ? routeKey : 'dashboard';
    currentRoute = clean;
    if (global.location.hash !== `#${clean}`) {
      global.location.hash = `#${clean}`;
    }
    closeMobileDrawer();
    renderCurrentView();
    global.scrollTo({ top: 0, behavior: 'auto' });
  }

  function commit(opts) {
    const saved = storage.save(state);
    if (!saved && storage.isAvailable()) {
      ui.toast('Could not save changes to browser storage.', 'error');
    }
    updateChrome();
    if (!opts || opts.rerender !== false) {
      renderCurrentView();
    }
  }

  function replaceState(newState) {
    state = newState;
    ctx.state = state;
    commit({ rerender: true });
  }

  /* ================= Subject Modal & CRUD ================= */
  function openSubjectModal(subjectId) {
    const existing = subjectId ? getSubject(subjectId) : null;
    const chosenColor = existing ? existing.color : SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length].hex;

    ui.open(
      existing ? 'Edit Subject' : 'Add Subject',
      `
      <form id="subject-form" novalidate>
        <div class="form-group mb-3">
          <label class="form-label" for="subj-name">Subject name *</label>
          <input type="text" id="subj-name" name="name" class="input" maxlength="60" placeholder="e.g., Data Structures" value="${escapeHtml(existing?.name || '')}" required />
          <span class="form-error" data-error-for="name" hidden></span>
        </div>
        <div class="form-group mb-3">
          <label class="form-label" for="subj-code">Course code (optional)</label>
          <input type="text" id="subj-code" name="code" class="input" maxlength="20" placeholder="e.g., CS 201" value="${escapeHtml(existing?.code || '')}" />
        </div>
        <div class="form-group mb-3">
          <span class="form-label">Accent color</span>
          <div class="color-swatches">
            ${SUBJECT_COLORS.map(
              (c) => `
              <label class="color-swatch-opt" title="${escapeHtml(c.name)}">
                <input type="radio" name="color" value="${c.hex}" ${chosenColor.toLowerCase() === c.hex.toLowerCase() ? 'checked' : ''} />
                <span style="background:${c.hex};"></span>
              </label>
            `
            ).join('')}
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn--primary">${existing ? 'Save Changes' : 'Add Subject'}</button>
        </div>
      </form>
      `
    );

    const form = document.getElementById('subject-form');
    form.querySelector('[data-modal-cancel]').addEventListener('click', ui.close);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ui.clearErrors(form);
      const name = form.name.value.trim();
      const code = form.code.value.trim();
      const color = form.color.value || SUBJECT_COLORS[0].hex;

      if (!name) {
        ui.setFieldError(form, 'name', 'Please enter a subject name.');
        return;
      }
      const duplicate = state.subjects.some(
        (s) => s.name.toLowerCase() === name.toLowerCase() && (!existing || s.id !== existing.id)
      );
      if (duplicate) {
        ui.setFieldError(form, 'name', 'You already have a subject with this name.');
        return;
      }

      if (existing) {
        existing.name = name;
        existing.code = code;
        existing.color = color;
        existing.isSample = false;
        ui.toast(`Updated "${name}".`, 'success');
      } else {
        state.subjects.push({
          id: uid('subj'),
          name,
          code,
          color,
          isSample: false,
        });
        ui.toast(`Added subject "${name}".`, 'success');
      }
      ui.close();
      commit({ rerender: true });
    });
  }

  function deleteSubject(subjectId) {
    const subj = getSubject(subjectId);
    if (!subj) return;
    const taskCount = state.tasks.filter((t) => t.subjectId === subjectId).length;
    const examCount = state.exams.filter((e) => e.subjectId === subjectId).length;
    const sessCount = state.sessions.filter((s) => s.subjectId === subjectId).length;
    const extra =
      taskCount + examCount + sessCount > 0
        ? ` This will also remove ${taskCount} linked task(s), ${examCount} exam(s), and ${sessCount} study session(s).`
        : '';

    ui.confirm({
      title: `Delete "${subj.name}"?`,
      message: `Are you sure you want to delete this subject?${extra}`,
      confirmLabel: 'Delete Subject',
      destructive: true,
      onConfirm: () => {
        state.subjects = state.subjects.filter((s) => s.id !== subjectId);
        state.tasks = state.tasks.filter((t) => t.subjectId !== subjectId);
        state.exams = state.exams.filter((e) => e.subjectId !== subjectId);
        state.sessions = state.sessions.filter((s) => s.subjectId !== subjectId);
        state.topics = (state.topics || []).filter((t) => t.subjectId !== subjectId);
        state.reviewHistory = (state.reviewHistory || []).filter((r) => r.subjectId !== subjectId);
        commit({ rerender: true });
        ui.toast(`Deleted "${subj.name}".`, 'success');
      },
    });
  }

  /* ================= Task Modal & CRUD ================= */
  function openTaskModal(taskId) {
    if (state.subjects.length === 0) {
      ui.confirm({
        title: 'Add a subject first',
        message: 'Tasks belong to a subject. Would you like to create your first subject right now?',
        confirmLabel: 'Add Subject',
        onConfirm: () => openSubjectModal(),
      });
      return;
    }

    const existing = taskId ? state.tasks.find((t) => t.id === taskId) : null;
    ui.open(
      existing ? 'Edit Study Task' : 'Add Study Task',
      `
      <form id="task-form" novalidate>
        <div class="form-grid">
          <div class="form-group form-group--full">
            <label class="form-label" for="task-title">Task title *</label>
            <input type="text" id="task-title" name="title" class="input" maxlength="100" placeholder="e.g., Revise binary search trees" value="${escapeHtml(existing?.title || '')}" required />
            <span class="form-error" data-error-for="title" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="task-subject">Subject *</label>
            <select id="task-subject" name="subjectId" class="select" required>
              ${state.subjects
                .map(
                  (s) =>
                    `<option value="${escapeHtml(s.id)}" ${(existing?.subjectId || state.subjects[0].id) === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                )
                .join('')}
            </select>
            <span class="form-error" data-error-for="subjectId" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="task-due">Due date *</label>
            <input type="date" id="task-due" name="dueDate" class="input" value="${escapeHtml(existing?.dueDate || todayISO())}" required />
            <span class="form-error" data-error-for="dueDate" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="task-est">Estimated duration (minutes) *</label>
            <input type="number" id="task-est" name="estimatedMinutes" class="input" min="10" max="600" step="5" value="${escapeHtml(existing?.estimatedMinutes || 45)}" required />
            <span class="form-error" data-error-for="estimatedMinutes" hidden></span>
          </div>

          <div class="form-group">
            <label class="form-label" for="task-priority">Priority</label>
            <select id="task-priority" name="priority" class="select">
              <option value="high" ${existing?.priority === 'high' ? 'selected' : ''}>High</option>
              <option value="medium" ${!existing || existing.priority === 'medium' ? 'selected' : ''}>Medium</option>
              <option value="low" ${existing?.priority === 'low' ? 'selected' : ''}>Low</option>
            </select>
          </div>

          <div class="form-group form-group--full">
            <label class="form-label" for="task-notes">Notes (optional)</label>
            <textarea id="task-notes" name="notes" class="textarea" maxlength="300" placeholder="Chapters, page numbers, or quick reminders...">${escapeHtml(existing?.notes || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn--primary">${existing ? 'Save Changes' : 'Add Task'}</button>
        </div>
      </form>
      `
    );

    const form = document.getElementById('task-form');
    form.querySelector('[data-modal-cancel]').addEventListener('click', ui.close);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ui.clearErrors(form);

      const title = form.title.value.trim();
      const subjectId = form.subjectId.value;
      const dueDate = form.dueDate.value;
      const est = Number(form.estimatedMinutes.value);
      const priority = form.priority.value;
      const notes = form.notes.value.trim();

      let valid = true;
      if (!title) {
        ui.setFieldError(form, 'title', 'Please enter a task title.');
        valid = false;
      }
      if (!subjectId) {
        ui.setFieldError(form, 'subjectId', 'Please pick a subject.');
        valid = false;
      }
      if (!dueDate) {
        ui.setFieldError(form, 'dueDate', 'Please select a due date.');
        valid = false;
      }
      if (!Number.isFinite(est) || est < 10 || est > 600) {
        ui.setFieldError(form, 'estimatedMinutes', 'Enter between 10 and 600 minutes.');
        valid = false;
      }
      if (!valid) return;

      if (existing) {
        existing.title = title;
        existing.subjectId = subjectId;
        existing.dueDate = dueDate;
        existing.estimatedMinutes = Math.round(est);
        existing.priority = priority;
        existing.notes = notes;
        existing.isSample = false;
        ui.toast(`Updated "${title}".`, 'success');
      } else {
        state.tasks.push({
          id: uid('task'),
          title,
          subjectId,
          dueDate,
          estimatedMinutes: Math.round(est),
          priority,
          completed: false,
          notes,
          createdAt: todayISO(),
          isSample: false,
        });
        ui.toast(`Added task "${title}".`, 'success');
      }
      ui.close();
      commit({ rerender: true });
    });
  }

  function toggleTaskComplete(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    task.completed = !task.completed;
    task.completedAt = task.completed ? todayISO() : null;
    commit({ rerender: true });
    ui.toast(task.completed ? `Marked "${task.title}" complete!` : `Marked "${task.title}" pending.`, 'success');
  }

  function deleteTask(taskId) {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task) return;
    ui.confirm({
      title: 'Delete task?',
      message: `Remove "${task.title}" from your task list?`,
      confirmLabel: 'Delete Task',
      destructive: true,
      onConfirm: () => {
        state.tasks = state.tasks.filter((t) => t.id !== taskId);
        state.sessions = state.sessions.map((s) => (s.taskId === taskId ? { ...s, taskId: null } : s));
        commit({ rerender: true });
        ui.toast('Task deleted.', 'success');
      },
    });
  }

  /* ================= Exam Modal & CRUD ================= */
  function openExamModal(examId) {
    if (state.subjects.length === 0) {
      ui.confirm({
        title: 'Add a subject first',
        message: 'Exams need to be linked to a subject. Would you like to create a subject first?',
        confirmLabel: 'Add Subject',
        onConfirm: () => openSubjectModal(),
      });
      return;
    }

    const existing = examId ? state.exams.find((e) => e.id === examId) : null;
    ui.open(
      existing ? 'Edit Exam' : 'Add Exam',
      `
      <form id="exam-form" novalidate>
        <div class="form-grid">
          <div class="form-group form-group--full">
            <label class="form-label" for="exam-title">Exam title *</label>
            <input type="text" id="exam-title" name="title" class="input" maxlength="80" placeholder="e.g., Midterm Exam" value="${escapeHtml(existing?.title || '')}" required />
            <span class="form-error" data-error-for="title" hidden></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="exam-subject">Subject *</label>
            <select id="exam-subject" name="subjectId" class="select" required>
              ${state.subjects
                .map(
                  (s) =>
                    `<option value="${escapeHtml(s.id)}" ${(existing?.subjectId || state.subjects[0].id) === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="exam-date">Exam date *</label>
            <input type="date" id="exam-date" name="date" class="input" value="${escapeHtml(existing?.date || todayISO())}" required />
            <span class="form-error" data-error-for="date" hidden></span>
          </div>
          <div class="form-group form-group--full">
            <label class="form-label" for="exam-notes">Topics / notes (optional)</label>
            <textarea id="exam-notes" name="notes" class="textarea" maxlength="300" placeholder="Key chapters, syllabus units, or exam format...">${escapeHtml(existing?.notes || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn--primary">${existing ? 'Save Changes' : 'Add Exam'}</button>
        </div>
      </form>
      `
    );

    const form = document.getElementById('exam-form');
    form.querySelector('[data-modal-cancel]').addEventListener('click', ui.close);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ui.clearErrors(form);
      const title = form.title.value.trim();
      const subjectId = form.subjectId.value;
      const date = form.date.value;
      const notes = form.notes.value.trim();
      let valid = true;

      if (!title) {
        ui.setFieldError(form, 'title', 'Please enter an exam title.');
        valid = false;
      }
      if (!date) {
        ui.setFieldError(form, 'date', 'Please choose the exam date.');
        valid = false;
      }
      if (!valid) return;

      if (existing) {
        existing.title = title;
        existing.subjectId = subjectId;
        existing.date = date;
        existing.notes = notes;
        existing.isSample = false;
        ui.toast(`Updated exam "${title}".`, 'success');
      } else {
        state.exams.push({
          id: uid('exam'),
          title,
          subjectId,
          date,
          notes,
          isSample: false,
        });
        ui.toast(`Added exam "${title}".`, 'success');
      }
      ui.close();
      commit({ rerender: true });
    });
  }

  function deleteExam(examId) {
    const exam = state.exams.find((e) => e.id === examId);
    if (!exam) return;
    ui.confirm({
      title: 'Delete exam?',
      message: `Remove "${exam.title}" from your upcoming exams?`,
      confirmLabel: 'Delete Exam',
      destructive: true,
      onConfirm: () => {
        state.exams = state.exams.filter((e) => e.id !== examId);
        commit({ rerender: true });
        ui.toast('Exam removed.', 'success');
      },
    });
  }

  /* ================= Study Session Modal & CRUD ================= */
  function openSessionModal(sessionId, opts) {
    if (state.subjects.length === 0) {
      ui.confirm({
        title: 'Add a subject first',
        message: 'Study sessions are linked to a subject. Would you like to create a subject now?',
        confirmLabel: 'Add Subject',
        onConfirm: () => openSubjectModal(),
      });
      return;
    }

    const existing = sessionId ? state.sessions.find((s) => s.id === sessionId) : null;
    const defaultDate = (opts && opts.defaultDate) || todayISO();

    ui.open(
      existing ? 'Edit / Reschedule Session' : 'Add Study Session',
      `
      <form id="session-form" novalidate>
        <div class="form-grid">
          <div class="form-group form-group--full">
            <label class="form-label" for="sess-topic">Topic or task *</label>
            <input type="text" id="sess-topic" name="topic" class="input" maxlength="110" placeholder="e.g., Practice past paper questions" value="${escapeHtml(existing?.topic || '')}" required />
            <span class="form-error" data-error-for="topic" hidden></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="sess-subject">Subject *</label>
            <select id="sess-subject" name="subjectId" class="select" required>
              ${state.subjects
                .map(
                  (s) =>
                    `<option value="${escapeHtml(s.id)}" ${(existing?.subjectId || state.subjects[0].id) === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="sess-date">Date *</label>
            <input type="date" id="sess-date" name="date" class="input" value="${escapeHtml(existing?.date || defaultDate)}" required />
            <span class="form-error" data-error-for="date" hidden></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="sess-dur">Duration (minutes) *</label>
            <input type="number" id="sess-dur" name="durationMinutes" class="input" min="15" max="360" step="5" value="${escapeHtml(existing?.durationMinutes || state.preferences.sessionLengthMinutes || 45)}" required />
            <span class="form-error" data-error-for="durationMinutes" hidden></span>
          </div>
          <div class="form-group" style="justify-content:center;">
            <label class="flex items-center gap-2" style="margin-top:22px; cursor:pointer; font-weight:600; font-size:0.9rem;">
              <input type="checkbox" name="completed" ${existing?.completed ? 'checked' : ''} style="width:17px;height:17px;accent-color:var(--brand-primary);" />
              Mark as completed
            </label>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn--primary">${existing ? 'Save Session' : 'Add Session'}</button>
        </div>
      </form>
      `
    );

    const form = document.getElementById('session-form');
    form.querySelector('[data-modal-cancel]').addEventListener('click', ui.close);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ui.clearErrors(form);
      const topic = form.topic.value.trim();
      const subjectId = form.subjectId.value;
      const date = form.date.value;
      const dur = Number(form.durationMinutes.value);
      const completed = form.completed.checked;
      let valid = true;

      if (!topic) {
        ui.setFieldError(form, 'topic', 'Please enter a topic or task.');
        valid = false;
      }
      if (!date) {
        ui.setFieldError(form, 'date', 'Please select a date.');
        valid = false;
      }
      if (!Number.isFinite(dur) || dur < 15 || dur > 360) {
        ui.setFieldError(form, 'durationMinutes', 'Enter between 15 and 360 minutes.');
        valid = false;
      }
      if (!valid) return;

      if (existing) {
        existing.topic = topic;
        existing.subjectId = subjectId;
        existing.date = date;
        existing.durationMinutes = Math.round(dur);
        existing.completed = completed;
        existing.source = 'custom';
        existing.isSample = false;
        ui.toast('Study session updated.', 'success');
      } else {
        state.sessions.push({
          id: uid('sess'),
          subjectId,
          taskId: null,
          topic,
          date,
          durationMinutes: Math.round(dur),
          completed,
          source: 'custom',
          isSample: false,
        });
        ui.toast('Study session added.', 'success');
      }
      ui.close();
      commit({ rerender: true });
    });
  }

  function toggleSessionComplete(sessionId) {
    const sess = state.sessions.find((s) => s.id === sessionId);
    if (!sess) return;
    sess.completed = !sess.completed;
    commit({ rerender: true });
    ui.toast(sess.completed ? `Session completed: "${sess.topic}".` : `Session marked incomplete.`, 'success');
  }

  function deleteSession(sessionId) {
    const sess = state.sessions.find((s) => s.id === sessionId);
    if (!sess) return;
    ui.confirm({
      title: 'Delete study session?',
      message: `Remove "${sess.topic}" from your revision plan?`,
      confirmLabel: 'Delete Session',
      destructive: true,
      onConfirm: () => {
        state.sessions = state.sessions.filter((s) => s.id !== sessionId);
        commit({ rerender: true });
        ui.toast('Study session deleted.', 'success');
      },
    });
  }

  /* ================= Study Topic Modal, Confidence & Spaced Repetition ================= */
  function openTopicModal(topicId) {
    if (state.subjects.length === 0) {
      ui.confirm({
        title: 'Add a subject first',
        message: 'Study topics belong to a subject. Would you like to create a subject now?',
        confirmLabel: 'Add Subject',
        onConfirm: () => openSubjectModal(),
      });
      return;
    }

    const existing = topicId ? (state.topics || []).find((t) => t.id === topicId) : null;
    const { CONFIDENCE_LEVELS } = global.StudySprint.sr;

    ui.open(
      existing ? 'Edit Study Topic' : 'Add Study Topic',
      `
      <form id="topic-form" novalidate>
        <div class="form-grid">
          <div class="form-group form-group--full">
            <label class="form-label" for="topic-title">Topic title *</label>
            <input type="text" id="topic-title" name="title" class="input" maxlength="90" placeholder="e.g., AVL Tree Rotations" value="${escapeHtml(existing?.title || '')}" required />
            <span class="form-error" data-error-for="title" hidden></span>
          </div>
          <div class="form-group">
            <label class="form-label" for="topic-subject">Subject *</label>
            <select id="topic-subject" name="subjectId" class="select" required>
              ${state.subjects
                .map(
                  (s) =>
                    `<option value="${escapeHtml(s.id)}" ${(existing?.subjectId || state.subjects[0].id) === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`
                )
                .join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="topic-conf">Confidence level</label>
            <select id="topic-conf" name="confidence" class="select">
              ${CONFIDENCE_LEVELS.map(
                (lvl) =>
                  `<option value="${lvl.value}" ${(Number(existing?.confidence) || 3) === lvl.value ? 'selected' : ''}>${lvl.value}/5 — ${escapeHtml(lvl.label)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label" for="topic-next">Next review date</label>
            <input type="date" id="topic-next" name="nextReviewDate" class="input" value="${escapeHtml(existing?.nextReviewDate || todayISO())}" />
          </div>
          <div class="form-group form-group--full">
            <label class="form-label" for="topic-notes">Notes / key points (optional)</label>
            <textarea id="topic-notes" name="notes" class="textarea" maxlength="300" placeholder="Formulas, definitions, or concepts to test yourself on...">${escapeHtml(existing?.notes || '')}</textarea>
          </div>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn--secondary" data-modal-cancel>Cancel</button>
          <button type="submit" class="btn btn--primary">${existing ? 'Save Changes' : 'Add Topic'}</button>
        </div>
      </form>
      `
    );

    const form = document.getElementById('topic-form');
    form.querySelector('[data-modal-cancel]').addEventListener('click', ui.close);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ui.clearErrors(form);
      const title = form.title.value.trim();
      const subjectId = form.subjectId.value;
      const confidence = Math.min(5, Math.max(1, Number(form.confidence.value) || 3));
      const nextReviewDate = form.nextReviewDate.value || todayISO();
      const notes = form.notes.value.trim();

      if (!title) {
        ui.setFieldError(form, 'title', 'Please enter a topic title.');
        return;
      }

      state.topics = Array.isArray(state.topics) ? state.topics : [];
      if (existing) {
        existing.title = title;
        existing.subjectId = subjectId;
        existing.confidence = confidence;
        existing.nextReviewDate = nextReviewDate;
        existing.notes = notes;
        existing.isSample = false;
        ui.toast(`Updated topic "${title}".`, 'success');
      } else {
        state.topics.push({
          id: uid('topic'),
          subjectId,
          title,
          notes,
          confidence,
          repetitionCount: 0,
          intervalDays: 0,
          lastReviewedAt: null,
          nextReviewDate,
          lastRating: null,
          isSample: false,
        });
        ui.toast(`Added topic "${title}".`, 'success');
      }
      ui.close();
      commit({ rerender: true });
    });
  }

  function deleteTopic(topicId) {
    const topic = (state.topics || []).find((t) => t.id === topicId);
    if (!topic) return;
    ui.confirm({
      title: 'Delete study topic?',
      message: `Remove "${topic.title}" from your topics and review queue?`,
      confirmLabel: 'Delete Topic',
      destructive: true,
      onConfirm: () => {
        state.topics = (state.topics || []).filter((t) => t.id !== topicId);
        state.reviewHistory = (state.reviewHistory || []).filter((r) => r.topicId !== topicId);
        commit({ rerender: true });
        ui.toast('Study topic deleted.', 'success');
      },
    });
  }

  function updateTopicConfidence(topicId, ratingValue) {
    const topic = (state.topics || []).find((t) => t.id === topicId);
    if (!topic) return;
    const val = Math.min(5, Math.max(1, Number(ratingValue) || 3));
    topic.confidence = val;
    topic.isSample = false;
    commit({ rerender: true });
    const meta = global.StudySprint.sr.getConfidenceMeta(val);
    ui.toast(`Confidence set to ${val}/5 (${meta.label}) for "${topic.title}".`, 'success');
  }

  function recordTopicReview(topicId, rating) {
    const result = global.StudySprint.sr.applyReview(state, topicId, rating);
    if (!result) return;
    commit({ rerender: true });
    ui.toast(
      `Rated "${result.topic.title}" as ${rating}. Next review in ${result.calc.nextIntervalDays} day${result.calc.nextIntervalDays === 1 ? '' : 's'} (${result.calc.nextReviewDate}).`,
      'success'
    );
  }

  /* ================= Sample Data & Reset Confirmations ================= */
  function confirmRemoveSampleData() {
    ui.confirm({
      title: 'Remove sample data?',
      message: 'This will remove all pre-loaded example subjects, tasks, exams, sessions, topics, and reviews while keeping any items you created yourself.',
      confirmLabel: 'Remove Sample Data',
      destructive: true,
      onConfirm: () => {
        state.subjects = state.subjects.filter((s) => !s.isSample);
        const validSubjects = new Set(state.subjects.map((s) => s.id));
        state.tasks = state.tasks.filter((t) => !t.isSample && validSubjects.has(t.subjectId));
        state.exams = state.exams.filter((e) => !e.isSample && validSubjects.has(e.subjectId));
        state.sessions = state.sessions.filter((s) => !s.isSample && validSubjects.has(s.subjectId));
        state.topics = (state.topics || []).filter((t) => !t.isSample && validSubjects.has(t.subjectId));
        state.reviewHistory = (state.reviewHistory || []).filter((r) => !r.isSample && validSubjects.has(r.subjectId));
        state.hasSampleData = false;
        state.sampleBannerDismissed = true;
        commit({ rerender: true });
        ui.toast('Sample data removed.', 'success');
      },
    });
  }

  function confirmResetSampleData() {
    ui.confirm({
      title: 'Reset to sample data?',
      message: 'This replaces your current subjects, tasks, exams, and study sessions with fresh capstone demo data.',
      confirmLabel: 'Reset Demo Data',
      onConfirm: () => {
        replaceState(createSampleState());
        ui.toast('Sample demo data restored.', 'success');
      },
    });
  }

  function confirmClearAllData() {
    ui.confirm({
      title: 'Clear all saved data?',
      message: 'This permanently deletes all subjects, tasks, exams, sessions, and profile edits from this browser. Export a JSON backup first if you want to keep a copy.',
      confirmLabel: 'Clear Everything',
      destructive: true,
      onConfirm: () => {
        replaceState(createEmptyState());
        ui.toast('All saved data cleared.', 'info');
      },
    });
  }

  const ctx = {
    state,
    navigate,
    commit,
    replaceState,
    openSubjectModal,
    deleteSubject,
    openTaskModal,
    toggleTaskComplete,
    deleteTask,
    openExamModal,
    deleteExam,
    openSessionModal,
    toggleSessionComplete,
    deleteSession,
    openTopicModal,
    deleteTopic,
    updateTopicConfidence,
    recordTopicReview,
    confirmRemoveSampleData,
    confirmResetSampleData,
    confirmClearAllData,
    helpers: {
      getSubject,
      getSubjectName,
    },
  };

  function resolveHashRoute() {
    const hash = (global.location.hash || '').replace(/^#/, '');
    return ROUTES[hash] ? hash : 'dashboard';
  }

  function init() {
    hydrateIcons(document);
    ui.init();

    // Wire sidebar, brand, and bottom nav links
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(el.getAttribute('data-nav'));
      });
    });

    // Wire auxiliary route links (e.g., sidebar profile chip -> Settings)
    document.querySelectorAll('[data-route-link]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        navigate(el.getAttribute('data-route-link'));
      });
    });

    // Wire mobile drawer
    const menuBtn = document.getElementById('mobile-menu-btn');
    const closeBtn = document.getElementById('sidebar-close-btn');
    const backdrop = document.getElementById('sidebar-backdrop');
    const mobileAddBtn = document.getElementById('mobile-quick-add-btn');

    if (menuBtn) menuBtn.addEventListener('click', openMobileDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeMobileDrawer);
    if (backdrop) backdrop.addEventListener('click', closeMobileDrawer);
    if (mobileAddBtn) mobileAddBtn.addEventListener('click', () => openTaskModal());

    global.addEventListener('hashchange', () => {
      const next = resolveHashRoute();
      if (next !== currentRoute) {
        currentRoute = next;
        renderCurrentView();
      }
    });

    currentRoute = resolveHashRoute();
    renderCurrentView();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
