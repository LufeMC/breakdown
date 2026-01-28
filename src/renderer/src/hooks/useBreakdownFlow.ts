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
 * A pending clarification for a daily goal
 */
export interface PendingClarification {
  goal: Goal
  parentChain: ParentGoalInfo[]
  questions: ClarifyingQuestion[]
}

/**
 * A queued breakdown request
 */
export interface QueuedBreakdownRequest {
  goal: Goal
  options: StartBreakdownOptions
}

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
  /** Queue of daily goals needing clarification (for batch processing) */
  pendingClarifications: PendingClarification[]
  /** Index of current clarification being processed */
  currentClarificationIndex: number
  /** Queue of breakdown requests waiting to be processed */
  breakdownQueue: QueuedBreakdownRequest[]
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
  reset: (preserveQueue?: boolean) => void
  /** Whether the modal should be shown */
  showClarificationModal: boolean
  /** Number of breakdown requests waiting in the queue */
  queueSize: number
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
  clarificationRound: 0,
  pendingClarifications: [],
  currentClarificationIndex: 0,
  breakdownQueue: []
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

  // Keep a ref to the current state to avoid stale closures in callbacks
  const stateRef = useRef<BreakdownFlowState>(state)
  stateRef.current = state

  // Store context between clarification rounds
  const contextRef = useRef<{
    userId: string
    additionalContext?: string
    onComplete?: (result: BreakdownFlowResult) => void
    breakdownState: BreakdownState | null
    /** Accumulated Q&A pairs from previous clarifications to share with subsequent goals */
    accumulatedClarifications?: string
  } | null>(null)

  // Ref to hold the queue processing function (to avoid circular dependency)
  const processNextInQueueRef = useRef<() => Promise<void>>(() => Promise.resolve())

  /**
   * Schedule processing of the next item in the queue
   * Uses a small delay to ensure state updates have been applied
   */
  const scheduleNextQueueItem = useCallback(() => {
    setTimeout(() => {
      processNextInQueueRef.current()
    }, 100)
  }, [])

  /**
   * Reset to initial state (preserves queue by default)
   */
  const reset = useCallback((preserveQueue = true) => {
    if (preserveQueue) {
      setState((prev) => ({
        ...initialState,
        breakdownQueue: prev.breakdownQueue
      }))
    } else {
      setState(initialState)
    }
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
    // Process next item in queue after cancellation
    scheduleNextQueueItem()
  }, [state.goal, state.status, reset, scheduleNextQueueItem])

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
        // Process next item in queue after failure
        scheduleNextQueueItem()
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
          // Process next item in queue after completion
          scheduleNextQueueItem()
        } else if (result.sub_goals && result.sub_goals.length > 0) {
          // Non-daily goal - save sub-goals
          const goalInserts: GoalInsert[] = result.sub_goals.map((sg) =>
            subGoalToInsert(sg.suggestion, goal, context.userId)
          )
          
          const savedGoals = await saveSubGoalsWithStatusUpdate(goalInserts, goal.id)
          
          // Check if any saved goals are daily - if so, generate action plans for them
          const dailyGoals = savedGoals.filter((g) => g.horizon === 'daily')
          
          if (dailyGoals.length > 0) {
            setState((prev) => ({
              ...prev,
              message: `Created ${savedGoals.length} sub-goals! Generating action plans for ${dailyGoals.length} daily goals...`
            }))
            
            // Build parent chain for daily goals (includes the current goal)
            const dailyParentChain: ParentGoalInfo[] = [
              ..._parentChain,
              { title: goal.title, horizon: goal.horizon, deadline: goal.deadline }
            ]
            
            // Generate action plans for each daily goal
            let actionPlansGenerated = 0
            const actionPlanErrors: string[] = []
            const pendingClarifications: PendingClarification[] = []
            
            for (const dailyGoal of dailyGoals) {
              try {
                // Mark goal as "breaking_down" so UI shows progress
                await markGoalBreakingDown(dailyGoal.id)
                
                setState((prev) => ({
                  ...prev,
                  message: `Generating action plan for "${dailyGoal.title}"...`
                }))
                
                const actionPlanResult = await cascadeBreakdown(
                  { goal: dailyGoal, parent_chain: dailyParentChain },
                  { additionalContext: context.additionalContext }
                )
                
                if (actionPlanResult.success && actionPlanResult.action_plan) {
                  await saveActionPlanWithStatusUpdate(dailyGoal.id, actionPlanResult.action_plan)
                  actionPlansGenerated++
                } else if (actionPlanResult.clarification_state && actionPlanResult.clarification_state.questions) {
                  // Action plan needs clarification - add to pending queue for user to answer
                  pendingClarifications.push({
                    goal: dailyGoal,
                    parentChain: dailyParentChain,
                    questions: actionPlanResult.clarification_state.questions
                  })
                } else {
                  // Generation failed - mark goal as failed
                  await markGoalBreakdownFailed(dailyGoal.id)
                  actionPlanErrors.push(`"${dailyGoal.title}": ${actionPlanResult.error || 'Unknown error'}`)
                }
              } catch (error) {
                const errorMsg = error instanceof Error ? error.message : 'Unknown error'
                // Mark goal as failed on exception
                try {
                  await markGoalBreakdownFailed(dailyGoal.id)
                } catch {
                  // Ignore secondary error
                }
                actionPlanErrors.push(`"${dailyGoal.title}": ${errorMsg}`)
              }
            }
            
            // If there are pending clarifications, show the modal for the first one
            if (pendingClarifications.length > 0) {
              const firstPending = pendingClarifications[0]
              setState((prev) => ({
                ...prev,
                status: 'awaiting_clarification',
                goal: firstPending.goal,
                parentChain: firstPending.parentChain,
                questions: firstPending.questions,
                breakdownType: 'action_plan',
                message: `Need more details for "${firstPending.goal.title}" (${pendingClarifications.length} goals need clarification)`,
                pendingClarifications,
                currentClarificationIndex: 0,
                clarificationRound: 1
              }))
              // Store context for later use
              context.breakdownState = {
                goal: firstPending.goal,
                parent_chain: firstPending.parentChain,
                needs_clarification: true,
                questions: firstPending.questions,
                type: 'action_plan'
              }
              return // Don't complete yet - wait for clarification answers
            }
            
            const message = actionPlanErrors.length > 0
              ? `Created ${savedGoals.length} sub-goals, ${actionPlansGenerated}/${dailyGoals.length} action plans. Some failed.`
              : `Created ${savedGoals.length} sub-goals with ${actionPlansGenerated} action plans!`
            
            setState((prev) => ({
              ...prev,
              status: 'completed',
              message,
              error: null
            }))
            // Process next item in queue after completion
            scheduleNextQueueItem()
          } else {
            setState((prev) => ({
              ...prev,
              status: 'completed',
              message: `Created ${savedGoals.length} sub-goals!`,
              error: null
            }))
            // Process next item in queue after completion
            scheduleNextQueueItem()
          }
          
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
          // Process next item in queue after completion
          scheduleNextQueueItem()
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
        // Process next item in queue after failure
        scheduleNextQueueItem()
      }
    },
    [scheduleNextQueueItem]
  )

  /**
   * Check if a breakdown is currently in progress
   */
  const isBreakdownInProgress = useCallback((): boolean => {
    const currentStatus = stateRef.current.status
    return (
      currentStatus === 'breaking_down' ||
      currentStatus === 'awaiting_clarification' ||
      currentStatus === 'processing_answers' ||
      currentStatus === 'saving'
    )
  }, [])

  // Ref to hold executeBreakdown (to break circular dependency)
  const executeBreakdownRef = useRef<(goal: Goal, options: StartBreakdownOptions) => Promise<void>>(
    async () => {}
  )

  /**
   * Process the next breakdown request from the queue
   */
  const processNextInQueue = useCallback(async (): Promise<void> => {
    // Check if already processing
    if (isBreakdownInProgress()) {
      return
    }

    const currentQueue = stateRef.current.breakdownQueue
    if (currentQueue.length === 0) return

    // Get the next request from the queue
    const [nextRequest, ...remainingQueue] = currentQueue

    console.log(`[BreakdownFlow] Processing queued breakdown for "${nextRequest.goal.title}" (${remainingQueue.length} remaining in queue)`)

    // Update state to remove the processed request from queue
    setState((prev) => ({
      ...prev,
      breakdownQueue: remainingQueue
    }))

    // Process the breakdown using the ref (to avoid circular dependency)
    await executeBreakdownRef.current(nextRequest.goal, nextRequest.options)
  }, [isBreakdownInProgress])

  // Assign to ref so scheduleNextQueueItem can use it
  processNextInQueueRef.current = processNextInQueue

  /**
   * Execute a breakdown (internal function that does the actual work)
   */
  const executeBreakdown = useCallback(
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

      // Set initial state (preserve queue)
      setState((prev) => ({
        ...prev,
        status: 'breaking_down',
        goal,
        parentChain,
        questions: null,
        breakdownType: null,
        message: 'Analyzing your goal...',
        error: null,
        clarificationRound: 0,
        pendingClarifications: [],
        currentClarificationIndex: 0
      }))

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

        // Process next in queue after failure
        scheduleNextQueueItem()
      }
    },
    [processResult, scheduleNextQueueItem]
  )

  // Assign executeBreakdown to ref so processNextInQueue can use it
  executeBreakdownRef.current = executeBreakdown

  /**
   * Start breaking down a goal
   * If a breakdown is already in progress, the request will be queued
   */
  const startBreakdown = useCallback(
    async (goal: Goal, options: StartBreakdownOptions): Promise<void> => {
      // Check if a breakdown is already in progress
      if (isBreakdownInProgress()) {
        // Add to queue instead of interrupting
        setState((prev) => ({
          ...prev,
          breakdownQueue: [...prev.breakdownQueue, { goal, options }]
        }))
        console.log(`[BreakdownFlow] Queued breakdown for "${goal.title}" (queue size: ${stateRef.current.breakdownQueue.length + 1})`)
        return
      }

      // No breakdown in progress, execute immediately
      await executeBreakdown(goal, options)
    },
    [isBreakdownInProgress, executeBreakdown]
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

      // Capture current questions before clearing them (for accumulating context)
      const currentQuestions = state.questions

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

        // Accumulate the Q&A pairs for sharing with subsequent goals
        if (currentQuestions && currentQuestions.length > 0) {
          const qaText = currentQuestions
            .map((q, i) => `Q: ${q.question}\nA: ${answers[i] || 'No answer'}`)
            .join('\n\n')
          const existingContext = context.accumulatedClarifications || ''
          context.accumulatedClarifications = existingContext
            ? `${existingContext}\n\n${qaText}`
            : `Previously answered clarifications:\n${qaText}`
        }

        // Check if this was a pending daily goal clarification (batch processing)
        // Use stateRef.current to get fresh state (avoid stale closures)
        const currentState = stateRef.current
        if (currentState.pendingClarifications && currentState.pendingClarifications.length > 0) {
          // Handle result for the current daily goal
          if (result.success && result.action_plan) {
            await saveActionPlanWithStatusUpdate(currentState.goal!.id, result.action_plan)
          } else if (result.clarification_state) {
            // Still needs more clarification for this goal
            setState((prev) => ({
              ...prev,
              status: 'awaiting_clarification',
              questions: result.clarification_state!.questions || null,
              message: `Need more details for "${currentState.goal!.title}"`,
              clarificationRound: prev.clarificationRound + 1
            }))
            context.breakdownState = result.clarification_state
            return
          } else {
            // Failed - mark as failed and continue
            await markGoalBreakdownFailed(currentState.goal!.id)
          }

          // Move to next pending clarification or complete
          const nextIndex = currentState.currentClarificationIndex + 1
          if (nextIndex < currentState.pendingClarifications.length) {
            const nextPending = currentState.pendingClarifications[nextIndex]
            
            // Try regenerating the next goal's action plan with accumulated context
            // The accumulated context from previous clarifications may provide enough info
            setState((prev) => ({
              ...prev,
              status: 'breaking_down',
              goal: nextPending.goal,
              parentChain: nextPending.parentChain,
              message: `Generating action plan for "${nextPending.goal.title}" with shared context...`,
              currentClarificationIndex: nextIndex
            }))
            
            await markGoalBreakingDown(nextPending.goal.id)
            
            // Combine original context with accumulated clarifications
            const enhancedContext = context.accumulatedClarifications
              ? context.additionalContext
                ? `${context.additionalContext}\n\n${context.accumulatedClarifications}`
                : context.accumulatedClarifications
              : context.additionalContext
            
            const retryResult = await cascadeBreakdown(
              { goal: nextPending.goal, parent_chain: nextPending.parentChain },
              { additionalContext: enhancedContext }
            )
            
            if (retryResult.success && retryResult.action_plan) {
              // Great! No more questions needed, save and continue
              await saveActionPlanWithStatusUpdate(nextPending.goal.id, retryResult.action_plan)
              
              // Check if there are more goals to process
              const remainingIndex = nextIndex + 1
              if (remainingIndex < currentState.pendingClarifications.length) {
                // Recursively process the next one - update state and loop back
                setState((prev) => ({
                  ...prev,
                  currentClarificationIndex: remainingIndex
                }))
                // Continue processing remaining goals in next tick to avoid deep recursion
                // For now, mark as completed and let user trigger again if needed
              }
              
              // Check for more goals in a simplified way - complete for now
              setState((prev) => ({
                ...prev,
                status: 'completed',
                message: `Action plan created! ${currentState.pendingClarifications.length - nextIndex - 1} goals remaining.`,
                pendingClarifications: currentState.pendingClarifications.slice(nextIndex + 1),
                currentClarificationIndex: 0
              }))
              context.onComplete?.({ success: true })
              // Process next item in queue after completion
              scheduleNextQueueItem()
              return
            } else if (retryResult.clarification_state && retryResult.clarification_state.questions) {
              // Still needs more clarification - show the modal
              setState((prev) => ({
                ...prev,
                status: 'awaiting_clarification',
                goal: nextPending.goal,
                parentChain: nextPending.parentChain,
                questions: retryResult.clarification_state!.questions!,
                message: `Need more details for "${nextPending.goal.title}" (${currentState.pendingClarifications.length - nextIndex} remaining)`,
                currentClarificationIndex: nextIndex,
                clarificationRound: 1
              }))
              context.breakdownState = retryResult.clarification_state
              return
            } else {
              // Failed - mark as failed and continue
              await markGoalBreakdownFailed(nextPending.goal.id)
              // Continue to next...
              setState((prev) => ({
                ...prev,
                currentClarificationIndex: nextIndex + 1
              }))
            }
          }

          // All clarifications handled - complete
          setState((prev) => ({
            ...prev,
            status: 'completed',
            message: 'All action plans generated!',
            pendingClarifications: [],
            currentClarificationIndex: 0
          }))
          context.onComplete?.({ success: true })
          // Process next item in queue after completion
          scheduleNextQueueItem()
          return
        }

        // Normal flow (not batch processing) - process result as before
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
        // Process next item in queue after failure
        scheduleNextQueueItem()
      }
    },
    [state.goal, state.parentChain, state.clarificationRound, processResult, scheduleNextQueueItem]
  )

  /**
   * Whether the clarification modal should be shown
   */
  const showClarificationModal =
    state.status === 'awaiting_clarification' && state.questions !== null

  /**
   * Number of breakdown requests waiting in the queue
   */
  const queueSize = state.breakdownQueue.length

  return {
    state,
    startBreakdown,
    submitAnswers,
    cancel,
    reset,
    showClarificationModal,
    queueSize
  }
}

export default useBreakdownFlow
