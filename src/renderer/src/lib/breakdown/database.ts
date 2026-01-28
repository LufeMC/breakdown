/**
 * Database Operations for Cascade Breakdown
 * Handles saving sub-goals and action plans to Supabase.
 *
 * These functions are used by the breakdown orchestrator to persist
 * AI-generated goals and action plans to the database.
 *
 * IMPORTANT: These functions also update the Zustand stores to keep
 * the UI in sync with database changes (live updates).
 */

import { supabase } from '@renderer/lib/supabase'
import type {
  Goal,
  GoalInsert,
  GoalUpdate,
  ActionPlan,
  ActionPlanInsert,
  Phase,
  PhaseInsert,
  Task,
  TaskInsert,
  BreakdownStatus
} from '@renderer/types/database'
import type { ActionPlanResult } from './orchestrator'
import { useGoalsStore } from '@renderer/stores/useGoalsStore'

// ============================================================================
// Error Class
// ============================================================================

/**
 * Error thrown during database operations for breakdown
 */
export class BreakdownDatabaseError extends Error {
  constructor(
    message: string,
    public readonly operation: 'save_goals' | 'save_action_plan' | 'update_status',
    public readonly goalId?: string,
    public readonly cause?: unknown
  ) {
    super(message)
    this.name = 'BreakdownDatabaseError'
  }
}

// ============================================================================
// Goal Operations
// ============================================================================

/**
 * Save multiple sub-goals to the database.
 *
 * This function inserts AI-generated sub-goals with their parent_goal_id
 * and is_ai_generated flag set correctly.
 *
 * @param goals - Array of goal inserts to save
 * @returns The saved goals with their generated IDs
 * @throws BreakdownDatabaseError if the insert fails
 *
 * @example
 * ```typescript
 * const goalInserts = subGoalResults.map(sg =>
 *   subGoalToInsert(sg.suggestion, parentGoal, userId)
 * )
 * const savedGoals = await saveSubGoals(goalInserts)
 * ```
 */
export async function saveSubGoals(goals: GoalInsert[]): Promise<Goal[]> {
  if (goals.length === 0) {
    return []
  }

  // Ensure all goals have is_ai_generated = true
  const goalsWithFlag = goals.map((goal) => ({
    ...goal,
    is_ai_generated: true
  }))

  const { data, error } = await supabase.from('goals').insert(goalsWithFlag).select()

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to save sub-goals: ${error.message}`,
      'save_goals',
      goals[0]?.parent_goal_id ?? undefined,
      error
    )
  }

  if (!data || data.length !== goals.length) {
    throw new BreakdownDatabaseError(
      `Expected ${goals.length} goals to be saved, but got ${data?.length ?? 0}`,
      'save_goals',
      goals[0]?.parent_goal_id ?? undefined
    )
  }

  const savedGoals = data as Goal[]

  // Update Zustand store for live UI updates
  useGoalsStore.getState().addGoals(savedGoals)

  return savedGoals
}

// ============================================================================
// Action Plan Operations
// ============================================================================

/**
 * Save a complete action plan with phases and tasks to the database.
 *
 * This function performs a transaction-like operation:
 * 1. Inserts the action plan
 * 2. Inserts all phases with their action_plan_id
 * 3. Inserts all tasks with their phase_id
 *
 * Note: Supabase doesn't support true transactions in the JS client,
 * so this uses sequential inserts. The FK cascade deletes help with cleanup.
 *
 * @param goalId - The daily goal ID this action plan belongs to
 * @param planResult - The action plan result from the orchestrator
 * @returns The saved action plan with its generated ID
 * @throws BreakdownDatabaseError if any insert fails
 *
 * @example
 * ```typescript
 * const savedPlan = await saveActionPlan(dailyGoal.id, actionPlanResult)
 * console.log(`Saved action plan: ${savedPlan.id}`)
 * ```
 */
export async function saveActionPlan(
  goalId: string,
  planResult: ActionPlanResult
): Promise<ActionPlan> {
  const { plan, warnings } = planResult

  // 1. Insert the action plan
  const actionPlanInsert: ActionPlanInsert = {
    goal_id: goalId,
    objective: plan.objective,
    done_when: plan.done_when,
    constraints: [],
    risks: [],
    kanban_status: 'todo',
    kanban_color: null,
    ai_context: warnings.length > 0 ? { warnings } : null
  }

  const { data: actionPlanData, error: actionPlanError } = await supabase
    .from('action_plans')
    .insert(actionPlanInsert)
    .select()
    .single()

  if (actionPlanError) {
    throw new BreakdownDatabaseError(
      `Failed to save action plan: ${actionPlanError.message}`,
      'save_action_plan',
      goalId,
      actionPlanError
    )
  }

  if (!actionPlanData) {
    throw new BreakdownDatabaseError(
      'Action plan was not returned after insert',
      'save_action_plan',
      goalId
    )
  }

  const savedActionPlan = actionPlanData as ActionPlan

  // 2. Insert all phases
  const phaseInserts: PhaseInsert[] = plan.phases.map((phase, index) => ({
    action_plan_id: savedActionPlan.id,
    title: phase.title,
    sort_order: index,
    status: 'pending' as const
  }))

  if (phaseInserts.length > 0) {
    const { data: phasesData, error: phasesError } = await supabase
      .from('phases')
      .insert(phaseInserts)
      .select()

    if (phasesError) {
      // Clean up the action plan since phases failed
      await supabase.from('action_plans').delete().eq('id', savedActionPlan.id)
      throw new BreakdownDatabaseError(
        `Failed to save phases: ${phasesError.message}`,
        'save_action_plan',
        goalId,
        phasesError
      )
    }

    if (!phasesData || phasesData.length !== phaseInserts.length) {
      await supabase.from('action_plans').delete().eq('id', savedActionPlan.id)
      throw new BreakdownDatabaseError(
        `Expected ${phaseInserts.length} phases, got ${phasesData?.length ?? 0}`,
        'save_action_plan',
        goalId
      )
    }

    const savedPhases = phasesData as Phase[]

    // 3. Insert all tasks for all phases
    const taskInserts: TaskInsert[] = []

    plan.phases.forEach((phase, phaseIndex) => {
      const savedPhase = savedPhases[phaseIndex]
      phase.tasks.forEach((task, taskIndex) => {
        taskInserts.push({
          phase_id: savedPhase.id,
          title: task.title,
          estimated_minutes: task.estimated_minutes,
          energy_required: task.energy_required,
          status: 'pending' as const,
          sort_order: taskIndex,
          due_date: task.due_date || null
        })
      })
    })

    if (taskInserts.length > 0) {
      const { error: tasksError } = await supabase.from('tasks').insert(taskInserts)

      if (tasksError) {
        // Clean up - cascade delete will handle phases and tasks
        await supabase.from('action_plans').delete().eq('id', savedActionPlan.id)
        throw new BreakdownDatabaseError(
          `Failed to save tasks: ${tasksError.message}`,
          'save_action_plan',
          goalId,
          tasksError
        )
      }
    }
  }

  return savedActionPlan
}

// ============================================================================
// Status Update Operations
// ============================================================================

/**
 * Update a goal's breakdown_status.
 *
 * @param goalId - The goal ID to update
 * @param status - The new breakdown status
 * @throws BreakdownDatabaseError if the update fails
 */
export async function updateGoalBreakdownStatus(
  goalId: string,
  status: BreakdownStatus
): Promise<void> {
  const update: GoalUpdate = {
    breakdown_status: status
  }

  const { error } = await supabase.from('goals').update(update).eq('id', goalId)

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to update breakdown status: ${error.message}`,
      'update_status',
      goalId,
      error
    )
  }

  // Update Zustand store for live UI updates
  const goalsStore = useGoalsStore.getState()
  const existingGoal = goalsStore.goalsById[goalId]
  if (existingGoal) {
    const updatedGoal: Goal = { ...existingGoal, breakdown_status: status }
    useGoalsStore.setState((state) => ({
      goals: state.goals.map((g) => (g.id === goalId ? updatedGoal : g)),
      goalsById: { ...state.goalsById, [goalId]: updatedGoal }
    }))
  }
}

/**
 * Update parent goal's breakdown_status to 'ready' when breakdown completes successfully.
 *
 * @param goalId - The parent goal ID to mark as ready
 * @throws BreakdownDatabaseError if the update fails
 */
export async function markGoalBreakdownReady(goalId: string): Promise<void> {
  await updateGoalBreakdownStatus(goalId, 'ready')
}

/**
 * Update parent goal's breakdown_status to 'failed' when breakdown fails.
 *
 * @param goalId - The parent goal ID to mark as failed
 * @throws BreakdownDatabaseError if the update fails
 */
export async function markGoalBreakdownFailed(goalId: string): Promise<void> {
  await updateGoalBreakdownStatus(goalId, 'failed')
}

/**
 * Update parent goal's breakdown_status to 'breaking_down' when breakdown starts.
 *
 * @param goalId - The parent goal ID to mark as breaking down
 * @throws BreakdownDatabaseError if the update fails
 */
export async function markGoalBreakingDown(goalId: string): Promise<void> {
  await updateGoalBreakdownStatus(goalId, 'breaking_down')
}

// ============================================================================
// High-Level Operations
// ============================================================================

/**
 * Save sub-goals and update parent goal status.
 *
 * This is a convenience function that:
 * 1. Sets parent goal status to 'breaking_down'
 * 2. Saves all sub-goals
 * 3. Sets parent goal status to 'ready'
 * 4. On error, sets parent goal status to 'failed'
 *
 * @param goals - Array of goal inserts to save
 * @param parentGoalId - The parent goal ID to update
 * @returns The saved goals with their generated IDs
 * @throws BreakdownDatabaseError if any operation fails
 */
export async function saveSubGoalsWithStatusUpdate(
  goals: GoalInsert[],
  parentGoalId: string
): Promise<Goal[]> {
  try {
    const savedGoals = await saveSubGoals(goals)
    await markGoalBreakdownReady(parentGoalId)
    return savedGoals
  } catch (error) {
    // Try to mark as failed, but don't throw if this fails too
    try {
      await markGoalBreakdownFailed(parentGoalId)
    } catch {
      // Ignore secondary error
    }

    // Re-throw the original error
    if (error instanceof BreakdownDatabaseError) {
      throw error
    }
    throw new BreakdownDatabaseError(
      `Failed to save sub-goals: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'save_goals',
      parentGoalId,
      error
    )
  }
}

/**
 * Save action plan and update parent goal status.
 *
 * This is a convenience function that:
 * 1. Saves the action plan with phases and tasks
 * 2. Sets parent goal status to 'ready'
 * 3. On error, sets parent goal status to 'failed'
 *
 * @param goalId - The daily goal ID this action plan belongs to
 * @param planResult - The action plan result from the orchestrator
 * @returns The saved action plan with its generated ID
 * @throws BreakdownDatabaseError if any operation fails
 */
export async function saveActionPlanWithStatusUpdate(
  goalId: string,
  planResult: ActionPlanResult
): Promise<ActionPlan> {
  try {
    const savedPlan = await saveActionPlan(goalId, planResult)
    await markGoalBreakdownReady(goalId)
    return savedPlan
  } catch (error) {
    // Try to mark as failed, but don't throw if this fails too
    try {
      await markGoalBreakdownFailed(goalId)
    } catch {
      // Ignore secondary error
    }

    // Re-throw the original error
    if (error instanceof BreakdownDatabaseError) {
      throw error
    }
    throw new BreakdownDatabaseError(
      `Failed to save action plan: ${error instanceof Error ? error.message : 'Unknown error'}`,
      'save_action_plan',
      goalId,
      error
    )
  }
}

/**
 * Delete an action plan and all its phases and tasks.
 *
 * Used when regenerating an action plan - the old one must be deleted first.
 * FK cascade will handle phases and tasks.
 *
 * @param actionPlanId - The action plan ID to delete
 * @throws BreakdownDatabaseError if the delete fails
 */
export async function deleteActionPlan(actionPlanId: string): Promise<void> {
  const { error } = await supabase.from('action_plans').delete().eq('id', actionPlanId)

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to delete action plan: ${error.message}`,
      'save_action_plan',
      undefined,
      error
    )
  }
}

/**
 * Delete a goal and all its descendants (sub-goals, action plans).
 *
 * FK cascade will handle all nested records.
 *
 * @param goalId - The goal ID to delete
 * @throws BreakdownDatabaseError if the delete fails
 */
export async function deleteGoalWithDescendants(goalId: string): Promise<void> {
  const { error } = await supabase.from('goals').delete().eq('id', goalId)

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to delete goal: ${error.message}`,
      'save_goals',
      goalId,
      error
    )
  }
}

/**
 * Delete all child goals of a parent goal (keeps the parent intact).
 *
 * This is used when regenerating a breakdown - the parent stays,
 * but its children are replaced with new AI-generated ones.
 * FK cascade will handle all nested records (grandchildren, action plans, etc.).
 *
 * @param parentGoalId - The parent goal ID whose children should be deleted
 * @throws BreakdownDatabaseError if the delete fails
 */
export async function deleteChildGoals(parentGoalId: string): Promise<void> {
  const { error } = await supabase.from('goals').delete().eq('parent_goal_id', parentGoalId)

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to delete child goals: ${error.message}`,
      'save_goals',
      parentGoalId,
      error
    )
  }
}

// ============================================================================
// Task Operations
// ============================================================================

/**
 * Add a single task to a phase.
 *
 * @param task - The task data to insert
 * @returns The saved task with its generated ID
 * @throws BreakdownDatabaseError if the insert fails
 */
export async function addTask(task: TaskInsert): Promise<Task> {
  const { data, error } = await supabase.from('tasks').insert(task).select().single()

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to add task: ${error.message}`,
      'save_action_plan',
      undefined,
      error
    )
  }

  if (!data) {
    throw new BreakdownDatabaseError(
      'Task was not returned after insert',
      'save_action_plan',
      undefined
    )
  }

  return data as Task
}

/**
 * Delete a single task.
 *
 * @param taskId - The task ID to delete
 * @throws BreakdownDatabaseError if the delete fails
 */
export async function deleteTask(taskId: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', taskId)

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to delete task: ${error.message}`,
      'save_action_plan',
      undefined,
      error
    )
  }
}

// ============================================================================
// Phase Operations
// ============================================================================

/**
 * Add a new phase to an action plan.
 *
 * @param phase - The phase data to insert
 * @returns The saved phase with its generated ID
 * @throws BreakdownDatabaseError if the insert fails
 */
export async function addPhase(phase: PhaseInsert): Promise<Phase> {
  const { data, error } = await supabase.from('phases').insert(phase).select().single()

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to add phase: ${error.message}`,
      'save_action_plan',
      undefined,
      error
    )
  }

  if (!data) {
    throw new BreakdownDatabaseError(
      'Phase was not returned after insert',
      'save_action_plan',
      undefined
    )
  }

  return data as Phase
}

/**
 * Delete a phase and all its tasks (via FK cascade).
 *
 * @param phaseId - The phase ID to delete
 * @throws BreakdownDatabaseError if the delete fails
 */
export async function deletePhase(phaseId: string): Promise<void> {
  const { error } = await supabase.from('phases').delete().eq('id', phaseId)

  if (error) {
    throw new BreakdownDatabaseError(
      `Failed to delete phase: ${error.message}`,
      'save_action_plan',
      undefined,
      error
    )
  }
}
