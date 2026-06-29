export interface UserProfile {
  id: string; // matches username
  username: string;
  createdAt: number;
  executionScore: number; // 0-100
  goalHealthScore?: number; // 0-100
  momentumScore?: number; // 0-100
  focusTimeMinutes: number;
  completedTasksCount: number;
  pastData: PastCategoryPerformance[];
  
  // New Authentication & Preferences
  sessionToken?: string | null;
  themePreference?: 'light' | 'dark';
  
  // AI Memory & Personalization
  aiMemory?: {
    preferredWorkHours?: string;
    avgExecutionTime?: number; // in minutes per subtask
    productivityTrends?: string;
    favoriteResourceTypes?: string[];
    focusSettings?: {
      scenicBackground: string;
      musicPreference: string;
      pomodoroMinutes: number;
    };
  };
  
  // Productivity heatmap data (date format: YYYY-MM-DD -> count of completed subtasks)
  completedDates?: { [dateStr: string]: number };
}

export interface PastCategoryPerformance {
  category: string; // e.g. "Coding", "Writing", "Research", "Design", "General"
  avgActualVsEstimatedRatio: number; // e.g. 1.3 means user takes 30% longer than estimated
  totalHoursSpent: number;
  completedTasks: number;
}

export interface SubTask {
  id: string;
  name: string;
  description?: string;
  estimatedMinutes: number;
  completed: boolean;
  completedAt?: number;
  timeSpentMinutes?: number;
  calendarAdded?: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: string; // "Coding", "Writing", "Research", "Design", "General"
  priority: 'low' | 'high' | 'red-alert';
  deadline: string; // ISO String or date
  createdAt: number;
  estimatedHours: number;
  status: 'pending' | 'in-progress' | 'completed' | 'failed';
  subtasks: SubTask[];
  
  // AI-generated planning details
  aiPlanGenerated?: boolean;
  criticReview?: {
    canFinish: boolean;
    probability: number; // percentage
    reasons: string[];
    alternatives: string;
  };
  resources?: {
    title: string;
    url: string;
    snippet: string;
  }[];
  
  // Replanning indicator
  replannedCount?: number;
  lastReplannedAt?: number;
  
  // User/Owner & Collaborators
  ownerId: string;
  collaborators?: string[]; // array of usernames
  
  // Active execution comparison data
  collabSession?: {
    isActive: boolean;
    startedAt?: number;
    userProgress: {
      [username: string]: {
        completedSubtasks: number;
        focusTimeSeconds: number;
        lastActiveAt: number;
        isFinished: boolean;
      };
    };
  };
  scheduledForToday?: boolean;
  calendarAdded?: boolean;
}

export interface MultiTaskPlan {
  id: string;
  taskIds: string[];
  plannedDays: number;
  startDate: string;
  endDate: string;
  segments: {
    timeSlot: string; // e.g. "Day 1 - Morning", "Day 1 - Afternoon"
    taskId: string;
    taskTitle: string;
    subtaskName: string;
    estimatedMinutes: number;
    allocatedHours: number;
  }[];
  notes?: string;
  createdAt: number;
}
