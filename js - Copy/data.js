/**
 * StudySprint — Data Schema Constants & Realistic First-Launch Sample Data
 * Sample dates are generated relative to today so demos always look fresh.
 */
(function (global) {
  'use strict';

  const { todayISO, addDaysISO, startOfWeekISO } = global.StudySprint.utils;

  const SUBJECT_COLORS = [
    { name: 'Forest Green', hex: '#1b5e43' },
    { name: 'Fresh Mint', hex: '#2e8b69' },
    { name: 'Teal Sage', hex: '#1f7a7a' },
    { name: 'Soft Pine', hex: '#3e6f56' },
    { name: 'Moss Olive', hex: '#5b7c3e' },
    { name: 'Slate Mint', hex: '#416f7c' },
  ];

  function createEmptyState() {
    return {
      schemaVersion: 1,
      hasSampleData: false,
      sampleBannerDismissed: false,
      profile: {
        name: 'Student',
        course: '',
        term: '',
      },
      preferences: {
        availableDays: [1, 2, 3, 4, 5], // Mon–Fri
        dailyMinutes: 120,
        sessionLengthMinutes: 45,
        weeklyGoalHours: 10,
      },
      subjects: [],
      tasks: [],
      exams: [],
      sessions: [],
    };
  }

  function createSampleState() {
    const today = todayISO();
    const thisWeekStart = startOfWeekISO(today);
    const lastWeekStart = addDaysISO(thisWeekStart, -7);

    const subjects = [
      {
        id: 'subj_cs201',
        name: 'Data Structures',
        code: 'CS 201',
        color: '#1b5e43',
        isSample: true,
      },
      {
        id: 'subj_se301',
        name: 'Software Engineering',
        code: 'SE 301',
        color: '#2e8b69',
        isSample: true,
      },
      {
        id: 'subj_math204',
        name: 'Linear Algebra',
        code: 'MATH 204',
        color: '#1f7a7a',
        isSample: true,
      },
      {
        id: 'subj_comm110',
        name: 'Technical Writing',
        code: 'COMM 110',
        color: '#5b7c3e',
        isSample: true,
      },
    ];

    const tasks = [
      {
        id: 'task_1',
        title: 'Revise binary search trees & balancing',
        subjectId: 'subj_cs201',
        dueDate: addDaysISO(today, 1),
        estimatedMinutes: 60,
        priority: 'high',
        completed: false,
        notes: 'Focus on rotations and traversal time complexity.',
        createdAt: addDaysISO(today, -4),
        isSample: true,
      },
      {
        id: 'task_2',
        title: 'Complete graph BFS/DFS worksheet',
        subjectId: 'subj_cs201',
        dueDate: addDaysISO(today, 3),
        estimatedMinutes: 45,
        priority: 'high',
        completed: false,
        notes: 'Problems 1–8 from tutorial sheet 5.',
        createdAt: addDaysISO(today, -3),
        isSample: true,
      },
      {
        id: 'task_3',
        title: 'Draft capstone architecture diagram',
        subjectId: 'subj_se301',
        dueDate: addDaysISO(today, -1), // Gentle overdue demo item
        estimatedMinutes: 50,
        priority: 'medium',
        completed: false,
        notes: 'Include modules for dashboard, tasks, planner, and progress.',
        createdAt: addDaysISO(today, -5),
        isSample: true,
      },
      {
        id: 'task_4',
        title: 'Practice eigenvalues problem set',
        subjectId: 'subj_math204',
        dueDate: addDaysISO(today, 5),
        estimatedMinutes: 60,
        priority: 'medium',
        completed: false,
        notes: 'Review characteristic polynomial shortcuts.',
        createdAt: addDaysISO(today, -2),
        isSample: true,
      },
      {
        id: 'task_5',
        title: 'Write unit-testing checklist summary',
        subjectId: 'subj_se301',
        dueDate: addDaysISO(today, 6),
        estimatedMinutes: 40,
        priority: 'low',
        completed: false,
        notes: 'One-page bullet summary for seminar discussion.',
        createdAt: addDaysISO(today, -2),
        isSample: true,
      },
      {
        id: 'task_6',
        title: 'Summarize Agile sprint ceremonies notes',
        subjectId: 'subj_se301',
        dueDate: addDaysISO(today, -2),
        estimatedMinutes: 45,
        priority: 'medium',
        completed: true,
        completedAt: addDaysISO(today, -2),
        notes: 'Completed flashcards for planning, review, and retro.',
        createdAt: addDaysISO(today, -7),
        isSample: true,
      },
      {
        id: 'task_7',
        title: 'Proofread capstone proposal draft',
        subjectId: 'subj_comm110',
        dueDate: addDaysISO(today, -3),
        estimatedMinutes: 35,
        priority: 'low',
        completed: true,
        completedAt: addDaysISO(today, -3),
        notes: 'Checked citations, headings, and concise phrasing.',
        createdAt: addDaysISO(today, -8),
        isSample: true,
      },
      {
        id: 'task_8',
        title: 'Matrix transformation quiz review',
        subjectId: 'subj_math204',
        dueDate: addDaysISO(today, -1),
        estimatedMinutes: 50,
        priority: 'high',
        completed: true,
        completedAt: addDaysISO(today, -1),
        notes: 'Reviewed determinant properties and inverse matrices.',
        createdAt: addDaysISO(today, -6),
        isSample: true,
      },
    ];

    const exams = [
      {
        id: 'exam_cs201_mid',
        title: 'Midterm Exam',
        subjectId: 'subj_cs201',
        date: addDaysISO(today, 6),
        notes: 'Covers arrays, linked lists, trees, heaps, and graph traversal.',
        isSample: true,
      },
      {
        id: 'exam_math204_quiz',
        title: 'Unit Test 2',
        subjectId: 'subj_math204',
        date: addDaysISO(today, 13),
        notes: 'Focus on vector spaces, orthogonality, and eigenvalues.',
        isSample: true,
      },
    ];

    // Seed sessions across last week (for Progress chart) and this week (for Dashboard)
    const sessions = [
      // Last week sessions
      {
        id: 'sess_prev_1',
        subjectId: 'subj_cs201',
        taskId: null,
        topic: 'Linked lists & stacks recap',
        date: addDaysISO(lastWeekStart, 0),
        durationMinutes: 60,
        completed: true,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_prev_2',
        subjectId: 'subj_se301',
        taskId: 'task_6',
        topic: 'Agile sprint ceremonies notes',
        date: addDaysISO(lastWeekStart, 1),
        durationMinutes: 45,
        completed: true,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_prev_3',
        subjectId: 'subj_math204',
        taskId: null,
        topic: 'Matrix multiplication practice',
        date: addDaysISO(lastWeekStart, 2),
        durationMinutes: 60,
        completed: true,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_prev_4',
        subjectId: 'subj_comm110',
        taskId: 'task_7',
        topic: 'Proofread capstone proposal draft',
        date: addDaysISO(lastWeekStart, 3),
        durationMinutes: 45,
        completed: true,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_prev_5',
        subjectId: 'subj_cs201',
        taskId: null,
        topic: 'Recursion drills & call stack',
        date: addDaysISO(lastWeekStart, 4),
        durationMinutes: 60,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
      // Current week sessions (anchored to today so "Today's sessions" always has items)
      {
        id: 'sess_cur_1',
        subjectId: 'subj_cs201',
        taskId: 'task_1',
        topic: 'Revise binary search trees & balancing',
        date: today,
        durationMinutes: 60,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_cur_2',
        subjectId: 'subj_se301',
        taskId: 'task_3',
        topic: 'Draft capstone architecture diagram',
        date: today,
        durationMinutes: 45,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_cur_3',
        subjectId: 'subj_math204',
        taskId: 'task_8',
        topic: 'Matrix transformation quiz review',
        date: addDaysISO(today, -1),
        durationMinutes: 50,
        completed: true,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_cur_4',
        subjectId: 'subj_cs201',
        taskId: 'task_2',
        topic: 'Complete graph BFS/DFS worksheet',
        date: addDaysISO(today, 1),
        durationMinutes: 45,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_cur_5',
        subjectId: 'subj_math204',
        taskId: 'task_4',
        topic: 'Practice eigenvalues problem set',
        date: addDaysISO(today, 2),
        durationMinutes: 60,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_cur_6',
        subjectId: 'subj_cs201',
        taskId: null,
        topic: 'Exam review: Midterm practice paper',
        date: addDaysISO(today, 3),
        durationMinutes: 60,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
      {
        id: 'sess_cur_7',
        subjectId: 'subj_se301',
        taskId: 'task_5',
        topic: 'Write unit-testing checklist summary',
        date: addDaysISO(today, 4),
        durationMinutes: 40,
        completed: false,
        source: 'suggested',
        isSample: true,
      },
    ];

    return {
      schemaVersion: 1,
      hasSampleData: true,
      sampleBannerDismissed: false,
      profile: {
        name: 'Avery',
        course: 'B.Sc. Computer Science',
        term: 'Semester 5',
      },
      preferences: {
        availableDays: [1, 2, 3, 4, 5, 6], // Mon–Sat
        dailyMinutes: 120,
        sessionLengthMinutes: 45,
        weeklyGoalHours: 10,
      },
      subjects,
      tasks,
      exams,
      sessions,
    };
  }

  global.StudySprint = global.StudySprint || {};
  global.StudySprint.data = {
    SUBJECT_COLORS,
    createEmptyState,
    createSampleState,
  };
})(window);
