/**
 * Zustand Store for Daily Recommendations
 *
 * Manages AI-generated daily recommendations for which Action Plans to work on.
 * Integrates with the Daily Recommendation Agent (Agent 3) and persists to database.
 */

import { create } from 'zustand'
import { supabase } from '@renderer/lib/supabase'
import type {
  DailyRecommendation,
  DailyRecommendationInsert,
  RecommendationStatus,
  EnergyLevel
} from '@renderer/types/database'
import type { ActionPlanWithProgress } from './useActionPlansStore'
import {
  generateDailyRecommendations,
  type DailyRecommendationInput,
  type ActiveActionPlanSummary,
  type CompletedActionPlanSummary,
  type StuckItemSummary,
  type EnergyMatch,
  STUCK_DAYS_THRESHOLD
} from '@renderer/lib/agents/dailyRecommendation'

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get today's date in YYYY-MM-DD format (local timezone)
 */
function getTodayDate(): string {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Get yesterday's date in YYYY-MM-DD format
 */
function getYesterdayDate(): string {
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const year = yesterday.getFullYear()
  const month = String(yesterday.getMonth() + 1).padStart(2, '0')
  const day = String(yesterday.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Calculate the average energy level from remaining tasks
 */
function calculateAverageEnergy(plan: ActionPlanWithProgress): EnergyLevel {
  const remainingTasks = plan.phases.flatMap((p) =>
    p.tasks.filter((t) => t.status !== 'completed')
  )

  if (remainingTasks.length === 0) return 'medium'

  const energyCounts = { low: 0, medium: 0, high: 0 }
  for (const task of remainingTasks) {
    energyCounts[task.energy_required]++
  }

  // Return the most common energy level
  if (energyCounts.high >= energyCounts.medium && energyCounts.high >= energyCounts.low) {
    return 'high'
  }
  if (energyCounts.medium >= energyCounts.low) {
    return 'medium'
  }
  return 'low'
}

/**
 * Calculate remaining minutes for an action plan
 */
function calculateRemainingMinutes(plan: ActionPlanWithProgress): number {
  let total = 0
  for (const phase of plan.phases) {
    for (const task of phase.tasks) {
      if (task.status !== 'completed') {
        total += task.estimated_minutes
      }
    }
  }
  return total
}

/**
 * Calculate days since last activity on a task
 */
function calculateDaysSinceActivity(plan: ActionPlanWithProgress): number {
  let lastCompletedDate: Date | null = null

  for (const phase of plan.phases) {
    for (const task of phase.tasks) {
      if (task.completed_at) {
        const completedDate = new Date(task.completed_at)
        if (!lastCompletedDate || completedDate > lastCompletedDate) {
          lastCompletedDate = completedDate
        }
      }
    }
  }

  if (!lastCompletedDate) {
    // No completed tasks - use created_at as baseline
    const createdDate = new Date(plan.created_at)
    const today = new Date()
    return Math.floor((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24))
  }

  const today = new Date()
  return Math.floor((today.getTime() - lastCompletedDate.getTime()) / (1000 * 60 * 60 * 24))
}

// ============================================================================
// Types
// ============================================================================

/**
 * Extended recommendation with action plan details for display
 */
export interface RecommendationWithDetails extends DailyRecommendation {
  actionPlan: ActionPlanWithProgress
  energyMatch: EnergyMatch
  estimatedMinutes: number
  parentChain: string[]
}

/**
 * Daily recommendations store state
 */
export interface DailyRecommendationsState {
  // Data
  recommendations: RecommendationWithDetails[]
  summary: string | null

  // Loading states
  isLoading: boolean
  isGenerating: boolean
  isUpdatingStatus: string | null // ID of recommendation being updated

  // Error state
  error: string | null

  // Actions
  fetchTodayRecommendations: (
    userId: string,
    actionPlans: ActionPlanWithProgress[],
    getAncestors: (goalId: string) => { title: string }[]
  ) => Promise<void>
  generateRecommendations: (
    userId: string,
    energyLevel: EnergyLevel,
    actionPlans: ActionPlanWithProgress[],
    getAncestors: (goalId: string) => { title: string }[]
  ) => Promise<void>
  updateRecommendationStatus: (id: string, status: RecommendationStatus) => Promise<void>
  clearRecommendations: () => void
  clearError: () => void
  reset: () => void
}

// ============================================================================
// Store
// ============================================================================

/**
 * Zustand store for managing daily recommendations state
 *
 * @example
 * ```tsx
 * const { recommendations, isGenerating, generateRecommendations, updateRecommendationStatus } = useDailyRecommendationsStore()
 *
 * // Generate recommendations
 * const handleRefresh = async () => {
 *   await generateRecommendations(userId, energyLevel, actionPlans, getAncestors)
 * }
 *
 * // Accept a recommendation
 * const handleAccept = async (recId: string) => {
 *   await updateRecommendationStatus(recId, 'accepted')
 * }
 * ```
 */
export const useDailyRecommendationsStore = create<DailyRecommendationsState>((set, get) => ({
  // Initial state
  recommendations: [],
  summary: null,
  isLoading: false,
  isGenerating: false,
  isUpdatingStatus: null,
  error: null,

  // ============================================================================
  // Fetch Actions
  // ============================================================================

  /**
   * Fetch today's recommendations from the database
   * If no recommendations exist, they need to be generated via generateRecommendations()
   */
  fetchTodayRecommendations: async (
    userId: string,
    actionPlans: ActionPlanWithProgress[],
    getAncestors: (goalId: string) => { title: string }[]
  ) => {
    set({ isLoading: true, error: null })

    try {
      const today = getTodayDate()

      const { data, error } = await supabase
        .from('daily_recommendations')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .in('status', ['pending', 'accepted']) // Only show pending and accepted
        .order('priority', { ascending: true })

      if (error) {
        throw new Error(`Failed to fetch recommendations: ${error.message}`)
      }

      const dbRecs = (data || []) as DailyRecommendation[]

      // Build RecommendationWithDetails by matching with action plans
      const actionPlansById: Record<string, ActionPlanWithProgress> = {}
      for (const plan of actionPlans) {
        actionPlansById[plan.id] = plan
      }

      const recommendations: RecommendationWithDetails[] = []
      for (const rec of dbRecs) {
        const actionPlan = actionPlansById[rec.action_plan_id]
        if (!actionPlan) continue // Skip if action plan no longer exists

        const ancestors = getAncestors(actionPlan.goal_id)
        const parentChain = ancestors.map((a) => a.title)

        // Note: We don't have the original energy level here, so we'll use a placeholder
        // The actual energy match was calculated during generation and isn't stored in DB
        const energyMatch: EnergyMatch = 'good' // Placeholder - will be overwritten if re-generated

        recommendations.push({
          ...rec,
          actionPlan,
          energyMatch,
          estimatedMinutes: calculateRemainingMinutes(actionPlan),
          parentChain
        })
      }

      set({
        recommendations,
        isLoading: false,
        error: null
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch recommendations'
      set({
        isLoading: false,
        error: message
      })
    }
  },

  // ============================================================================
  // Generate Recommendations Action
  // ============================================================================

  /**
   * Generate new recommendations using the Daily Recommendation Agent (Agent 3)
   * Deletes existing pending recommendations for today before generating new ones
   */
  generateRecommendations: async (
    userId: string,
    energyLevel: EnergyLevel,
    actionPlans: ActionPlanWithProgress[],
    getAncestors: (goalId: string) => { title: string }[]
  ) => {
    set({ isGenerating: true, error: null })

    try {
      const today = getTodayDate()
      const yesterday = getYesterdayDate()

      // Filter to active (non-completed) action plans
      const activePlans = actionPlans.filter((p) => p.kanban_status !== 'completed')

      if (activePlans.length === 0) {
        // No active plans - clear recommendations
        set({
          recommendations: [],
          summary: null,
          isGenerating: false,
          error: null
        })
        return
      }

      // Build input for the AI agent
      const activeActionPlanSummaries: ActiveActionPlanSummary[] = activePlans.map((plan) => {
        const ancestors = getAncestors(plan.goal_id)
        const parentChain = ancestors.map((a) => a.title)

        return {
          id: plan.id,
          daily_goal_title: plan.goal.title,
          parent_chain: parentChain,
          kanban_status: plan.kanban_status,
          deadline: plan.goal.deadline,
          progress_percent: plan.progress,
          substate: plan.substate,
          remaining_minutes: calculateRemainingMinutes(plan),
          days_since_activity: calculateDaysSinceActivity(plan),
          average_energy: calculateAverageEnergy(plan)
        }
      })

      // Find completed action plans from yesterday
      const completedPlans = actionPlans.filter(
        (p) => p.kanban_status === 'completed'
      )
      const yesterdayCompleted: CompletedActionPlanSummary[] = completedPlans
        .filter((plan) => {
          // Check if completed yesterday based on updated_at
          const updatedDate = plan.updated_at.split('T')[0]
          return updatedDate === yesterday
        })
        .map((plan) => {
          const ancestors = getAncestors(plan.goal_id)
          const parentChain = ancestors.map((a) => a.title)
          return {
            id: plan.id,
            daily_goal_title: plan.goal.title,
            parent_chain: parentChain
          }
        })

      // Find stuck items (in any "in progress" state for more than STUCK_DAYS_THRESHOLD days with little progress)
      const stuckItems: StuckItemSummary[] = activePlans
        .filter((plan) => {
          const daysSinceActivity = calculateDaysSinceActivity(plan)
          return (
            ['about_to_do', 'doing', 'almost_done'].includes(plan.kanban_status) &&
            daysSinceActivity >= STUCK_DAYS_THRESHOLD &&
            plan.progress < 90 // Not almost done
          )
        })
        .map((plan) => ({
          id: plan.id,
          daily_goal_title: plan.goal.title,
          stuck_reason: `In progress for ${calculateDaysSinceActivity(plan)} days with ${plan.progress}% completion`,
          progress_percent: plan.progress
        }))

      const input: DailyRecommendationInput = {
        energy_level: energyLevel,
        active_action_plans: activeActionPlanSummaries,
        yesterday_completed: yesterdayCompleted,
        stuck_items: stuckItems
      }

      // Call the AI agent
      const result = await generateDailyRecommendations(input)

      // Delete existing pending/dismissed recommendations for today (not accepted/hidden)
      const { error: deleteError } = await supabase
        .from('daily_recommendations')
        .delete()
        .eq('user_id', userId)
        .eq('date', today)
        .in('status', ['pending', 'dismissed'])

      if (deleteError) {
        console.error('Failed to delete old recommendations:', deleteError)
        // Continue anyway - we'll add new ones
      }

      // Insert new recommendations
      const inserts: DailyRecommendationInsert[] = result.output.recommendations.map((rec) => ({
        user_id: userId,
        date: today,
        action_plan_id: rec.action_plan_id,
        reason: rec.reason,
        priority: rec.priority,
        status: 'pending' as RecommendationStatus
      }))

      const { data: inserted, error: insertError } = await supabase
        .from('daily_recommendations')
        .insert(inserts)
        .select()

      if (insertError) {
        throw new Error(`Failed to save recommendations: ${insertError.message}`)
      }

      const dbRecs = (inserted || []) as DailyRecommendation[]

      // Build RecommendationWithDetails
      const actionPlansById: Record<string, ActionPlanWithProgress> = {}
      for (const plan of actionPlans) {
        actionPlansById[plan.id] = plan
      }

      const recommendations: RecommendationWithDetails[] = []
      for (let i = 0; i < dbRecs.length; i++) {
        const rec = dbRecs[i]
        const aiRec = result.output.recommendations.find(
          (r) => r.action_plan_id === rec.action_plan_id
        )
        const actionPlan = actionPlansById[rec.action_plan_id]

        if (!actionPlan || !aiRec) continue

        const ancestors = getAncestors(actionPlan.goal_id)
        const parentChain = ancestors.map((a) => a.title)

        recommendations.push({
          ...rec,
          actionPlan,
          energyMatch: aiRec.energy_match,
          estimatedMinutes: calculateRemainingMinutes(actionPlan),
          parentChain
        })
      }

      // Sort by priority
      recommendations.sort((a, b) => a.priority - b.priority)

      set({
        recommendations,
        summary: result.output.summary,
        isGenerating: false,
        error: null
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate recommendations'
      set({
        isGenerating: false,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Update Status Action
  // ============================================================================

  /**
   * Update a recommendation's status (accept, dismiss, hide)
   */
  updateRecommendationStatus: async (id: string, status: RecommendationStatus) => {
    const currentRec = get().recommendations.find((r) => r.id === id)
    if (!currentRec) {
      throw new Error('Recommendation not found')
    }

    // Optimistic update
    set((state) => {
      const updated = state.recommendations.map((r) =>
        r.id === id ? { ...r, status } : r
      )
      // Filter out dismissed/hidden from display
      const filtered = updated.filter((r) => r.status === 'pending' || r.status === 'accepted')
      return {
        isUpdatingStatus: id,
        recommendations: filtered
      }
    })

    try {
      const { error } = await supabase
        .from('daily_recommendations')
        .update({ status })
        .eq('id', id)

      if (error) {
        throw new Error(`Failed to update recommendation status: ${error.message}`)
      }

      // Re-prioritize remaining recommendations
      set((state) => {
        const reprioritized = state.recommendations.map((r, idx) => ({
          ...r,
          priority: idx + 1
        }))
        return {
          isUpdatingStatus: null,
          recommendations: reprioritized,
          error: null
        }
      })
    } catch (error) {
      // Rollback optimistic update
      set((state) => ({
        isUpdatingStatus: null,
        recommendations: state.recommendations.map((r) =>
          r.id === id ? currentRec : r
        ),
        error: error instanceof Error ? error.message : 'Failed to update status'
      }))
      throw error
    }
  },

  // ============================================================================
  // Utility Actions
  // ============================================================================

  /**
   * Clear recommendations (e.g., when user logs out)
   */
  clearRecommendations: () => {
    set({ recommendations: [], summary: null })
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
      recommendations: [],
      summary: null,
      isLoading: false,
      isGenerating: false,
      isUpdatingStatus: null,
      error: null
    })
  }
}))

export default useDailyRecommendationsStore
