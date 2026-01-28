/**
 * TypeScript types for the Breakdown database schema
 * These types match the Supabase/PostgreSQL tables defined in supabase/migrations/
 */

// ============================================================================
// Enum Types
// ============================================================================

export type GoalHorizon = 'daily' | 'weekly' | 'monthly' | 'quarterly';

export type GoalStatus = 'active' | 'completed' | 'dropped';

export type BreakdownStatus = 'pending' | 'breaking_down' | 'ready' | 'failed';

export type KanbanStatus = 'todo' | 'about_to_do' | 'doing' | 'almost_done' | 'completed';

export type PhaseStatus = 'pending' | 'in_progress' | 'completed';

export type TaskStatus = 'pending' | 'completed';

export type EnergyLevel = 'low' | 'medium' | 'high';

export type RecommendationStatus = 'pending' | 'accepted' | 'dismissed' | 'hidden';

export type RecurrenceType = 'daily' | 'weekly' | 'monthly';

// ============================================================================
// Table Types
// ============================================================================

/**
 * Goal - Hierarchical goals with horizon levels (quarterly > monthly > weekly > daily)
 */
export interface Goal {
  id: string;
  user_id: string;
  parent_goal_id: string | null;
  title: string;
  horizon: GoalHorizon;
  deadline: string | null;
  confidence_level: string | null;
  context: string | null;
  status: GoalStatus;
  breakdown_status: BreakdownStatus;
  is_ai_generated: boolean;
  recurring_template_id: string | null;
  instance_date: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * ActionPlan - AI-generated action plans for daily goals
 * One action plan per daily goal (unique constraint on goal_id)
 */
export interface ActionPlan {
  id: string;
  goal_id: string;
  objective: string;
  done_when: string[];
  constraints: string[];
  risks: string[];
  kanban_status: KanbanStatus;
  kanban_color: string | null;
  ai_context: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

/**
 * Phase - Groups of tasks within an action plan
 */
export interface Phase {
  id: string;
  action_plan_id: string;
  title: string;
  sort_order: number;
  status: PhaseStatus;
  created_at: string;
}

/**
 * Task - Individual action items within a phase
 * Time-boxed between 5-45 minutes
 */
export interface Task {
  id: string;
  phase_id: string;
  title: string;
  estimated_minutes: number;
  energy_required: EnergyLevel;
  status: TaskStatus;
  kanban_status: KanbanStatus;
  sort_order: number;
  due_date: string | null;
  created_at: string;
  completed_at: string | null;
}

/**
 * DailyState - User's energy level for a specific day
 */
export interface DailyState {
  id: string;
  user_id: string;
  date: string;
  energy_level: EnergyLevel;
  created_at: string;
}

/**
 * DailyRecommendation - AI-generated recommendations for action plans to work on
 */
export interface DailyRecommendation {
  id: string;
  user_id: string;
  date: string;
  action_plan_id: string;
  reason: string;
  priority: number;
  status: RecommendationStatus;
  created_at: string;
}

/**
 * Reflection - Weekly reflection with user notes and AI insights
 */
export interface Reflection {
  id: string;
  user_id: string;
  week_start: string;
  summary: string | null;
  biggest_win: string | null;
  biggest_blocker: string | null;
  next_week_focus: string | null;
  ai_insights: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

/**
 * RecurringGoalTemplate - Template for repeatable goals
 * Stores recurrence pattern and links to template goal for cloning
 */
export interface RecurringGoalTemplate {
  id: string;
  user_id: string;
  title: string;
  context: string | null;
  recurrence_type: RecurrenceType;
  days_of_week: number[] | null;   // For weekly: [1,3,5] = Mon,Wed,Fri (1=Mon, 7=Sun)
  days_of_month: number[] | null;  // For monthly: [1,15] = 1st and 15th
  template_goal_id: string | null;
  breakdown_status: BreakdownStatus;
  is_active: boolean;
  last_instance_date: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// Insert Types (for creating new records)
// ============================================================================

export type GoalInsert = Omit<Goal, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type ActionPlanInsert = Omit<ActionPlan, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type PhaseInsert = Omit<Phase, 'id' | 'created_at'> & {
  id?: string;
  created_at?: string;
};

export type TaskInsert = Omit<Task, 'id' | 'created_at' | 'completed_at'> & {
  id?: string;
  created_at?: string;
  completed_at?: string | null;
  due_date?: string | null;
};

export type DailyStateInsert = Omit<DailyState, 'id' | 'created_at'> & {
  id?: string;
  created_at?: string;
};

export type DailyRecommendationInsert = Omit<DailyRecommendation, 'id' | 'created_at'> & {
  id?: string;
  created_at?: string;
};

export type ReflectionInsert = Omit<Reflection, 'id' | 'created_at' | 'updated_at'> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type RecurringGoalTemplateInsert = Omit<RecurringGoalTemplate, 'id' | 'created_at' | 'updated_at' | 'last_instance_date'> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
  last_instance_date?: string | null;
};

// ============================================================================
// Update Types (for updating existing records)
// ============================================================================

export type GoalUpdate = Partial<Omit<Goal, 'id' | 'user_id' | 'created_at'>>;

export type ActionPlanUpdate = Partial<Omit<ActionPlan, 'id' | 'goal_id' | 'created_at'>>;

export type PhaseUpdate = Partial<Omit<Phase, 'id' | 'action_plan_id' | 'created_at'>>;

export type TaskUpdate = Partial<Omit<Task, 'id' | 'phase_id' | 'created_at'>>;

export type DailyStateUpdate = Partial<Omit<DailyState, 'id' | 'user_id' | 'date' | 'created_at'>>;

export type DailyRecommendationUpdate = Partial<Omit<DailyRecommendation, 'id' | 'user_id' | 'date' | 'action_plan_id' | 'created_at'>>;

export type ReflectionUpdate = Partial<Omit<Reflection, 'id' | 'user_id' | 'week_start' | 'created_at'>>;

export type RecurringGoalTemplateUpdate = Partial<Omit<RecurringGoalTemplate, 'id' | 'user_id' | 'created_at'>>;

// ============================================================================
// Extended Types (with relations)
// ============================================================================

/**
 * ActionPlan with related phases and tasks
 */
export interface ActionPlanWithDetails extends ActionPlan {
  goal: Goal;
  phases: PhaseWithTasks[];
}

/**
 * Phase with related tasks
 */
export interface PhaseWithTasks extends Phase {
  tasks: Task[];
}

/**
 * Goal with parent and children
 */
export interface GoalWithHierarchy extends Goal {
  parent_goal: Goal | null;
  children: Goal[];
}

/**
 * DailyRecommendation with related action plan
 */
export interface DailyRecommendationWithPlan extends DailyRecommendation {
  action_plan: ActionPlan;
}

/**
 * RecurringGoalTemplate with template goal and action plan details
 */
export interface RecurringGoalTemplateWithDetails extends RecurringGoalTemplate {
  template_goal: Goal | null;
  template_action_plan: ActionPlanWithDetails | null;
}
