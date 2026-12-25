/**
 * StudySprint — Settings & Profile View (Part of Module 1)
 * Manages local student profile, study goal defaults, JSON backup import/export,
 * sample data removal/reset, and clearing all saved data with confirmation steps.
 * Transparently explains local browser storage & current capstone limitations.
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml, downloadJSON, todayISO } = global.StudySprint.utils;
  const storage = global.StudySprint.storage;
  const ui = global.StudySprint.ui;

  function render(container, ctx) {
    const { state } = ctx;
    const sampleCount =
      state.subjects.filter((s) => s.isSample).length +
      state.tasks.filter((t) => t.isSample).length +
      state.exams.filter((e) => e.isSample).length +
      state.sessions.filter((s) => s.isSample).length +
      (state.topics || []).filter((t) => t.isSample).length +
      (state.reviewHistory || []).filter((r) => r.isSample).length;

    container.innerHTML = `
      <div class="module-topbar">
        <span class="module-topbar__eyebrow">Module 1 · Dashboard &amp; Settings</span>
        <div class="module-tabs" role="tablist" aria-label="Dashboard and Settings views">
          <button type="button" class="module-tab" role="tab" aria-selected="false" data-go-tab="dashboard">${icon('dashboard')} Dashboard</button>
          <button type="button" class="module-tab is-active" role="tab" aria-selected="true" data-go-tab="settings">${icon('settings')} Settings</button>
        </div>
      </div>

      <header class="page-header">
        <div>
          <h1 class="page-header__title">Profile &amp; Settings</h1>
          <p class="page-header__subtitle">Personalize your study profile, adjust weekly goals, and manage your saved browser data.</p>
        </div>
      </header>

      <section class="grid-2">
        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('user')} Student Profile</h2>
              <p class="card__subtitle">Displayed in your dashboard greeting and sidebar</p>
            </div>
          </div>
          <form id="settings-profile-form" novalidate>
            <div class="form-group mb-3">
              <label class="form-label" for="prof-name">Display name *</label>
              <input type="text" id="prof-name" name="name" class="input" maxlength="60" value="${escapeHtml(state.profile.name)}" required />
              <span class="form-error" data-error-for="name" hidden></span>
            </div>
            <div class="form-group mb-3">
              <label class="form-label" for="prof-course">Course / Major</label>
              <input type="text" id="prof-course" name="course" class="input" maxlength="80" placeholder="e.g., B.Sc. Computer Science" value="${escapeHtml(state.profile.course)}" />
            </div>
            <div class="form-group mb-3">
              <label class="form-label" for="prof-term">Term / Semester</label>
              <input type="text" id="prof-term" name="term" class="input" maxlength="40" placeholder="e.g., Semester 5" value="${escapeHtml(state.profile.term)}" />
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn--primary">Save Profile</button>
            </div>
          </form>
        </div>

        <div class="card">
          <div class="card__header">
            <div>
              <h2 class="card__title">${icon('target')} Study Defaults</h2>
              <p class="card__subtitle">Targets used on your Dashboard and Revision Planner</p>
            </div>
          </div>
          <form id="settings-prefs-form" novalidate>
            <div class="form-group mb-3">
              <label class="form-label" for="pref-goal">Weekly study goal (hours) *</label>
              <input type="number" id="pref-goal" name="weeklyGoalHours" class="input" min="1" max="80" step="1" value="${escapeHtml(state.preferences.weeklyGoalHours)}" required />
              <span class="form-error" data-error-for="weeklyGoalHours" hidden></span>
            </div>
            <div class="form-group mb-3">
              <label class="form-label" for="pref-daily">Default study time per day (minutes) *</label>
              <input type="number" id="pref-daily" name="dailyMinutes" class="input" min="30" max="600" step="15" value="${escapeHtml(state.preferences.dailyMinutes)}" required />
              <span class="form-error" data-error-for="dailyMinutes" hidden></span>
            </div>
            <div class="form-group mb-3">
              <label class="form-label" for="pref-block">Preferred session length (minutes)</label>
              <select id="pref-block" name="sessionLengthMinutes" class="select">
                ${[30, 45, 60, 75, 90]
                  .map(
                    (m) =>
                      `<option value="${m}" ${Number(state.preferences.sessionLengthMinutes) === m ? 'selected' : ''}>${m} minutes</option>`
                  )
                  .join('')}
              </select>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn--primary">Save Defaults</button>
            </div>
          </form>
        </div>
      </section>

      <section class="card">
        <div class="card__header">
          <div>
            <h2 class="card__title">${icon('settings')} Data Management</h2>
            <p class="card__subtitle">Stored locally in this browser under <code>${escapeHtml(storage.STORAGE_KEY)}</code></p>
          </div>
          <span class="badge ${sampleCount > 0 ? 'badge--today' : 'badge--done'}">
            ${sampleCount > 0 ? `Includes ${sampleCount} sample item${sampleCount === 1 ? '' : 's'}` : 'Personal workspace'}
          </span>
        </div>

        <div class="info-list mb-3">
          <div class="info-tile">
            <div class="info-tile__label">Subjects</div>
            <div class="info-tile__val">${state.subjects.length}</div>
          </div>
          <div class="info-tile">
            <div class="info-tile__label">Tasks</div>
            <div class="info-tile__val">${state.tasks.length}</div>
          </div>
          <div class="info-tile">
            <div class="info-tile__label">Exams</div>
            <div class="info-tile__val">${state.exams.length}</div>
          </div>
          <div class="info-tile">
            <div class="info-tile__label">Study Sessions</div>
            <div class="info-tile__val">${state.sessions.length}</div>
          </div>
          <div class="info-tile">
            <div class="info-tile__label">Topics &amp; Reviews</div>
            <div class="info-tile__val">${(state.topics || []).length} / ${(state.reviewHistory || []).length}</div>
          </div>
        </div>

        <label class="toggle-pill mb-3" style="margin-bottom:14px;">
          <input type="checkbox" id="settings-toggle-milestones" ${state.preferences.showMilestones !== false ? 'checked' : ''} />
          <span>Show optional Study Milestones badges</span>
        </label>

        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn btn--secondary" data-set-action="export">${icon('download')} Export Backup (JSON)</button>
          <label class="btn btn--secondary" style="cursor:pointer;">
            ${icon('upload')} Import Backup
            <input type="file" id="import-json-input" accept="application/json,.json" class="sr-only" />
          </label>
          <button type="button" class="btn btn--soft" data-set-action="reset-sample">${icon('refresh')} Reset to Sample Data</button>
          ${
            sampleCount > 0
              ? `<button type="button" class="btn btn--secondary" data-set-action="remove-sample">${icon('trash')} Remove Sample Data</button>`
              : ''
          }
          <button type="button" class="btn btn--danger-soft" data-set-action="clear-all">${icon('trash')} Clear All Saved Data</button>
        </div>

        <hr class="divider" />

        <div class="notice-banner" role="note">
          <span class="notice-banner__icon">${icon('info')}</span>
          <div class="notice-banner__body">
            <strong>Current Scope &amp; Limitations (Capstone Edition)</strong>
            <ul class="limitation-list">
              <li>All study data (including subjects, tasks, exams, sessions, spaced-repetition topics, review history, and focus logs) is saved locally in your browser via <code>localStorage</code> and persists across refreshes on this device. Existing v1 saved data is automatically migrated without deleting records.</li>
              <li>Clearing browser site data or switching devices/browsers will not carry your items over automatically.</li>
              <li>Real user accounts, cloud synchronization, email reminders, and push notifications are <strong>not</strong> implemented in this static version.</li>
              <li>To connect a backend later, replace <code>load()</code> and <code>save()</code> inside <code>js/storage.js</code> with REST API calls (never store secrets in frontend code).</li>
            </ul>
          </div>
        </div>
      </section>
    `;

    // Module 1 sub-tab navigation
    container.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.getAttribute('data-go-tab')));
    });

    // Profile form
    const profileForm = container.querySelector('#settings-profile-form');
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => {
        e.preventDefault();
        ui.clearErrors(profileForm);
        const name = profileForm.name.value.trim();
        if (!name) {
          ui.setFieldError(profileForm, 'name', 'Please enter a display name.');
          return;
        }
        state.profile.name = name;
        state.profile.course = profileForm.course.value.trim();
        state.profile.term = profileForm.term.value.trim();
        ctx.commit({ rerender: true });
        ui.toast('Profile saved.', 'success');
      });
    }

    // Preferences form
    const prefsForm = container.querySelector('#settings-prefs-form');
    if (prefsForm) {
      prefsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        ui.clearErrors(prefsForm);
        const goal = Number(prefsForm.weeklyGoalHours.value);
        const daily = Number(prefsForm.dailyMinutes.value);
        let valid = true;

        if (!Number.isFinite(goal) || goal < 1 || goal > 80) {
          ui.setFieldError(prefsForm, 'weeklyGoalHours', 'Enter a goal between 1 and 80 hours.');
          valid = false;
        }
        if (!Number.isFinite(daily) || daily < 30 || daily > 600) {
          ui.setFieldError(prefsForm, 'dailyMinutes', 'Enter between 30 and 600 minutes per day.');
          valid = false;
        }
        if (!valid) return;

        state.preferences.weeklyGoalHours = Math.round(goal);
        state.preferences.dailyMinutes = Math.round(daily);
        state.preferences.sessionLengthMinutes = Number(prefsForm.sessionLengthMinutes.value) || 45;
        ctx.commit({ rerender: true });
        ui.toast('Study defaults updated.', 'success');
      });
    }

    // Optional milestones toggle
    const msToggle = container.querySelector('#settings-toggle-milestones');
    if (msToggle) {
      msToggle.addEventListener('change', (e) => {
        state.preferences.showMilestones = e.target.checked;
        ctx.commit({ rerender: false });
        ui.toast(e.target.checked ? 'Study Milestones enabled.' : 'Study Milestones hidden.', 'info');
      });
    }

    // Data actions
    container.querySelectorAll('[data-set-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-set-action');
        if (action === 'export') {
          downloadJSON(`studysprint-backup-${todayISO()}.json`, state);
          ui.toast('Backup downloaded as JSON.', 'success');
        } else if (action === 'remove-sample') {
          ctx.confirmRemoveSampleData();
        } else if (action === 'reset-sample') {
          ctx.confirmResetSampleData();
        } else if (action === 'clear-all') {
          ctx.confirmClearAllData();
        }
      });
    });

    // Import JSON
    const importInput = container.querySelector('#import-json-input');
    if (importInput) {
      importInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            const check = storage.validateImport(parsed);
            if (!check.ok) {
              ui.toast(check.error, 'error');
              return;
            }
            ui.confirm({
              title: 'Import backup data?',
              message: `This will replace your current workspace with ${check.state.subjects.length} subjects, ${check.state.tasks.length} tasks, ${check.state.exams.length} exams, and ${check.state.sessions.length} study sessions.`,
              confirmLabel: 'Import Backup',
              onConfirm: () => {
                ctx.replaceState(check.state);
                ui.toast('Backup imported successfully.', 'success');
              },
            });
          } catch {
            ui.toast('Could not read that file. Please choose a valid StudySprint JSON backup.', 'error');
          }
        };
        reader.readAsText(file);
        e.target.value = '';
      });
    }
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.views = global.StudySprint.views || {};
  global.StudySprint.views.settings = { render };
})(window);
