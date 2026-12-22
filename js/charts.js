/**
 * StudySprint — Accessible SVG Charts & Progress Visuals
 * Zero external charting libraries required; crisp at all DPIs and mobile widths.
 */
(function (global) {
  'use strict';

  const { escapeHtml, formatHoursDecimal, formatDuration } = global.StudySprint.utils;

  /**
   * Grouped vertical bar chart comparing Planned vs Completed study hours.
   * items: [{ label: string, sublabel?: string, plannedMinutes: number, completedMinutes: number }]
   */
  function renderGroupedBarChart(items, options) {
    const opts = options || {};
    const height = opts.height || 230;
    const width = Math.max(360, items.length * (opts.slotWidth || 64) + 56);
    const padTop = 24;
    const padBottom = opts.hasSublabel ? 48 : 34;
    const padLeft = 42;
    const padRight = 16;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxMinutes = Math.max(
      60,
      ...items.map((it) => Math.max(it.plannedMinutes || 0, it.completedMinutes || 0))
    );
    const maxHours = Math.ceil((maxMinutes / 60) * 2) / 2; // round up to nearest 0.5h
    const ticks = 4;

    let gridLines = '';
    for (let i = 0; i <= ticks; i++) {
      const y = padTop + plotH - (i / ticks) * plotH;
      const val = (maxHours * i) / ticks;
      const label = val === 0 ? '0h' : `${val % 1 === 0 ? val : val.toFixed(1)}h`;
      gridLines += `
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" stroke="#dceee4" stroke-width="1" />
        <text x="${padLeft - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#527868" font-size="11" font-family="DM Sans, system-ui, sans-serif">${label}</text>
      `;
    }

    const slotW = plotW / Math.max(1, items.length);
    const barW = Math.min(22, Math.max(10, slotW * 0.3));
    const gap = Math.min(6, barW * 0.28);

    const bars = items
      .map((item, idx) => {
        const cx = padLeft + slotW * idx + slotW / 2;
        const plannedH = ((item.plannedMinutes || 0) / 60 / maxHours) * plotH;
        const completedH = ((item.completedMinutes || 0) / 60 / maxHours) * plotH;
        const plannedY = padTop + plotH - plannedH;
        const completedY = padTop + plotH - completedH;
        const tooltip = `${item.label}: Planned ${formatDuration(item.plannedMinutes)}, Completed ${formatDuration(item.completedMinutes)}`;

        return `
          <g role="img" aria-label="${escapeHtml(tooltip)}">
            <title>${escapeHtml(tooltip)}</title>
            <rect x="${(cx - barW - gap / 2).toFixed(1)}" y="${plannedY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(plannedH > 0 ? 3 : 0, plannedH).toFixed(1)}" rx="5" fill="#9fd8bc" />
            <rect x="${(cx + gap / 2).toFixed(1)}" y="${completedY.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(completedH > 0 ? 3 : 0, completedH).toFixed(1)}" rx="5" fill="#1b5e43" />
            <text x="${cx.toFixed(1)}" y="${(padTop + plotH + 18).toFixed(1)}" text-anchor="middle" fill="#103527" font-size="11.5" font-weight="600" font-family="DM Sans, system-ui, sans-serif">${escapeHtml(item.label)}</text>
            ${
              item.sublabel
                ? `<text x="${cx.toFixed(1)}" y="${(padTop + plotH + 33).toFixed(1)}" text-anchor="middle" fill="#527868" font-size="10.5" font-family="DM Sans, system-ui, sans-serif">${escapeHtml(item.sublabel)}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    return `
      <div class="chart-wrap">
        <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(opts.ariaLabel || 'Planned versus completed study hours chart')}">
          ${gridLines}
          ${bars}
        </svg>
      </div>
      <div class="chart-legend" aria-hidden="true">
        <span class="chart-legend__item">
          <span class="chart-legend__swatch" style="background:#9fd8bc;"></span>
          Planned study time
        </span>
        <span class="chart-legend__item">
          <span class="chart-legend__swatch" style="background:#1b5e43;"></span>
          Completed study time
        </span>
      </div>
    `;
  }

  /**
   * Accessible Donut Chart for Completed vs Pending (and Overdue) Tasks.
   */
  function renderTaskDonut(completed, pendingOnTime, overdue) {
    const total = completed + pendingOnTime + overdue;
    const size = 164;
    const stroke = 20;
    const r = (size - stroke) / 2;
    const circ = 2 * Math.PI * r;

    const compPct = total ? Math.round((completed / total) * 100) : 0;

    let arcs = '';
    if (total > 0) {
      const segments = [
        { value: completed, color: '#1b5e43', label: 'Completed' },
        { value: pendingOnTime, color: '#7ccca9', label: 'Pending' },
        { value: overdue, color: '#c97732', label: 'Overdue' },
      ];
      let offset = 0;
      arcs = segments
        .filter((s) => s.value > 0)
        .map((s) => {
          const len = (s.value / total) * circ;
          const el = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${len.toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})" />`;
          offset += len;
          return el;
        })
        .join('');
    }

    const summaryText = total
      ? `${completed} completed, ${pendingOnTime} pending, ${overdue} overdue out of ${total} tasks`
      : 'No tasks yet';

    return `
      <div class="donut-layout">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeHtml(summaryText)}">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#e6f5ec" stroke-width="${stroke}" />
          ${arcs}
          <text x="${size / 2}" y="${size / 2 - 4}" text-anchor="middle" fill="#103527" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="26" font-weight="800">${compPct}%</text>
          <text x="${size / 2}" y="${size / 2 + 16}" text-anchor="middle" fill="#527868" font-family="DM Sans, system-ui, sans-serif" font-size="11.5" font-weight="600">Completed</text>
        </svg>
        <div class="donut-stats">
          <div class="donut-stat">
            <span class="donut-stat__label"><span class="chart-legend__swatch" style="background:#1b5e43;border-radius:50%;"></span>Completed</span>
            <span class="donut-stat__val">${completed}</span>
          </div>
          <div class="donut-stat">
            <span class="donut-stat__label"><span class="chart-legend__swatch" style="background:#7ccca9;border-radius:50%;"></span>Pending</span>
            <span class="donut-stat__val">${pendingOnTime}</span>
          </div>
          <div class="donut-stat">
            <span class="donut-stat__label"><span class="chart-legend__swatch" style="background:#c97732;border-radius:50%;"></span>Overdue</span>
            <span class="donut-stat__val">${overdue}</span>
          </div>
        </div>
      </div>
    `;
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.charts = {
    renderGroupedBarChart,
    renderTaskDonut,
    formatHoursDecimal,
  };
})(window);
