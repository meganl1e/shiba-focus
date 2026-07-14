// Shared types for the Shiba Focus Companion app.

/** Which face the Shiba is showing. Drives sprite selection + animation. */
export type Expression =
  | "idle"
  | "focused"
  | "happy"
  | "celebrating"
  | "sleepy";

/** Which coat color the Shiba is wearing (picked on the main page, persisted). */
export type Coat = "red" | "cream" | "black";

/** Which alarm sound plays when a Pomodoro session ends. */
export type AlarmSound = "chime" | "bell" | "pluck" | "soft";

/** App color theme (rainbow order: rose → peach → butter → sage → sky → lavender). */
export type Theme = "rose" | "peach" | "butter" | "sage" | "sky" | "lavender";

/** Things that happen in the app that the Shiba reacts to. */
export type CompanionEvent =
  | "greeting"
  | "session_start"
  | "session_complete"
  | "break_end"
  | "break_start"
  | "task_added"
  | "task_completed"
  | "all_tasks_done"
  | "idle_nudge"
  | "pet";

/** A checkable step nested under a task. */
export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

/** A single to-do item. */
export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  completedAt?: number;
  /** Starred tasks are visually highlighted. */
  starred?: boolean;
  /** Free-text note for extra context. */
  notes?: string;
  /** Checkable breakdown of the task into steps. */
  subtasks?: Subtask[];
}

/** Light, non-sensitive context sent to the companion so its line fits the moment. */
export interface CompanionContext {
  completedSessions?: number;
  tasksRemaining?: number;
  tasksCompleted?: number;
  taskTitle?: string;
  timeOfDay?: "morning" | "afternoon" | "evening" | "night";
  sessionMinutes?: number;
}

/** Request body for POST /api/companion. */
export interface CompanionRequest {
  event: CompanionEvent;
  context?: CompanionContext;
}

/** Response from POST /api/companion. */
export interface CompanionResponse {
  message: string;
  expression: Expression;
}
