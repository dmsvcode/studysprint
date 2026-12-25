/**
 * StudySprint — Encouraging Study Milestones & Weekly Consistency
 *
 * Rewards steady progress without punishing students for taking rest days.
 */
(function (global) {
  'use strict';

  const { todayISO, startOfWeekISO, addDaysISO, getWeekDates, DAY_NAMES_SHORT, parseISODate } =
    global.StudySprint.utils;

  function getActiveDatesSet(state) {
    const dates = new Set();
    (state.sessions || []).forEach((s) => {
      if (s.completed && s.date) dates.add(s.date);
    });
    (state.tasks || []).forEach((t) => {
      if (t.completed && t.completedAt) dates.add(t.completedAt);
    });
    (state.reviewHistory || []).forEach((r) => {
      if (r.date) dates.add(r.date);
    });
    return dates;
  }

  function getWeeklyConsistency(state, weeksCount) {
    const count = weeksCount || 4;
    const today = todayISO();
    const thisWeekStart = startOfWeekISO(today);
    const activeDates = getActiveDatesSet(state);

    const weeks = [];
    for (let w = count - 1; w >= 0; w--) {
      const start = addDaysISO(thisWeekStart, -w * 7);
      const days = getWeekDates(start).map((iso) => {
        const dt = parseISODate(iso);
        return {
          iso,
          dayLabel: dt ? DAY_NAMES_SHORT[dt.getDay()].slice(0, 2) : '',
          fullDay: dt ? DAY_NAMES_SHORT[dt.getDay()] : '',
          active: activeDates.has(iso),
          isToday: iso === today,
          isFuture: iso > today,
        };
      });
      const activeCount = days.filter((d) => d.active).length;
      weeks.push({ start, label: w === 0 ? 'This week' : w === 1 ? 'Last week' : `${w} weeks ago`, days, activeCount });
    }

    const thisWeekActive = weeks[weeks.length - 1]?.activeCount || 0;
    const totalActiveLast4 = weeks.reduce((sum, wk) => sum + wk.activeCount, 0);

    return {
      weeks,
      thisWeekActive,
      totalActiveLast4,
    };
  }

  function evaluateMilestones(state) {
    const completedSessions = (state.sessions || []).filter((s) => s.completed);
    const focusSessions = completedSessions.filter((s) => s.source === 'focus' || s.focusRunId);
    const completedTasks = (state.tasks || []).filter((t) => t.completed);
    const totalStudiedMin = completedSessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    const reviewCount = (state.reviewHistory || []).length;
    const confidentTopics = (state.topics || []).filter((t) => (Number(t.confidence) || 0) >= 4).length;
    const consistency = getWeeklyConsistency(state, 4);

    const badges = [
      {
        id: 'first-sprint',
        title: 'First Step',
        desc: 'Complete your first study session.',
        icon: 'leaf',
        earned: completedSessions.length >= 1,
        progressText: `${Math.min(1, completedSessions.length)} / 1 session`,
        pct: Math.min(100, (completedSessions.length / 1) * 100),
      },
      {
        id: 'task-finisher',
        title: 'Task Finisher',
        desc: 'Complete 3 study tasks across any subjects.',
        icon: 'checkCircle',
        earned: completedTasks.length >= 3,
        progressText: `${Math.min(3, completedTasks.length)} / 3 tasks`,
        pct: Math.min(100, Math.round((completedTasks.length / 3) * 100)),
      },
      {
        id: 'task-momentum',
        title: 'Steady Progress',
        desc: 'Complete 8 study tasks at your own pace.',
        icon: 'target',
        earned: completedTasks.length >= 8,
        progressText: `${Math.min(8, completedTasks.length)} / 8 tasks`,
        pct: Math.min(100, Math.round((completedTasks.length / 8) * 100)),
      },
      {
        id: 'focus-starter',
        title: 'Focus Starter',
        desc: 'Finish and log a timed Focus Mode sprint.',
        icon: 'timer',
        earned: focusSessions.length >= 1,
        progressText: `${Math.min(1, focusSessions.length)} / 1 focus sprint`,
        pct: Math.min(100, (focusSessions.length / 1) * 100),
      },
      {
        id: 'deep-hours',
        title: 'Five-Hour Club',
        desc: 'Log 5 total hours of completed study time.',
        icon: 'clock',
        earned: totalStudiedMin >= 300,
        progressText: `${(totalStudiedMin / 60).toFixed(1)} / 5.0 hrs`,
        pct: Math.min(100, Math.round((totalStudiedMin / 300) * 100)),
      },
      {
        id: 'memory-builder',
        title: 'Memory Builder',
        desc: 'Record 3 spaced-repetition topic reviews.',
        icon: 'brain',
        earned: reviewCount >= 3,
        progressText: `${Math.min(3, reviewCount)} / 3 reviews`,
        pct: Math.min(100, Math.round((reviewCount / 3) * 100)),
      },
      {
        id: 'confident-learner',
        title: 'Growing Confidence',
        desc: 'Rate 2 study topics as Confident or Solid grasp.',
        icon: 'sparkles',
        earned: confidentTopics >= 2,
        progressText: `${Math.min(2, confidentTopics)} / 2 topics`,
        pct: Math.min(100, Math.round((confidentTopics / 2) * 100)),
      },
      {
        id: 'consistent-week',
        title: 'Consistent Week',
        desc: 'Study on any 3 days in a week (breaks welcome!).',
        icon: 'award',
        earned: consistency.weeks.some((wk) => wk.activeCount >= 3),
        progressText: `Best week: ${Math.max(...consistency.weeks.map((wk) => wk.activeCount))} / 3 days`,
        pct: Math.min(100, Math.round((Math.max(...consistency.weeks.map((wk) => wk.activeCount)) / 3) * 100)),
      },
    ];

    const earnedCount = badges.filter((b) => b.earned).length;
    return {
      badges,
      earnedCount,
      totalCount: badges.length,
      consistency,
      totals: {
        completedSessions: completedSessions.length,
        focusSessions: focusSessions.length,
        completedTasks: completedTasks.length,
        totalStudiedMin,
        reviewCount,
      },
    };
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.milestones = {
    getWeeklyConsistency,
    evaluateMilestones,
  };
})(window);
