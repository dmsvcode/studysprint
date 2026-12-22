/**
 * StudySprint — Weekly Revision Plan Generator
 *
 * Builds a balanced, editable *suggested* study schedule from:
 *   - Upcoming exams (earlier exams receive higher priority)
 *   - Incomplete tasks (overdue/due-soon and high-priority tasks first)
 *   - User's available study days and approximate daily study budget
 *
 * Preserves already-completed sessions in the target week so finished work
 * is never overwritten when regenerating a plan.
 */
(function (global) {
  'use strict';

  const {
    todayISO,
    getWeekDates,
    parseISODate,
    diffDays,
    priorityRank,
    uid,
  } = global.StudySprint.utils;

  function generateWeeklyPlan(state, weekStartISO, options) {
    const opts = options || {};
    const keepCompleted = opts.keepCompleted !== false;
    const today = todayISO();
    const weekDates = getWeekDates(weekStartISO);
    const availableDaySet = new Set(
      state.preferences.availableDays && state.preferences.availableDays.length
        ? state.preferences.availableDays
        : [1, 2, 3, 4, 5]
    );
    const dailyBudget = Math.max(30, Number(state.preferences.dailyMinutes) || 120);
    const blockSize = Math.min(90, Math.max(25, Number(state.preferences.sessionLengthMinutes) || 45));

    // Only schedule on available days in the target week that are today or later
    // (if viewing a future week, all available days are eligible)
    const eligibleDays = weekDates.filter((iso) => {
      const d = parseISODate(iso);
      if (!d || !availableDaySet.has(d.getDay())) return false;
      return iso >= today;
    });

    if (eligibleDays.length === 0) {
      return {
        sessions: [],
        keptCount: 0,
        error:
          weekDates[6] < today
            ? 'Cannot generate a new plan for a past week. Choose the current week or an upcoming week.'
            : 'No available study days remain in this week. Enable more study days or pick next week.',
      };
    }

    // Track remaining capacity per day (subtract preserved completed sessions)
    const remainingCapacity = {};
    eligibleDays.forEach((iso) => {
      remainingCapacity[iso] = dailyBudget;
    });

    const weekSet = new Set(weekDates);
    const keptSessions = state.sessions.filter((s) => {
      if (!weekSet.has(s.date)) return false;
      if (keepCompleted && s.completed) return true;
      return false;
    });

    keptSessions.forEach((s) => {
      if (remainingCapacity[s.date] !== undefined) {
        remainingCapacity[s.date] = Math.max(0, remainingCapacity[s.date] - (Number(s.durationMinutes) || 0));
      }
    });

    // Map upcoming exams (sorted earliest first)
    const upcomingExams = state.exams
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));

    const earliestExamBySubject = {};
    upcomingExams.forEach((exam) => {
      if (!earliestExamBySubject[exam.subjectId]) {
        earliestExamBySubject[exam.subjectId] = exam;
      }
    });

    // Build prioritized work queue of candidate study blocks
    const queue = [];

    // 1. Add incomplete tasks, weighted by exam urgency + task due date + priority
    const pendingTasks = state.tasks.filter((t) => !t.completed);
    pendingTasks.forEach((task) => {
      const exam = earliestExamBySubject[task.subjectId];
      const daysToExam = exam ? diffDays(today, exam.date) : 999;
      const daysToDue = task.dueDate ? diffDays(today, task.dueDate) : 30;

      // Higher score = scheduled sooner
      let score = priorityRank(task.priority) * 20;
      if (daysToDue < 0) score += 65; // overdue catch-up
      else if (daysToDue <= 2) score += 45;
      else if (daysToDue <= 7) score += 28;

      if (daysToExam <= 7) score += 55;
      else if (daysToExam <= 14) score += 35;
      else if (daysToExam <= 30) score += 18;

      const totalMinutes = Math.max(20, Number(task.estimatedMinutes) || blockSize);
      const chunks = totalMinutes > blockSize * 1.4 ? Math.ceil(totalMinutes / blockSize) : 1;
      const perChunk = Math.max(20, Math.round(totalMinutes / chunks / 5) * 5);

      for (let i = 0; i < chunks; i++) {
        const partLabel = chunks > 1 ? ` (Part ${i + 1}/${chunks})` : '';
        queue.push({
          subjectId: task.subjectId,
          taskId: task.id,
          topic: `${task.title}${partLabel}`,
          durationMinutes: Math.min(perChunk, dailyBudget),
          score: score - i * 3, // spread multi-part tasks nicely
          maxDate: exam ? exam.date : null,
          reason: exam && daysToExam <= 14 ? `Supports ${exam.title} (${daysToExam === 0 ? 'today' : `${daysToExam}d away`})` : 'Upcoming task',
        });
      }
    });

    // 2. Add dedicated exam-revision sessions, giving earlier exams highest priority
    upcomingExams.forEach((exam, idx) => {
      const daysAway = diffDays(today, exam.date);
      const urgencyScore = Math.max(30, 140 - daysAway * 4 - idx * 8);
      const sessionCount = daysAway <= 7 ? 3 : daysAway <= 14 ? 2 : 1;

      const labels = [
        `Exam prep: Key concepts review`,
        `Exam prep: Past papers & practice`,
        `Exam prep: Active recall & summary`,
      ];

      for (let i = 0; i < sessionCount; i++) {
        queue.push({
          subjectId: exam.subjectId,
          taskId: null,
          topic: `${labels[i % labels.length]} (${exam.title})`,
          durationMinutes: Math.min(blockSize, dailyBudget),
          score: urgencyScore - i * 6,
          maxDate: exam.date,
          reason: daysAway === 0 ? 'Exam today' : `Exam in ${daysAway} day${daysAway === 1 ? '' : 's'}`,
        });
      }
    });

    // Sort queue highest priority first
    queue.sort((a, b) => b.score - a.score);

    // Spread sessions across eligible days: pick the day with the most remaining
    // room (avoiding stacking identical subjects back-to-back where possible).
    const newSessions = [];
    const subjectDayCounts = {}; // `${iso}:${subjectId}` -> count

    function chooseDay(item) {
      let candidates = eligibleDays.filter((iso) => {
        if (item.maxDate && iso > item.maxDate) return false;
        return remainingCapacity[iso] >= Math.min(item.durationMinutes, 25);
      });

      // Fallback if exam date passed or is too tight
      if (candidates.length === 0) {
        candidates = eligibleDays.filter((iso) => remainingCapacity[iso] >= Math.min(item.durationMinutes, 25));
      }
      if (candidates.length === 0) return null;

      candidates.sort((a, b) => {
        const sameSubjA = subjectDayCounts[`${a}:${item.subjectId}`] || 0;
        const sameSubjB = subjectDayCounts[`${b}:${item.subjectId}`] || 0;
        if (sameSubjA !== sameSubjB) return sameSubjA - sameSubjB;
        const remDiff = remainingCapacity[b] - remainingCapacity[a];
        if (Math.abs(remDiff) >= 15) return remDiff;
        return a.localeCompare(b);
      });

      return candidates[0];
    }

    for (const item of queue) {
      const targetDay = chooseDay(item);
      if (!targetDay) continue;
      const allocated = Math.min(item.durationMinutes, remainingCapacity[targetDay]);
      if (allocated < 20) continue;

      remainingCapacity[targetDay] -= allocated;
      subjectDayCounts[`${targetDay}:${item.subjectId}`] =
        (subjectDayCounts[`${targetDay}:${item.subjectId}`] || 0) + 1;

      newSessions.push({
        id: uid('sess'),
        subjectId: item.subjectId,
        taskId: item.taskId,
        topic: item.topic,
        date: targetDay,
        durationMinutes: allocated,
        completed: false,
        source: 'suggested',
        reason: item.reason,
        isSample: false,
      });
    }

    newSessions.sort((a, b) => a.date.localeCompare(b.date));

    return {
      sessions: newSessions,
      keptSessions,
      keptCount: keptSessions.length,
      error: null,
      unscheduledCount: Math.max(0, queue.length - newSessions.length),
    };
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.planner = {
    generateWeeklyPlan,
  };
})(window);
