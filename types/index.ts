// Shared types for the Shiba Focus Companion app.

/** Which face the Shiba is showing. Drives sprite selection + animation. */
export type Expression =
  | "idle"
  | "focused"
  | "happy"
  | "celebrating"
  | "sleepy";

/** Which coat color the Shiba is wearing (picked on the main page, persisted). */
export type Coat = "red" | "cream" | "blacktan";

/** Things that happen in the app that the Shiba reacts to. */
export type CompanionEvent =
  | "greeting"
  | "session_start"
  | "session_complete"
  | "break_start"
  | "task_added"
  | "task_completed"
  | "all_tasks_done"
  | "idle_nudge"
  | "pet";

/** A single to-do item. */
export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  /** Starred tasks pin to the top of the active list. */
  starred?: boolean;
}

/** Light, non-sensitive context sent to the companion so its line fits the moment. */
export interface CompanionContext {
  completedSessions?: number;
  tasksRemaining?: number;
  tasksCompleted?: number;
  taskTitle?: string;
  timeOfDay?: "morning" | "afternoon" | "evening" | "night";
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
