/**
 * Zustand Store for Goals
 *
 * Manages the goals state for the application including:
 * - Fetching goals from Supabase with hierarchy
 * - Creating new goals (with automatic breakdown trigger)
 * - Updating and deleting goals
 * - Loading and error states
 */

import { create } from 'zustand'
import { supabase } from '@renderer/lib/supabase'
import type { Goal, GoalInsert, GoalUpdate, GoalHorizon } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

/**
 * Extended Goal type with children for hierarchy display
 */
export interface GoalWithChildren extends Goal {
  children: GoalWithChildren[]
}

/**
 * Goals store state
 */
export interface GoalsState {
  // Data
  goals: Goal[]
  goalsById: Record<string, Goal>

  // Loading states
  isLoading: boolean
  isCreating: boolean
  isUpdating: string | null // ID of goal being updated
  isDeleting: string | null // ID of goal being deleted

  // Error state
  error: string | null

  // Actions
  fetchGoals: (userId: string) => Promise<void>
  fetchGoalsByHorizon: (userId: string, horizon: GoalHorizon) => Promise<Goal[]>
  createGoal: (goal: GoalInsert) => Promise<Goal>
  updateGoal: (id: string, updates: GoalUpdate) => Promise<void>
  deleteGoal: (id: string) => Promise<void>
  setGoals: (goals: Goal[]) => void
  addGoal: (goal: Goal) => void
  addGoals: (goals: Goal[]) => void
  removeGoal: (id: string) => void
  clearError: () => void
  reset: () => void

  /**
   * Cascade goal completion up the hierarchy
   * When a goal is marked complete, check if all siblings are complete
   * and if so, mark the parent as complete, continuing up the tree
   * @returns Array of completed goal IDs during cascade (for confetti trigger)
   */
  cascadeGoalCompletion: (goalId: string) => Promise<string[]>

  // Computed helpers
  getGoalById: (id: string) => Goal | undefined
  getGoalsByHorizon: (horizon: GoalHorizon) => Goal[]
  getChildGoals: (parentId: string) => Goal[]
  getRootGoals: () => Goal[]
  getGoalHierarchy: () => GoalWithChildren[]
  getAncestors: (goalId: string) => Goal[]
  getSiblingGoals: (goalId: string) => Goal[]
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Build a map of goals by ID for quick lookup
 */
function buildGoalsById(goals: Goal[]): Record<string, Goal> {
  return goals.reduce(
    (acc, goal) => {
      acc[goal.id] = goal
      return acc
    },
    {} as Record<string, Goal>
  )
}

/**
 * Recursively build a tree node for a goal
 */
function buildTree(goal: Goal, goals: Goal[]): GoalWithChildren {
  const children = goals.filter((g) => g.parent_goal_id === goal.id)
  return {
    ...goal,
    children: children.map((child) => buildTree(child, goals))
  }
}

/**
 * Build hierarchical tree from flat goals array
 */
function buildHierarchy(goals: Goal[]): GoalWithChildren[] {
  // Find root goals (no parent)
  const rootGoals = goals.filter((g) => !g.parent_goal_id)

  return rootGoals.map((goal) => buildTree(goal, goals))
}

/**
 * Get all ancestors of a goal (from immediate parent up to root)
 */
function getAncestorChain(goalId: string, goalsById: Record<string, Goal>): Goal[] {
  const ancestors: Goal[] = []
  let currentGoal = goalsById[goalId]

  while (currentGoal?.parent_goal_id) {
    const parent = goalsById[currentGoal.parent_goal_id]
    if (parent) {
      ancestors.unshift(parent) // Add to beginning so order is root -> immediate parent
      currentGoal = parent
    } else {
      break
    }
  }

  return ancestors
}

/**
 * Find all descendant IDs of a goal (including the goal itself)
 * Returns an object for O(1) lookup instead of a Set
 */
function findAllDescendantIds(goalId: string, goals: Goal[]): Record<string, boolean> {
  const result: Record<string, boolean> = { [goalId]: true }

  // Collect all direct children, then their children, etc.
  let idsToProcess = [goalId]
  while (idsToProcess.length > 0) {
    const nextIds: string[] = []
    for (let i = 0; i < idsToProcess.length; i++) {
      const parentId = idsToProcess[i]
      for (let j = 0; j < goals.length; j++) {
        const goal = goals[j]
        if (goal.parent_goal_id === parentId && !result[goal.id]) {
          result[goal.id] = true
          nextIds.push(goal.id)
        }
      }
    }
    idsToProcess = nextIds
  }

  return result
}

// ============================================================================
// Store
// ============================================================================

/**
 * Zustand store for managing goals state
 *
 * @example
 * ```tsx
 * const { goals, isLoading, fetchGoals, createGoal } = useGoalsStore()
 *
 * // Fetch goals on mount
 * useEffect(() => {
 *   fetchGoals(userId)
 * }, [userId, fetchGoals])
 *
 * // Create a new goal
 * const handleCreate = async () => {
 *   const newGoal = await createGoal({
 *     user_id: userId,
 *     title: 'Learn TypeScript',
 *     horizon: 'quarterly',
 *     status: 'active',
 *     breakdown_status: 'pending',
 *     is_ai_generated: false
 *   })
 *   // The goal is now in the store and will trigger breakdown
 * }
 * ```
 */
export const useGoalsStore = create<GoalsState>((set, get) => ({
  // Initial state
  goals: [],
  goalsById: {},
  isLoading: false,
  isCreating: false,
  isUpdating: null,
  isDeleting: null,
  error: null,

  // ============================================================================
  // Fetch Actions
  // ============================================================================

  /**
   * Fetch all goals for a user from Supabase
   * Includes hierarchy information via parent_goal_id
   */
  fetchGoals: async (userId: string) => {
    set({ isLoading: true, error: null })

    try {
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (error) {
        throw new Error(`Failed to fetch goals: ${error.message}`)
      }

      const goals = (data as Goal[]) || []
      const goalsById = buildGoalsById(goals)

      set({
        goals,
        goalsById,
        isLoading: false,
        error: null
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch goals'
      set({
        isLoading: false,
        error: message
      })
    }
  },

  /**
   * Fetch goals filtered by horizon
   * Useful for displaying goals at a specific level
   */
  fetchGoalsByHorizon: async (userId: string, horizon: GoalHorizon) => {
    set({ isLoading: true, error: null })

    try {
      const { data, error } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .eq('horizon', horizon)
        .order('created_at', { ascending: false })

      if (error) {
        throw new Error(`Failed to fetch ${horizon} goals: ${error.message}`)
      }

      const fetchedGoals = (data as Goal[]) || []

      // Merge with existing goals (don't replace, add/update)
      const currentById = get().goalsById

      // Update existing goals and add new ones
      const updatedGoalsById = { ...currentById }
      for (const goal of fetchedGoals) {
        updatedGoalsById[goal.id] = goal
      }

      const updatedGoals = Object.values(updatedGoalsById)

      set({
        goals: updatedGoals,
        goalsById: updatedGoalsById,
        isLoading: false,
        error: null
      })

      return fetchedGoals
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch goals'
      set({
        isLoading: false,
        error: message
      })
      return []
    }
  },

  // ============================================================================
  // Create Action
  // ============================================================================

  /**
   * Create a new goal in Supabase
   *
   * Note: This only creates the goal record. The breakdown cascade should be
   * triggered separately using the useBreakdownFlow hook or BreakdownContext.
   * This allows the UI to show the clarifying questions modal if needed.
   *
   * @param goal - The goal data to insert
   * @returns The created goal with its generated ID
   */
  createGoal: async (goal: GoalInsert) => {
    set({ isCreating: true, error: null })

    try {
      const { data, error } = await supabase.from('goals').insert(goal).select().single()

      if (error) {
        throw new Error(`Failed to create goal: ${error.message}`)
      }

      if (!data) {
        throw new Error('Goal was not returned after creation')
      }

      const createdGoal = data as Goal

      // Add to store
      set((state) => ({
        goals: [createdGoal, ...state.goals],
        goalsById: { ...state.goalsById, [createdGoal.id]: createdGoal },
        isCreating: false,
        error: null
      }))

      return createdGoal
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create goal'
      set({
        isCreating: false,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Update Action
  // ============================================================================

  /**
   * Update an existing goal in Supabase
   */
  updateGoal: async (id: string, updates: GoalUpdate) => {
    set({ isUpdating: id, error: null })

    try {
      const { data, error } = await supabase
        .from('goals')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) {
        throw new Error(`Failed to update goal: ${error.message}`)
      }

      if (!data) {
        throw new Error('Goal was not returned after update')
      }

      const updatedGoal = data as Goal

      // Update in store
      set((state) => ({
        goals: state.goals.map((g) => (g.id === id ? updatedGoal : g)),
        goalsById: { ...state.goalsById, [id]: updatedGoal },
        isUpdating: null,
        error: null
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update goal'
      set({
        isUpdating: null,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Delete Action
  // ============================================================================

  /**
   * Delete a goal and all its descendants from Supabase
   * The database FK cascade will handle deleting child goals and action plans
   */
  deleteGoal: async (id: string) => {
    set({ isDeleting: id, error: null })

    try {
      // Get all descendants to remove from local state
      const state = get()
      const descendantIds = findAllDescendantIds(id, state.goals)

      // Delete from database (cascade will handle children)
      const { error } = await supabase.from('goals').delete().eq('id', id)

      if (error) {
        throw new Error(`Failed to delete goal: ${error.message}`)
      }

      // Remove goal and descendants from store
      set((currentState) => {
        const filteredGoals = currentState.goals.filter((g) => !descendantIds[g.id])
        const filteredGoalsById = { ...currentState.goalsById }
        const idsToDelete = Object.keys(descendantIds)
        for (let i = 0; i < idsToDelete.length; i++) {
          delete filteredGoalsById[idsToDelete[i]]
        }

        return {
          goals: filteredGoals,
          goalsById: filteredGoalsById,
          isDeleting: null,
          error: null
        }
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete goal'
      set({
        isDeleting: null,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Local State Actions
  // ============================================================================

  /**
   * Set goals directly (useful for optimistic updates or initial data)
   */
  setGoals: (goals: Goal[]) => {
    const goalsById = buildGoalsById(goals)
    set({ goals, goalsById })
  },

  /**
   * Add a single goal to the store (without database operation)
   */
  addGoal: (goal: Goal) => {
    set((state) => ({
      goals: [goal, ...state.goals],
      goalsById: { ...state.goalsById, [goal.id]: goal }
    }))
  },

  /**
   * Add multiple goals to the store (without database operation)
   * Useful when sub-goals are created via breakdown
   */
  addGoals: (goals: Goal[]) => {
    set((state) => {
      const newGoalsById = { ...state.goalsById }
      for (const goal of goals) {
        newGoalsById[goal.id] = goal
      }
      return {
        goals: [...goals, ...state.goals],
        goalsById: newGoalsById
      }
    })
  },

  /**
   * Remove a goal from the store (without database operation)
   */
  removeGoal: (id: string) => {
    set((state) => {
      const filteredGoals = state.goals.filter((g) => g.id !== id)
      const { [id]: _, ...filteredGoalsById } = state.goalsById
      return {
        goals: filteredGoals,
        goalsById: filteredGoalsById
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
      goals: [],
      goalsById: {},
      isLoading: false,
      isCreating: false,
      isUpdating: null,
      isDeleting: null,
      error: null
    })
  },

  // ============================================================================
  // Computed Helpers (Getters)
  // ============================================================================

  /**
   * Get a single goal by ID
   */
  getGoalById: (id: string) => {
    return get().goalsById[id]
  },

  /**
   * Get all goals at a specific horizon level
   */
  getGoalsByHorizon: (horizon: GoalHorizon) => {
    return get().goals.filter((g) => g.horizon === horizon)
  },

  /**
   * Get all direct children of a goal
   */
  getChildGoals: (parentId: string) => {
    return get().goals.filter((g) => g.parent_goal_id === parentId)
  },

  /**
   * Get all root goals (goals without a parent)
   */
  getRootGoals: () => {
    return get().goals.filter((g) => !g.parent_goal_id)
  },

  /**
   * Get the full goal hierarchy as a tree structure
   */
  getGoalHierarchy: () => {
    const state = get()
    return buildHierarchy(state.goals)
  },

  /**
   * Get all ancestors of a goal (from root to immediate parent)
   */
  getAncestors: (goalId: string) => {
    const state = get()
    return getAncestorChain(goalId, state.goalsById)
  },

  /**
   * Get all sibling goals (goals with the same parent)
   */
  getSiblingGoals: (goalId: string) => {
    const state = get()
    const goal = state.goalsById[goalId]
    if (!goal) return []

    // Find all goals with the same parent_goal_id
    return state.goals.filter(
      (g) => g.parent_goal_id === goal.parent_goal_id && g.id !== goalId
    )
  },

  // ============================================================================
  // Cascade Completion Action
  // ============================================================================

  /**
   * Cascade goal completion up the hierarchy
   * When a goal is marked complete, check if all siblings are complete
   * and if so, mark the parent as complete, continuing up the tree
   *
   * @param goalId - The ID of the goal to start cascade from
   * @returns Array of completed goal IDs during cascade (for confetti trigger)
   */
  cascadeGoalCompletion: async (goalId: string) => {
    const completedGoalIds: string[] = []
    let currentGoalId = goalId

    while (currentGoalId) {
      const state = get()
      const currentGoal = state.goalsById[currentGoalId]

      if (!currentGoal) break

      // Mark the current goal as completed if not already
      if (currentGoal.status !== 'completed') {
        try {
          const { data, error } = await supabase
            .from('goals')
            .update({ status: 'completed' })
            .eq('id', currentGoalId)
            .select()
            .single()

          if (error) {
            console.error(`Failed to mark goal ${currentGoalId} as completed:`, error)
            break
          }

          const updatedGoal = data as Goal
          completedGoalIds.push(currentGoalId)

          // Update local state
          set((s) => ({
            goals: s.goals.map((g) => (g.id === currentGoalId ? updatedGoal : g)),
            goalsById: { ...s.goalsById, [currentGoalId]: updatedGoal }
          }))
        } catch (error) {
          console.error(`Error marking goal ${currentGoalId} as completed:`, error)
          break
        }
      } else {
        // Already completed, just add to list
        completedGoalIds.push(currentGoalId)
      }

      // Check if this goal has a parent
      if (!currentGoal.parent_goal_id) {
        // No parent, cascade complete
        break
      }

      // Get all siblings (including the current goal)
      const refreshedState = get()
      const siblings = refreshedState.goals.filter(
        (g) => g.parent_goal_id === currentGoal.parent_goal_id
      )

      // Check if ALL siblings are completed
      const allSiblingsComplete = siblings.every((sibling) => {
        const latestSibling = refreshedState.goalsById[sibling.id]
        return latestSibling?.status === 'completed'
      })

      if (allSiblingsComplete) {
        // Move up to parent and continue cascade
        currentGoalId = currentGoal.parent_goal_id
      } else {
        // Not all siblings complete, stop cascade
        break
      }
    }

    return completedGoalIds
  }
}))

export default useGoalsStore
