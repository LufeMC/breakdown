/**
 * Zustand Store for Action Plans
 *
 * Manages the action plans state for the application including:
 * - Fetching action plans from Supabase with phases and tasks joined
 * - Updating action plan kanban status (for Kanban moves)
 * - Completing tasks (with automatic swimlane updates)
 * - Loading and error states
 */

import { create } from 'zustand'
import { supabase } from '@renderer/lib/supabase'
import type {
  ActionPlan,
  ActionPlanUpdate,
  Phase,
  Task,
  TaskUpdate,
  KanbanStatus,
  PhaseWithTasks,
  ActionPlanWithDetails,
  Goal
} from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

/**
 * Substate for swimlanes in In Progress column
 */
export type ActionPlanSubstate =
  | 'not_started'
  | 'just_started'
  | 'midway'
  | 'almost_done'
  | 'completed'

/**
 * Action plan with computed progress info
 */
export interface ActionPlanWithProgress extends ActionPlanWithDetails {
  progress: number // 0-100
  substate: ActionPlanSubstate
  totalTasks: number
  completedTasks: number
}

/**
 * Action plans store state
 */
export interface ActionPlansState {
  // Data
  actionPlans: ActionPlanWithProgress[]
  actionPlansById: Record<string, ActionPlanWithProgress>

  // Loading states
  isLoading: boolean
  isUpdatingStatus: string | null // ID of action plan being moved
  isCompletingTask: string | null // ID of task being completed

  // Error state
  error: string | null

  // Actions
  fetchActionPlans: (userId: string) => Promise<void>
  /**
   * Update an action plan's kanban status
   * When moved to 'completed', triggers cascade completion up the goal hierarchy
   * @returns Object with completedGoalIds array (for confetti triggers)
   */
  updateActionPlanStatus: (id: string, status: KanbanStatus) => Promise<{ completedGoalIds: string[] }>
  completeTask: (taskId: string, completed: boolean) => Promise<void>
  setActionPlans: (actionPlans: ActionPlanWithProgress[]) => void
  addActionPlan: (actionPlan: ActionPlanWithProgress) => void
  removeActionPlan: (id: string) => void
  clearError: () => void
  reset: () => void

  // Computed helpers
  getActionPlanById: (id: string) => ActionPlanWithProgress | undefined
  getActionPlanByGoalId: (goalId: string) => ActionPlanWithProgress | undefined
  getActionPlansByStatus: (status: KanbanStatus) => ActionPlanWithProgress[]
  getActionPlansBySubstate: (substate: ActionPlanSubstate) => ActionPlanWithProgress[]
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Calculate progress percentage from phases and tasks
 */
function calculateProgress(phases: PhaseWithTasks[]): number {
  let totalTasks = 0
  let completedTasks = 0

  for (const phase of phases) {
    for (const task of phase.tasks) {
      totalTasks++
      if (task.status === 'completed') {
        completedTasks++
      }
    }
  }

  if (totalTasks === 0) return 0
  return Math.round((completedTasks / totalTasks) * 100)
}

/**
 * Calculate substate based on progress percentage
 */
function calculateSubstate(progress: number): ActionPlanSubstate {
  if (progress === 0) return 'not_started'
  if (progress >= 1 && progress <= 33) return 'just_started'
  if (progress >= 34 && progress <= 66) return 'midway'
  if (progress >= 67 && progress <= 99) return 'almost_done'
  return 'completed'
}

/**
 * Count tasks from phases
 */
function countTasks(phases: PhaseWithTasks[]): { total: number; completed: number } {
  let total = 0
  let completed = 0

  for (const phase of phases) {
    for (const task of phase.tasks) {
      total++
      if (task.status === 'completed') {
        completed++
      }
    }
  }

  return { total, completed }
}

/**
 * Build a map of action plans by ID for quick lookup
 */
function buildActionPlansById(
  actionPlans: ActionPlanWithProgress[]
): Record<string, ActionPlanWithProgress> {
  return actionPlans.reduce(
    (acc, plan) => {
      acc[plan.id] = plan
      return acc
    },
    {} as Record<string, ActionPlanWithProgress>
  )
}

/**
 * Transform raw database result to ActionPlanWithProgress
 */
function transformToActionPlanWithProgress(
  rawPlan: ActionPlan & { goal: Goal; phases: (Phase & { tasks: Task[] })[] }
): ActionPlanWithProgress {
  // Sort phases by sort_order
  const sortedPhases = [...rawPlan.phases].sort((a, b) => a.sort_order - b.sort_order)

  // Sort tasks within each phase by sort_order
  const phasesWithSortedTasks: PhaseWithTasks[] = sortedPhases.map((phase) => ({
    ...phase,
    tasks: [...phase.tasks].sort((a, b) => a.sort_order - b.sort_order)
  }))

  const progress = calculateProgress(phasesWithSortedTasks)
  const substate = calculateSubstate(progress)
  const { total, completed } = countTasks(phasesWithSortedTasks)

  return {
    ...rawPlan,
    phases: phasesWithSortedTasks,
    progress,
    substate,
    totalTasks: total,
    completedTasks: completed
  }
}

/**
 * Recalculate progress for an action plan after task completion
 */
function recalculateProgress(plan: ActionPlanWithProgress): ActionPlanWithProgress {
  const progress = calculateProgress(plan.phases)
  const substate = calculateSubstate(progress)
  const { total, completed } = countTasks(plan.phases)

  return {
    ...plan,
    progress,
    substate,
    totalTasks: total,
    completedTasks: completed
  }
}

// ============================================================================
// Store
// ============================================================================

/**
 * Zustand store for managing action plans state
 *
 * @example
 * ```tsx
 * const { actionPlans, isLoading, fetchActionPlans, updateActionPlanStatus, completeTask } = useActionPlansStore()
 *
 * // Fetch action plans on mount
 * useEffect(() => {
 *   fetchActionPlans(userId)
 * }, [userId, fetchActionPlans])
 *
 * // Move action plan to In Progress
 * const handleMove = async (planId: string) => {
 *   await updateActionPlanStatus(planId, 'in_progress')
 * }
 *
 * // Complete a task
 * const handleTaskComplete = async (taskId: string) => {
 *   await completeTask(taskId, true)
 * }
 * ```
 */
export const useActionPlansStore = create<ActionPlansState>((set, get) => ({
  // Initial state
  actionPlans: [],
  actionPlansById: {},
  isLoading: false,
  isUpdatingStatus: null,
  isCompletingTask: null,
  error: null,

  // ============================================================================
  // Fetch Action
  // ============================================================================

  /**
   * Fetch all action plans for a user with phases and tasks joined
   * Queries through the goals table to get user's action plans
   */
  fetchActionPlans: async (userId: string) => {
    set({ isLoading: true, error: null })

    try {
      // First, get all goal IDs for this user
      const { data: goals, error: goalsError } = await supabase
        .from('goals')
        .select('id')
        .eq('user_id', userId)
        .eq('horizon', 'daily')

      if (goalsError) {
        throw new Error(`Failed to fetch user goals: ${goalsError.message}`)
      }

      if (!goals || goals.length === 0) {
        // No daily goals, so no action plans
        set({
          actionPlans: [],
          actionPlansById: {},
          isLoading: false,
          error: null
        })
        return
      }

      const goalIds = goals.map((g) => g.id)

      // Now fetch action plans with related data
      const { data, error } = await supabase
        .from('action_plans')
        .select(
          `
          *,
          goal:goals!action_plans_goal_id_fkey (*),
          phases (
            *,
            tasks (*)
          )
        `
        )
        .in('goal_id', goalIds)
        .order('created_at', { ascending: false })

      if (error) {
        throw new Error(`Failed to fetch action plans: ${error.message}`)
      }

      const rawPlans = (data || []) as (ActionPlan & {
        goal: Goal
        phases: (Phase & { tasks: Task[] })[]
      })[]

      const actionPlans = rawPlans.map(transformToActionPlanWithProgress)
      const actionPlansById = buildActionPlansById(actionPlans)

      set({
        actionPlans,
        actionPlansById,
        isLoading: false,
        error: null
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch action plans'
      set({
        isLoading: false,
        error: message
      })
    }
  },

  // ============================================================================
  // Update Status Action (Kanban moves)
  // ============================================================================

  /**
   * Update an action plan's kanban status (for drag and drop)
   * Performs optimistic update for responsive UI
   * When status changes to 'completed', triggers cascade completion up goal hierarchy
   * @returns Object with completedGoalIds for triggering confetti animations
   */
  updateActionPlanStatus: async (id: string, status: KanbanStatus) => {
    const currentPlan = get().actionPlansById[id]
    if (!currentPlan) {
      throw new Error('Action plan not found')
    }

    // Optimistic update
    set((state) => {
      const updatedPlan = { ...currentPlan, kanban_status: status }
      return {
        isUpdatingStatus: id,
        actionPlans: state.actionPlans.map((p) => (p.id === id ? updatedPlan : p)),
        actionPlansById: { ...state.actionPlansById, [id]: updatedPlan }
      }
    })

    try {
      const { error } = await supabase
        .from('action_plans')
        .update({ kanban_status: status } as ActionPlanUpdate)
        .eq('id', id)

      if (error) {
        throw new Error(`Failed to update action plan status: ${error.message}`)
      }

      set({ isUpdatingStatus: null, error: null })

      // If moved to completed, trigger cascade completion up the goal hierarchy
      let completedGoalIds: string[] = []
      if (status === 'completed') {
        // Import goalsStore dynamically to avoid circular dependency
        const { useGoalsStore } = await import('./useGoalsStore')
        const goalsStore = useGoalsStore.getState()

        // Start cascade from the daily goal associated with this action plan
        completedGoalIds = await goalsStore.cascadeGoalCompletion(currentPlan.goal_id)
      }

      return { completedGoalIds }
    } catch (error) {
      // Rollback optimistic update
      set((state) => ({
        isUpdatingStatus: null,
        actionPlans: state.actionPlans.map((p) => (p.id === id ? currentPlan : p)),
        actionPlansById: { ...state.actionPlansById, [id]: currentPlan },
        error: error instanceof Error ? error.message : 'Failed to update status'
      }))
      throw error
    }
  },

  // ============================================================================
  // Complete Task Action
  // ============================================================================

  /**
   * Mark a task as completed or uncompleted
   * Updates the task in database and recalculates action plan progress/substate
   */
  completeTask: async (taskId: string, completed: boolean) => {
    // Find the action plan containing this task
    const state = get()
    let containingPlan: ActionPlanWithProgress | null = null
    let containingPhaseIndex = -1
    let taskIndex = -1

    for (const plan of state.actionPlans) {
      for (let pi = 0; pi < plan.phases.length; pi++) {
        const phase = plan.phases[pi]
        for (let ti = 0; ti < phase.tasks.length; ti++) {
          if (phase.tasks[ti].id === taskId) {
            containingPlan = plan
            containingPhaseIndex = pi
            taskIndex = ti
            break
          }
        }
        if (containingPlan) break
      }
      if (containingPlan) break
    }

    if (!containingPlan || containingPhaseIndex === -1 || taskIndex === -1) {
      throw new Error('Task not found in any action plan')
    }

    const originalPlan = containingPlan

    // Build the updated plan with task status changed
    const updatedPhases = containingPlan.phases.map((phase, pi) => {
      if (pi !== containingPhaseIndex) return phase
      return {
        ...phase,
        tasks: phase.tasks.map((task, ti) => {
          if (ti !== taskIndex) return task
          return {
            ...task,
            status: completed ? 'completed' : 'pending',
            completed_at: completed ? new Date().toISOString() : null
          } as Task
        })
      }
    })

    const updatedPlan = recalculateProgress({
      ...containingPlan,
      phases: updatedPhases
    })

    // Optimistic update
    set((stateNow) => ({
      isCompletingTask: taskId,
      actionPlans: stateNow.actionPlans.map((p) => (p.id === containingPlan!.id ? updatedPlan : p)),
      actionPlansById: { ...stateNow.actionPlansById, [containingPlan!.id]: updatedPlan }
    }))

    try {
      const taskUpdate: TaskUpdate = {
        status: completed ? 'completed' : 'pending',
        completed_at: completed ? new Date().toISOString() : null
      }

      const { error } = await supabase.from('tasks').update(taskUpdate).eq('id', taskId)

      if (error) {
        throw new Error(`Failed to update task: ${error.message}`)
      }

      set({ isCompletingTask: null, error: null })
    } catch (error) {
      // Rollback optimistic update
      set((stateNow) => ({
        isCompletingTask: null,
        actionPlans: stateNow.actionPlans.map((p) =>
          p.id === originalPlan.id ? originalPlan : p
        ),
        actionPlansById: { ...stateNow.actionPlansById, [originalPlan.id]: originalPlan },
        error: error instanceof Error ? error.message : 'Failed to complete task'
      }))
      throw error
    }
  },

  // ============================================================================
  // Local State Actions
  // ============================================================================

  /**
   * Set action plans directly (useful for optimistic updates or initial data)
   */
  setActionPlans: (actionPlans: ActionPlanWithProgress[]) => {
    const actionPlansById = buildActionPlansById(actionPlans)
    set({ actionPlans, actionPlansById })
  },

  /**
   * Add a single action plan to the store (without database operation)
   */
  addActionPlan: (actionPlan: ActionPlanWithProgress) => {
    set((state) => ({
      actionPlans: [actionPlan, ...state.actionPlans],
      actionPlansById: { ...state.actionPlansById, [actionPlan.id]: actionPlan }
    }))
  },

  /**
   * Remove an action plan from the store (without database operation)
   */
  removeActionPlan: (id: string) => {
    set((state) => {
      const filteredPlans = state.actionPlans.filter((p) => p.id !== id)
      const { [id]: _, ...filteredPlansById } = state.actionPlansById
      return {
        actionPlans: filteredPlans,
        actionPlansById: filteredPlansById
      }
    })
  },

  /**
   * Clear the error state
   */
  clearError: () => {
    set({ error: null })
  },

  /**
   * Reset the store to initial state
   */
  reset: () => {
    set({
      actionPlans: [],
      actionPlansById: {},
      isLoading: false,
      isUpdatingStatus: null,
      isCompletingTask: null,
      error: null
    })
  },

  // ============================================================================
  // Computed Helpers (Getters)
  // ============================================================================

  /**
   * Get a single action plan by ID
   */
  getActionPlanById: (id: string) => {
    return get().actionPlansById[id]
  },

  /**
   * Get action plan by its associated goal ID
   */
  getActionPlanByGoalId: (goalId: string) => {
    return get().actionPlans.find((p) => p.goal_id === goalId)
  },

  /**
   * Get all action plans with a specific kanban status
   */
  getActionPlansByStatus: (status: KanbanStatus) => {
    return get().actionPlans.filter((p) => p.kanban_status === status)
  },

  /**
   * Get all action plans with a specific substate (for swimlanes)
   */
  getActionPlansBySubstate: (substate: ActionPlanSubstate) => {
    return get().actionPlans.filter((p) => p.substate === substate)
  }
}))

export default useActionPlansStore
