/**
 * StudySprint — Adaptive Weekly Revision Plan Generator
 *
 * Builds a balanced, non-overlapping, editable *suggested* study schedule from:
 *   - Upcoming exams (earlier exams receive higher priority)
 *   - Incomplete tasks (overdue/due-soon and high-priority tasks first)
 *   - Unfinished / missed study sessions (carried forward safely)
 *   - Due spaced-repetition topic reviews
 *   - Subject/topic confidence ratings (low confidence boosts priority with reasons)
 *   - User's available study days and approximate daily study budget
 *
 * Supports previewing exact changes ("what changed and why") before replacing
 * the student's existing plan, and always preserves completed sessions.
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
    formatShortDate,
  } = global.StudySprint.utils;

  /**
   * Returns uncompleted sessions scheduled strictly before today.
   */
  function getMissedSessions(state, options) {
    const today = todayISO();
    const daysBack = (options && options.daysBack) || null;
    return (state.sessions || [])
      .filter((s) => {
        if (s.completed || !s.date || s.date >= today) return false;
        if (daysBack !== null && diffDays(s.date, today) > daysBack) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  /**
   * Formats minutes after midnight into HH:MM (24h).
   */
  function formatClock(totalMinutes) {
    const clamped = Math.min(23 * 60 + 55, Math.max(0, Math.round(totalMinutes)));
    const h = Math.floor(clamped / 60);
    const m = clamped % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /**
   * Assigns non-overlapping start/end time windows per day (starting 09:00 with 10m breaks).
   */
  function assignNonOverlappingSlots(sessions) {
    const byDate = {};
    sessions.forEach((s) => {
      if (!byDate[s.date]) byDate[s.date] = [];
      byDate[s.date].push(s);
    });

    Object.keys(byDate).forEach((iso) => {
      let cursor = 9 * 60; // 09:00 default start
      byDate[iso].forEach((s) => {
        const dur = Math.max(15, Number(s.durationMinutes) || 45);
        s.timeSlot = `${formatClock(cursor)}–${formatClock(cursor + dur)}`;
        cursor += dur + 10; // 10-minute breather prevents overlapping sessions
      });
    });

    return sessions;
  }

  /**
   * Maps subjectId -> { avg, lowCount, hasLow } from state.topics.
   */
  function getConfidenceMap(state) {
    const bySubj = {};
    (state.topics || []).forEach((t) => {
      if (!bySubj[t.subjectId]) bySubj[t.subjectId] = [];
      bySubj[t.subjectId].push(Number(t.confidence) || 3);
    });
    const out = {};
    Object.keys(bySubj).forEach((sid) => {
      const list = bySubj[sid];
      const avg = list.reduce((a, b) => a + b, 0) / list.length;
      out[sid] = {
        avg,
        lowCount: list.filter((v) => v <= 2).length,
        hasLow: list.some((v) => v <= 2),
      };
    });
    return out;
  }

  function buildPlanCore(state, weekStartISO, options) {
    const opts = options || {};
    const keepCompleted = opts.keepCompleted !== false;
    const includeMissed = opts.includeMissed !== false;
    const includeReviews = opts.includeReviews !== false;
    const today = todayISO();
    const weekDates = getWeekDates(weekStartISO);
    const weekSet = new Set(weekDates);

    const availableDaySet = new Set(
      state.preferences.availableDays && state.preferences.availableDays.length
        ? state.preferences.availableDays
        : [1, 2, 3, 4, 5]
    );
    const dailyBudget = Math.max(30, Number(state.preferences.dailyMinutes) || 120);
    const blockSize = Math.min(90, Math.max(25, Number(state.preferences.sessionLengthMinutes) || 45));

    const eligibleDays = weekDates.filter((iso) => {
      const d = parseISODate(iso);
      if (!d || !availableDaySet.has(d.getDay())) return false;
      return iso >= today;
    });

    if (eligibleDays.length === 0) {
      return {
        sessions: [],
        keptSessions: [],
        missedCarriedIds: [],
        changes: [],
        error:
          weekDates[6] < today
            ? 'Cannot generate a revised plan for a past week. Choose the current week or an upcoming week.'
            : 'No available study days remain in this week. Enable more study days or pick next week.',
      };
    }

    const remainingCapacity = {};
    eligibleDays.forEach((iso) => {
      remainingCapacity[iso] = dailyBudget;
    });

    const keptSessions = (state.sessions || []).filter((s) => weekSet.has(s.date) && keepCompleted && s.completed);
    keptSessions.forEach((s) => {
      if (remainingCapacity[s.date] !== undefined) {
        remainingCapacity[s.date] = Math.max(0, remainingCapacity[s.date] - (Number(s.durationMinutes) || 0));
      }
    });

    const upcomingExams = (state.exams || [])
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));

    const earliestExamBySubject = {};
    upcomingExams.forEach((exam) => {
      if (!earliestExamBySubject[exam.subjectId]) earliestExamBySubject[exam.subjectId] = exam;
    });

    const confMap = getConfidenceMap(state);
    const missedSessions = includeMissed ? getMissedSessions(state, { daysBack: 14 }) : [];
    const queue = [];

    // 1. Carry forward unfinished/missed sessions first so nothing slips through the cracks
    missedSessions.forEach((ms) => {
      const conf = confMap[ms.subjectId];
      const confBoost = conf && conf.hasLow ? 25 : 0;
      const reasonParts = [`Missed on ${formatShortDate(ms.date)}`];
      if (confBoost) reasonParts.push('low confidence topic');
      queue.push({
        subjectId: ms.subjectId,
        taskId: ms.taskId || null,
        topicId: ms.topicId || null,
        topic: ms.topic,
        durationMinutes: Math.min(Math.max(25, Number(ms.durationMinutes) || blockSize), dailyBudget),
        score: 125 + confBoost,
        maxDate: earliestExamBySubject[ms.subjectId]?.date || null,
        reason: reasonParts.join(' · '),
        changeKind: 'rescheduled',
        originalId: ms.id,
        originalDate: ms.date,
      });
    });

    // 2. Due spaced-repetition topic reviews (within next 3 days)
    if (includeReviews) {
      const dueTopics = (state.topics || []).filter((t) => !t.nextReviewDate || t.nextReviewDate <= weekDates[6]);
      dueTopics
        .sort((a, b) => (a.confidence || 3) - (b.confidence || 3) || (a.nextReviewDate || '').localeCompare(b.nextReviewDate || ''))
        .slice(0, 6)
        .forEach((topic) => {
          const daysToReview = topic.nextReviewDate ? diffDays(today, topic.nextReviewDate) : 0;
          if (daysToReview > 4) return;
          const confVal = Number(topic.confidence) || 3;
          const confBoost = confVal <= 2 ? 32 : confVal === 3 ? 12 : 0;
          const reasons = [];
          if (daysToReview <= 0) reasons.push('Spaced review due');
          else reasons.push(`Review due ${formatShortDate(topic.nextReviewDate)}`);
          if (confVal <= 2) reasons.push(`low confidence (${confVal}/5)`);

          queue.push({
            subjectId: topic.subjectId,
            taskId: null,
            topicId: topic.id,
            topic: `Recall review: ${topic.title}`,
            durationMinutes: Math.min(30, dailyBudget),
            score: (daysToReview <= 0 ? 110 : 78) + confBoost,
            maxDate: earliestExamBySubject[topic.subjectId]?.date || null,
            reason: reasons.join(' · '),
            changeKind: 'review',
          });
        });
    }

    // 3. Pending tasks weighted by due date, priority, exam proximity, and subject confidence
    const coveredTaskIds = new Set(missedSessions.map((m) => m.taskId).filter(Boolean));
    const pendingTasks = (state.tasks || []).filter((t) => !t.completed && !coveredTaskIds.has(t.id));
    pendingTasks.forEach((task) => {
      const exam = earliestExamBySubject[task.subjectId];
      const daysToExam = exam ? diffDays(today, exam.date) : 999;
      const daysToDue = task.dueDate ? diffDays(today, task.dueDate) : 30;
      const conf = confMap[task.subjectId];
      const reasons = [];

      let score = priorityRank(task.priority) * 20;
      if (daysToDue < 0) {
        score += 65;
        reasons.push('Overdue task');
      } else if (daysToDue <= 2) {
        score += 45;
        reasons.push('Due very soon');
      } else if (daysToDue <= 7) {
        score += 28;
        reasons.push('Due this week');
      } else {
        reasons.push('Upcoming task');
      }

      if (daysToExam <= 7) {
        score += 55;
        reasons.push(`${exam.title} in ${daysToExam === 0 ? 'today' : `${daysToExam}d`}`);
      } else if (daysToExam <= 14) {
        score += 35;
        reasons.push(`Supports ${exam.title}`);
      }

      if (conf && conf.hasLow) {
        score += 24;
        reasons.push(`Low subject confidence (${conf.avg.toFixed(1)}/5)`);
      }

      const totalMinutes = Math.max(20, Number(task.estimatedMinutes) || blockSize);
      const chunks = totalMinutes > blockSize * 1.4 ? Math.ceil(totalMinutes / blockSize) : 1;
      const perChunk = Math.max(20, Math.round(totalMinutes / chunks / 5) * 5);

      for (let i = 0; i < chunks; i++) {
        const partLabel = chunks > 1 ? ` (Part ${i + 1}/${chunks})` : '';
        queue.push({
          subjectId: task.subjectId,
          taskId: task.id,
          topicId: null,
          topic: `${task.title}${partLabel}`,
          durationMinutes: Math.min(perChunk, dailyBudget),
          score: score - i * 3,
          maxDate: exam ? exam.date : null,
          reason: reasons.slice(0, 2).join(' · '),
          changeKind: 'scheduled',
        });
      }
    });

    // 4. Dedicated exam-revision sessions, earlier exams + low confidence prioritized
    upcomingExams.forEach((exam, idx) => {
      const daysAway = diffDays(today, exam.date);
      const conf = confMap[exam.subjectId];
      const confBoost = conf && conf.hasLow ? 28 : 0;
      const urgencyScore = Math.max(30, 140 - daysAway * 4 - idx * 8) + confBoost;
      const sessionCount = daysAway <= 7 ? (conf && conf.hasLow ? 3 : 2) : daysAway <= 14 ? 2 : 1;

      const labels = [
        'Exam prep: Key concepts review',
        'Exam prep: Past papers & practice',
        'Exam prep: Active recall & summary',
      ];

      for (let i = 0; i < sessionCount; i++) {
        const reasons = [daysAway === 0 ? 'Exam today' : `Exam in ${daysAway}d`];
        if (conf && conf.hasLow) reasons.push('boosted for low confidence');
        queue.push({
          subjectId: exam.subjectId,
          taskId: null,
          topicId: null,
          topic: `${labels[i % labels.length]} (${exam.title})`,
          durationMinutes: Math.min(blockSize, dailyBudget),
          score: urgencyScore - i * 6,
          maxDate: exam.date,
          reason: reasons.join(' · '),
          changeKind: 'exam',
        });
      }
    });

    queue.sort((a, b) => b.score - a.score);

    const newSessions = [];
    const missedCarriedIds = [];
    const changes = [];
    const subjectDayCounts = {};

    function chooseDay(item) {
      let candidates = eligibleDays.filter((iso) => {
        if (item.maxDate && iso > item.maxDate) return false;
        return remainingCapacity[iso] >= Math.min(item.durationMinutes, 25);
      });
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

      const sess = {
        id: uid('sess'),
        subjectId: item.subjectId,
        taskId: item.taskId,
        topicId: item.topicId || null,
        topic: item.topic,
        date: targetDay,
        durationMinutes: allocated,
        completed: false,
        source: 'suggested',
        reason: item.reason,
        isSample: false,
      };
      newSessions.push(sess);

      if (item.changeKind === 'rescheduled' && item.originalId) {
        missedCarriedIds.push(item.originalId);
        changes.push({
          type: 'rescheduled',
          sessionId: sess.id,
          topic: item.topic,
          subjectId: item.subjectId,
          fromDate: item.originalDate,
          toDate: targetDay,
          durationMinutes: allocated,
          reason: item.reason,
        });
      } else if (item.changeKind === 'review') {
        changes.push({
          type: 'added-review',
          sessionId: sess.id,
          topic: item.topic,
          subjectId: item.subjectId,
          toDate: targetDay,
          durationMinutes: allocated,
          reason: item.reason,
        });
      } else {
        changes.push({
          type: item.changeKind === 'exam' ? 'prioritized-exam' : 'scheduled',
          sessionId: sess.id,
          topic: item.topic,
          subjectId: item.subjectId,
          toDate: targetDay,
          durationMinutes: allocated,
          reason: item.reason,
        });
      }
    }

    // Assign non-overlapping clock slots across the entire week (preserving kept completed sessions)
    const combinedWeek = keptSessions.concat(newSessions).sort((a, b) => a.date.localeCompare(b.date));
    assignNonOverlappingSlots(combinedWeek);
    newSessions.sort((a, b) => a.date.localeCompare(b.date));

    // Sync exact assigned timeSlot onto every change entry (immune to sorting!)
    const slotById = {};
    newSessions.forEach((s) => {
      slotById[s.id] = s.timeSlot || '';
    });
    changes.forEach((ch) => {
      ch.timeSlot = slotById[ch.sessionId] || '';
    });
    changes.sort((a, b) => a.toDate.localeCompare(b.toDate) || (a.timeSlot || '').localeCompare(b.timeSlot || ''));

    const existingWeekIncomplete = (state.sessions || []).filter((s) => weekSet.has(s.date) && !s.completed);

    return {
      sessions: newSessions,
      keptSessions,
      keptCount: keptSessions.length,
      missedCarriedIds,
      changes,
      existingWeekIncompleteCount: existingWeekIncomplete.length,
      dailyBudget,
      unscheduledCount: Math.max(0, queue.length - newSessions.length),
      error: null,
    };
  }

  function generateWeeklyPlan(state, weekStartISO, options) {
    return buildPlanCore(state, weekStartISO, Object.assign({ includeMissed: false }, options));
  }

  function generateAdaptivePlan(state, weekStartISO) {
    return buildPlanCore(state, weekStartISO, {
      keepCompleted: true,
      includeMissed: true,
      includeReviews: true,
    });
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.planner = {
    getMissedSessions,
    assignNonOverlappingSlots,
    getConfidenceMap,
    generateWeeklyPlan,
    generateAdaptivePlan,
  };
})(window);
