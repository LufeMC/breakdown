/**
 * useBreakdownFlow Hook
 *
 * Manages the breakdown flow state and integrates clarifying questions
 * into the goal breakdown process. Handles pausing for clarification,
 * continuing after user answers, and multiple rounds of clarification.
 */

import { useState, useCallback, useRef } from 'react'
import type { Goal, GoalInsert } from '@renderer/types/database'
import type { ClarifyingQuestion, ParentGoalInfo } from '@renderer/lib/agents/goalBreakdown'
import {
  cascadeBreakdown,
  continueBreakdownWithAnswers,
  subGoalToInsert,
  buildParentChain,
  type BreakdownState,
  type CascadeBreakdownResult,
  type CascadeBreakdownOptions
} from '@renderer/lib/breakdown/orchestrator'
import {
  saveSubGoalsWithStatusUpdate,
  saveActionPlanWithStatusUpdate,
  markGoalBreakingDown,
  markGoalBreakdownFailed
} from '@renderer/lib/breakdown/database'

// ============================================================================
// Types
// ============================================================================

/**
 * Status of the breakdown flow
 */
export type BreakdownFlowStatus =
  | 'idle'
  | 'breaking_down'
  | 'awaiting_clarification'
  | 'processing_answers'
  | 'saving'
  | 'completed'
  | 'failed'

/**
 * State of the breakdown flow
 */
export interface BreakdownFlowState {
  /** Current status of the breakdown */
  status: BreakdownFlowStatus
  /** The goal being broken down */
  goal: Goal | null
  /** Parent chain for context */
  parentChain: ParentGoalInfo[]
  /** Questions requiring user answers (when awaiting_clarification) */
  questions: ClarifyingQuestion[] | null
  /** Type of breakdown (goal_breakdown or action_plan) */
  breakdownType: 'goal_breakdown' | 'action_plan' | null
  /** Progress message */
  message: string | null
  /** Error message if failed */
  error: string | null
  /** Round of clarification (1 = first round, 2+ = multiple rounds) */
  clarificationRound: number
}

/**
 * Result of a completed breakdown flow
 */
export interface BreakdownFlowResult {
  /** Whether the breakdown completed successfully */
  success: boolean
  /** Saved sub-goals (for non-daily goals) */
  savedGoals?: Goal[]
  /** Saved action plan ID (for daily goals) */
  actionPlanId?: string
  /** Error message if failed */
  error?: string
}

/**
 * Options for starting a breakdown
 */
export interface StartBreakdownOptions {
  /** Ancestors of the goal (for building parent chain) */
  ancestors?: Goal[]
  /** Additional context to append to the goal */
  additionalContext?: string
  /** User ID for creating sub-goals */
  userId: string
  /** Optional callback when breakdown completes */
  onComplete?: (result: BreakdownFlowResult) => void
}

/**
 * Return value of useBreakdownFlow hook
 */
export interface UseBreakdownFlowReturn {
  /** Current state of the breakdown flow */
  state: BreakdownFlowState
  /** Start breaking down a goal */
  startBreakdown: (goal: Goal, options: StartBreakdownOptions) => Promise<void>
  /** Submit answers to clarifying questions */
  submitAnswers: (answers: string[]) => Promise<void>
  /** Cancel the current breakdown */
  cancel: () => void
  /** Reset the state to idle */
  reset: () => void
  /** Whether the modal should be shown */
  showClarificationModal: boolean
}

// ============================================================================
// Initial State
// ============================================================================

const initialState: BreakdownFlowState = {
  status: 'idle',
  goal: null,
  parentChain: [],
  questions: null,
  breakdownType: null,
  message: null,
  error: null,
  clarificationRound: 0
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Hook for managing the breakdown flow with clarifying questions integration.
 *
 * This hook provides a complete interface for:
 * - Starting a breakdown for any goal
 * - Automatically pausing when clarification is needed
 * - Submitting user answers and continuing the breakdown
 * - Handling multiple rounds of clarification
 * - Saving results to the database
 *
 * @example
 * ```tsx
 * const { state, startBreakdown, submitAnswers, cancel, showClarificationModal } = useBreakdownFlow()
 *
 * // Start breakdown
 * await startBreakdown(goal, { userId: user.id })
 *
 * // In your JSX:
 * {showClarificationModal && state.questions && (
 *   <ClarifyingQuestionsModal
 *     questions={state.questions}
 *     onSubmit={submitAnswers}
 *     onCancel={cancel}
 *     goalTitle={state.goal?.title}
 *   />
 * )}
 * ```
 */
export function useBreakdownFlow(): UseBreakdownFlowReturn {
  const [state, setState] = useState<BreakdownFlowState>(initialState)

  // Store context between clarification rounds
  const contextRef = useRef<{
    userId: string
    additionalContext?: string
    onComplete?: (result: BreakdownFlowResult) => void
    breakdownState: BreakdownState | null
  } | null>(null)

  /**
   * Reset to initial state
   */
  const reset = useCallback(() => {
    setState(initialState)
    contextRef.current = null
  }, [])

  /**
   * Cancel the current breakdown
   */
  const cancel = useCallback(() => {
    // If we're mid-breakdown, try to mark the goal as failed
    if (state.goal && state.status !== 'idle' && state.status !== 'completed') {
      markGoalBreakdownFailed(state.goal.id).catch(() => {
        // Ignore errors during cleanup
      })
    }
    reset()
  }, [state.goal, state.status, reset])

  /**
   * Process a breakdown result
   */
  const processResult = useCallback(
    async (
      result: CascadeBreakdownResult,
      goal: Goal,
      _parentChain: ParentGoalInfo[],
      round: number
    ): Promise<void> => {
      const context = contextRef.current
      if (!context) return

      // Handle clarification needed
      if (result.clarification_state) {
        setState((prev) => ({
          ...prev,
          status: 'awaiting_clarification',
          questions: result.clarification_state!.questions || null,
          breakdownType: result.clarification_state!.type,
          message: `Round ${round}: Additional information needed`,
          clarificationRound: round
        }))
        context.breakdownState = result.clarification_state
        return
      }

      // Handle failure
      if (!result.success) {
        setState((prev) => ({
          ...prev,
          status: 'failed',
          error: result.error || 'Unknown error during breakdown',
          message: null
        }))
        context.onComplete?.({
          success: false,
          error: result.error
        })
        return
      }

      // Handle success - save to database
      setState((prev) => ({
        ...prev,
        status: 'saving',
        message: 'Saving results...'
      }))

      try {
        if (result.action_plan) {
          // Daily goal - save action plan
          const savedPlan = await saveActionPlanWithStatusUpdate(goal.id, result.action_plan)
          setState((prev) => ({
            ...prev,
            status: 'completed',
            message: 'Action plan created successfully!',
            error: null
          }))
          context.onComplete?.({
            success: true,
            actionPlanId: savedPlan.id
          })
        } else if (result.sub_goals && result.sub_goals.length > 0) {
          // Non-daily goal - save sub-goals
          const goalInserts: GoalInsert[] = result.sub_goals.map((sg) =>
            subGoalToInsert(sg.suggestion, goal, context.userId)
          )
          const savedGoals = await saveSubGoalsWithStatusUpdate(goalInserts, goal.id)
          setState((prev) => ({
            ...prev,
            status: 'completed',
            message: `Created ${savedGoals.length} sub-goals!`,
            error: null
          }))
          context.onComplete?.({
            success: true,
            savedGoals
          })
        } else {
          // No results (shouldn't happen)
          setState((prev) => ({
            ...prev,
            status: 'completed',
            message: 'Breakdown complete',
            error: null
          }))
          context.onComplete?.({ success: true })
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to save'
        setState((prev) => ({
          ...prev,
          status: 'failed',
          error: errorMessage,
          message: null
        }))
        context.onComplete?.({
          success: false,
          error: errorMessage
        })
      }
    },
    []
  )

  /**
   * Start breaking down a goal
   */
  const startBreakdown = useCallback(
    async (goal: Goal, options: StartBreakdownOptions): Promise<void> => {
      const { ancestors = [], additionalContext, userId, onComplete } = options

      // Build parent chain from ancestors
      const parentChain = buildParentChain(ancestors)

      // Store context for later use
      contextRef.current = {
        userId,
        additionalContext,
        onComplete,
        breakdownState: null
      }

      // Set initial state
      setState({
        status: 'breaking_down',
        goal,
        parentChain,
        questions: null,
        breakdownType: null,
        message: 'Analyzing your goal...',
        error: null,
        clarificationRound: 0
      })

      try {
        // Mark goal as breaking down in database
        await markGoalBreakingDown(goal.id)

        // Start the breakdown
        const breakdownOptions: CascadeBreakdownOptions = {
          additionalContext,
          onStatusChange: (_goalId, _status, message) => {
            setState((prev) => ({
              ...prev,
              message: message || prev.message
            }))
          }
          // Note: We don't provide onClarifyingQuestions because we want
          // the orchestrator to return clarification_state for us to handle
        }

        const result = await cascadeBreakdown(
          { goal, parent_chain: parentChain },
          breakdownOptions
        )

        await processResult(result, goal, parentChain, 1)
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        setState((prev) => ({
          ...prev,
          status: 'failed',
          error: errorMessage,
          message: null
        }))
        onComplete?.({
          success: false,
          error: errorMessage
        })
      }
    },
    [processResult]
  )

  /**
   * Submit answers to clarifying questions and continue breakdown
   */
  const submitAnswers = useCallback(
    async (answers: string[]): Promise<void> => {
      const context = contextRef.current
      if (!context?.breakdownState || !state.goal) {
        return
      }

      setState((prev) => ({
        ...prev,
        status: 'processing_answers',
        message: 'Processing your answers...',
        questions: null
      }))

      try {
        const breakdownOptions: CascadeBreakdownOptions = {
          additionalContext: context.additionalContext,
          onStatusChange: (_goalId, _status, message) => {
            setState((prev) => ({
              ...prev,
              message: message || prev.message
            }))
          }
        }

        const result = await continueBreakdownWithAnswers(
          context.breakdownState,
          answers,
          breakdownOptions
        )

        // Process result (handles multiple rounds of clarification)
        await processResult(
          result,
          state.goal,
          state.parentChain,
          state.clarificationRound + 1
        )
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error'
        setState((prev) => ({
          ...prev,
          status: 'failed',
          error: errorMessage,
          message: null
        }))
        context.onComplete?.({
          success: false,
          error: errorMessage
        })
      }
    },
    [state.goal, state.parentChain, state.clarificationRound, processResult]
  )

  /**
   * Whether the clarification modal should be shown
   */
  const showClarificationModal =
    state.status === 'awaiting_clarification' && state.questions !== null

  return {
    state,
    startBreakdown,
    submitAnswers,
    cancel,
    reset,
    showClarificationModal
  }
}

export default useBreakdownFlow
