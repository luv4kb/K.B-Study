export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface SourceMaterial {
  id: string;
  name: string;
  type: 'pdf' | 'text';
  contentSummary: string;
  addedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  description: string;
  sourceId: string;
  topics: string[];
  group?: string;
}

export interface MCQuestion {
  id: string;
  subjectId: string;
  question: string;
  options: string[]; // Usually 4 options
  correctIndex: number; // 0-3
  explanation: string;
  difficulty: Difficulty;
  concept: string; // The specific concept tested
}

export interface SpacedRepetitionItem {
  questionId: string;
  subjectId: string;
  nextReviewDate: string; // ISO String
  intervalDays: number; // Days until next review
  easeFactor: number; // SM-2 ease factor, defaults to 2.5
  repetitions: number; // Number of consecutive correct reviews
  history: {
    date: string;
    isCorrect: boolean;
    intervalDays: number;
  }[];
}

export interface StudySession {
  id: string;
  subjectId: string;
  questionIds: string[];
  currentIdx: number;
  responses: Record<string, {
    selectedIdx: number;
    isCorrect: boolean;
    answeredAt: string;
  }>;
  difficulty: Difficulty;
  isFinished: boolean;
}

export interface DailyStat {
  date: string; // YYYY-MM-DD
  answeredCount: number;
  correctCount: number;
}

export interface UserStats {
  totalAnswered: number;
  totalCorrect: number;
  currentStreak: number;
  lastStudyDate: string | null; // YYYY-MM-DD
  dailyHistory: Record<string, DailyStat>; // Keyed by YYYY-MM-DD
}
