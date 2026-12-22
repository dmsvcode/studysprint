/**
 * StudySprint — Accessible Modal Dialog & Toast Notification Helpers
 */
(function (global) {
  'use strict';

  const { icon } = global.StudySprint.icons;
  const { escapeHtml } = global.StudySprint.utils;

  let overlayEl = null;
  let titleEl = null;
  let bodyEl = null;
  let closeBtn = null;
  let toastContainer = null;
  let lastFocused = null;
  let onCloseCallback = null;

  function init() {
    overlayEl = document.getElementById('modal-overlay');
    titleEl = document.getElementById('modal-title');
    bodyEl = document.getElementById('modal-body');
    closeBtn = document.getElementById('modal-close-btn');
    toastContainer = document.getElementById('toast-container');

    if (closeBtn) closeBtn.addEventListener('click', close);
    if (overlayEl) {
      overlayEl.addEventListener('click', (e) => {
        if (e.target === overlayEl) close();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlayEl && !overlayEl.hidden) {
        close();
      }
    });
  }

  function open(title, htmlContent, opts) {
    if (!overlayEl) init();
    lastFocused = document.activeElement;
    titleEl.textContent = title;
    bodyEl.innerHTML = htmlContent;
    onCloseCallback = opts && opts.onClose ? opts.onClose : null;
    overlayEl.hidden = false;
    document.body.style.overflow = 'hidden';

    // Focus first interactive element inside modal body
    const firstInput = bodyEl.querySelector('input, select, textarea, button');
    if (firstInput) setTimeout(() => firstInput.focus(), 20);
  }

  function close() {
    if (!overlayEl || overlayEl.hidden) return;
    overlayEl.hidden = true;
    bodyEl.innerHTML = '';
    document.body.style.overflow = '';
    if (typeof onCloseCallback === 'function') {
      const cb = onCloseCallback;
      onCloseCallback = null;
      cb();
    }
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
      lastFocused = null;
    }
  }

  function confirm(opts) {
    const title = opts.title || 'Please confirm';
    const message = opts.message || 'Are you sure you want to continue?';
    const confirmLabel = opts.confirmLabel || 'Confirm';
    const cancelLabel = opts.cancelLabel || 'Cancel';
    const destructive = Boolean(opts.destructive);

    open(
      title,
      `
      <p class="text-secondary" style="font-size:0.95rem; line-height:1.6;">${escapeHtml(message)}</p>
      <div class="form-actions mt-4">
        <button type="button" class="btn btn--secondary" data-modal-cancel>${escapeHtml(cancelLabel)}</button>
        <button type="button" class="btn ${destructive ? 'btn--danger-soft' : 'btn--primary'}" data-modal-confirm>${escapeHtml(confirmLabel)}</button>
      </div>
      `
    );

    const cancelBtn = bodyEl.querySelector('[data-modal-cancel]');
    const confirmBtn = bodyEl.querySelector('[data-modal-confirm]');
    if (cancelBtn) cancelBtn.addEventListener('click', close);
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        close();
        if (typeof opts.onConfirm === 'function') opts.onConfirm();
      });
    }
  }

  function toast(message, type) {
    if (!toastContainer) init();
    const kind = type || 'success';
    const el = document.createElement('div');
    el.className = `toast toast--${kind}`;
    const ic = kind === 'error' ? 'alert' : kind === 'info' ? 'info' : 'checkCircle';
    el.innerHTML = `${icon(ic)}<span>${escapeHtml(message)}</span>`;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 200ms ease, transform 200ms ease';
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  function setFieldError(form, fieldName, message) {
    const field = form.querySelector(`[name="${fieldName}"]`);
    const errEl = form.querySelector(`[data-error-for="${fieldName}"]`);
    if (field) field.classList.toggle('is-invalid', Boolean(message));
    if (errEl) {
      errEl.textContent = message || '';
      errEl.hidden = !message;
    }
  }

  function clearErrors(form) {
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    form.querySelectorAll('[data-error-for]').forEach((el) => {
      el.textContent = '';
      el.hidden = true;
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.ui = {
    init,
    open,
    close,
    confirm,
    toast,
    setFieldError,
    clearErrors,
  };
})(window);
