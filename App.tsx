import { SpacedRepetitionItem, UserStats, DailyStat } from "../types";

export function initSRItem(questionId: string, subjectId: string): SpacedRepetitionItem {
  return {
    questionId,
    subjectId,
    nextReviewDate: new Date().toISOString(), // Due immediately when generated
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    history: []
  };
}

export function updateSRItem(
  item: SpacedRepetitionItem,
  isCorrect: boolean
): SpacedRepetitionItem {
  const updated = { ...item };
  const nowStr = new Date().toISOString();

  if (isCorrect) {
    if (updated.repetitions === 0) {
      updated.intervalDays = 1; // 1 day interval
    } else if (updated.repetitions === 1) {
      updated.intervalDays = 3; // 3 days interval
    } else {
      updated.intervalDays = Math.min(365, Math.ceil(updated.intervalDays * updated.easeFactor));
    }
    updated.repetitions += 1;
    // Boost ease factor slightly for correct answers
    updated.easeFactor = Math.min(3.0, Number((updated.easeFactor + 0.1).toFixed(2)));
  } else {
    // Incorrect answer resets interval to 1 day
    updated.intervalDays = 1;
    updated.repetitions = 0;
    // Penalize ease factor
    updated.easeFactor = Math.max(1.3, Number((updated.easeFactor - 0.2).toFixed(2)));
  }

  // Calculate next review timestamp
  const nextReviewMs = Date.now() + updated.intervalDays * 24 * 60 * 60 * 1000;
  updated.nextReviewDate = new Date(nextReviewMs).toISOString();

  // Keep a clean history of last 10 reviews
  updated.history = [
    {
      date: nowStr,
      isCorrect,
      intervalDays: updated.intervalDays
    },
    ...updated.history
  ].slice(0, 10);

  return updated;
}

export function isDue(item: SpacedRepetitionItem): boolean {
  return new Date(item.nextReviewDate).getTime() <= Date.now();
}

/**
 * Updates streak and general study statistics on answer submission.
 */
export function updateUserStatsOnAnswer(
  currentStats: UserStats,
  isCorrect: boolean
): UserStats {
  const stats = { ...currentStats };
  const todayKey = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

  stats.totalAnswered += 1;
  if (isCorrect) {
    stats.totalCorrect += 1;
  }

  // Record daily history item
  if (!stats.dailyHistory[todayKey]) {
    stats.dailyHistory[todayKey] = {
      date: todayKey,
      answeredCount: 0,
      correctCount: 0
    };
  }
  stats.dailyHistory[todayKey].answeredCount += 1;
  if (isCorrect) {
    stats.dailyHistory[todayKey].correctCount += 1;
  }

  // Update study date and streak
  const lastDate = stats.lastStudyDate;
  if (lastDate !== todayKey) {
    if (lastDate === null) {
      stats.currentStreak = 1;
    } else {
      // Check if last study was exactly yesterday
      const lastStudyMs = new Date(lastDate).getTime();
      const todayMs = new Date(todayKey).getTime();
      const diffDays = Math.round((todayMs - lastStudyMs) / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        stats.currentStreak += 1;
      } else if (diffDays > 1) {
        stats.currentStreak = 1; // Streak broken
      }
      // If diffDays is 0 (same day), keep streak unchanged
    }
    stats.lastStudyDate = todayKey;
  }

  return stats;
}

export function createDefaultStats(): UserStats {
  return {
    totalAnswered: 0,
    totalCorrect: 0,
    currentStreak: 0,
    lastStudyDate: null,
    dailyHistory: {}
  };
}
