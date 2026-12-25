/**
 * StudySprint — Spaced Repetition & Subject Confidence Engine
 *
 * Uses a calm, transparent Easy / Okay / Hard recall algorithm inspired by SM-2:
 *   - Hard: next review in 1 day (resets repetition streak gently)
 *   - Okay: grows interval steadily (1 -> 3 -> 6 -> 12 -> 21 -> 30+ days)
 *   - Easy: grows interval faster (3 -> 7 -> 14 -> 24 -> 35+ days)
 */
(function (global) {
  'use strict';

  const { todayISO, addDaysISO, diffDays, uid } = global.StudySprint.utils;

  const CONFIDENCE_LEVELS = [
    { value: 1, label: 'Needs work', short: 'Very low', color: '#a8532a', bg: '#fdf2eb' },
    { value: 2, label: 'Still shaky', short: 'Low', color: '#9a6021', bg: '#fcf5eb' },
    { value: 3, label: 'Getting there', short: 'Moderate', color: '#2b6f6a', bg: '#e9f4f2' },
    { value: 4, label: 'Confident', short: 'Good', color: '#247353', bg: '#e6f5ec' },
    { value: 5, label: 'Solid grasp', short: 'Strong', color: '#145338', bg: '#d7f0e2' },
  ];

  function getConfidenceMeta(value) {
    const num = Math.min(5, Math.max(1, Math.round(Number(value) || 3)));
    return CONFIDENCE_LEVELS[num - 1];
  }

  function calculateNextReview(topic, rating, baseDateISO) {
    const baseDate = baseDateISO || todayISO();
    const prevInterval = Math.max(0, Number(topic.intervalDays) || 0);
    const prevReps = Math.max(0, Number(topic.repetitionCount) || 0);

    let nextInterval = 1;
    let nextReps = prevReps;
    let confidenceDelta = 0;

    if (rating === 'hard') {
      nextInterval = 1;
      nextReps = 0;
      confidenceDelta = -1;
    } else if (rating === 'okay') {
      if (prevInterval <= 0) nextInterval = 2;
      else if (prevInterval === 1) nextInterval = 3;
      else nextInterval = Math.min(45, Math.round(prevInterval * 1.6));
      nextReps = prevReps + 1;
      confidenceDelta = prevReps >= 1 ? 0 : 1;
    } else {
      // easy
      if (prevInterval <= 0) nextInterval = 4;
      else if (prevInterval <= 2) nextInterval = 6;
      else nextInterval = Math.min(60, Math.round(prevInterval * 2.2));
      nextReps = prevReps + 1;
      confidenceDelta = 1;
    }

    const nextReviewDate = addDaysISO(baseDate, nextInterval);
    const updatedConfidence = Math.min(5, Math.max(1, (Number(topic.confidence) || 3) + confidenceDelta));

    return {
      prevIntervalDays: prevInterval,
      nextIntervalDays: nextInterval,
      nextReviewDate,
      nextRepetitionCount: nextReps,
      updatedConfidence,
    };
  }

  function applyReview(state, topicId, rating) {
    const topic = (state.topics || []).find((t) => t.id === topicId);
    if (!topic) return null;
    if (rating !== 'hard' && rating !== 'okay' && rating !== 'easy') return null;

    const today = todayISO();
    const calc = calculateNextReview(topic, rating, today);

    topic.intervalDays = calc.nextIntervalDays;
    topic.repetitionCount = calc.nextRepetitionCount;
    topic.lastReviewedAt = today;
    topic.nextReviewDate = calc.nextReviewDate;
    topic.lastRating = rating;
    topic.confidence = calc.updatedConfidence;
    topic.isSample = false;

    const historyEntry = {
      id: uid('rev'),
      topicId: topic.id,
      topicTitle: topic.title,
      subjectId: topic.subjectId,
      date: today,
      rating,
      prevIntervalDays: calc.prevIntervalDays,
      nextIntervalDays: calc.nextIntervalDays,
      nextReviewDate: calc.nextReviewDate,
      isSample: false,
    };

    state.reviewHistory = Array.isArray(state.reviewHistory) ? state.reviewHistory : [];
    state.reviewHistory.unshift(historyEntry);

    return { topic, entry: historyEntry, calc };
  }

  function getDueStatus(topic, todayOverride) {
    const today = todayOverride || todayISO();
    if (!topic.nextReviewDate) return { kind: 'due', daysDiff: 0, label: 'Ready to review' };
    const d = diffDays(today, topic.nextReviewDate);
    if (d < 0) return { kind: 'overdue', daysDiff: d, label: `${Math.abs(d)}d past target` };
    if (d === 0) return { kind: 'due', daysDiff: 0, label: 'Due today' };
    if (d === 1) return { kind: 'upcoming', daysDiff: 1, label: 'Tomorrow' };
    if (d <= 7) return { kind: 'upcoming', daysDiff: d, label: `In ${d} days` };
    return { kind: 'later', daysDiff: d, label: `In ${d} days` };
  }

  function getSubjectConfidenceSummary(state, subjectId) {
    const topics = (state.topics || []).filter((t) => t.subjectId === subjectId);
    if (topics.length === 0) {
      return { count: 0, avg: null, lowCount: 0, meta: null };
    }
    const sum = topics.reduce((acc, t) => acc + (Number(t.confidence) || 3), 0);
    const avg = sum / topics.length;
    const lowCount = topics.filter((t) => (Number(t.confidence) || 3) <= 2).length;
    return {
      count: topics.length,
      avg: Math.round(avg * 10) / 10,
      lowCount,
      meta: getConfidenceMeta(avg),
    };
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.sr = {
    CONFIDENCE_LEVELS,
    getConfidenceMeta,
    calculateNextReview,
    applyReview,
    getDueStatus,
    getSubjectConfidenceSummary,
  };
})(window);
