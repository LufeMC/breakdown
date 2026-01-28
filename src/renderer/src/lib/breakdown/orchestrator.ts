/**
 * Goal Breakdown Orchestrator
 * Cascades goal breakdown from any horizon level down to Action Plans.
 *
 * Flow:
 * - Quarterly goal → Agent 0 → Monthly goals → recurse
 * - Monthly goal → Agent 0 → Weekly goals → recurse
 * - Weekly goal → Agent 0 → Daily goals → recurse
 * - Daily goal → Agent 1 + Agent 2 → Action Plan (terminal)
 */

import type {
  Goal,
  GoalHorizon,
  BreakdownStatus,
  GoalInsert
} from '@renderer/types/database'
import {
  breakdownGoal,
  breakdownGoalWithAnswers,
  getChildHorizon,
  canBreakdown,
  type GoalBreakdownInput,
  type GoalBreakdownOutput,
  type ParentGoalInfo,
  type ClarifyingQuestion,
  type SubGoalSuggestion
} from '@renderer/lib/agents/goalBreakdown'
import {
  generateActionPlan,
  generateActionPlanWithAnswers,
  type ActionPlanGeneratorInput,
  type GeneratedActionPlan,
  type ClarifyingQuestion as ActionPlanClarifyingQuestion
} from '@renderer/lib/agents/actionPlanGenerator'
import {
  optimizeActionPlan,
  type ActionPlanOptimizerInput,
  type OptimizedActionPlan
} from '@renderer/lib/agents/actionPlanOptimizer'

// ============================================================================
// Types
// ============================================================================

/**
 * Status callback to report progress during cascade breakdown
 */
export type BreakdownStatusCallback = (
  goalId: string,
  status: BreakdownStatus,
  message?: string
) => void

/**
 * Callback to handle clarifying questions during breakdown
 * Returns the user's answers to the questions
 */
export type ClarifyingQuestionsHandler = (
  goalId: string,
  questions: ClarifyingQuestion[]
) => Promise<string[]>

/**
 * Result of a sub-goal generation
 */
export interface SubGoalResult {
  /** The sub-goal suggestion from the AI */
  suggestion: SubGoalSuggestion
  /** The horizon level for this sub-goal */
  horizon: GoalHorizon
}

/**
 * Result of an Action Plan generation (for daily goals)
 */
export interface ActionPlanResult {
  /** The optimized action plan */
  plan: OptimizedActionPlan
  /** Total estimated minutes */
  total_minutes: number
  /** Any warnings from optimization */
  warnings: string[]
}

/**
 * A goal with its parent chain context
 */
export interface GoalWithContext {
  /** The goal to break down */
  goal: Goal
  /** Chain of parent goals from root to this goal's parent */
  parent_chain: ParentGoalInfo[]
}

/**
 * State of a breakdown operation (for handling clarification)
 */
export interface BreakdownState {
  /** The goal being broken down */
  goal: Goal
  /** Parent chain for context */
  parent_chain: ParentGoalInfo[]
  /** Whether we're waiting for clarification */
  needs_clarification: boolean
  /** Questions to ask the user (if needs_clarification) */
  questions?: ClarifyingQuestion[]
  /** Type of breakdown happening */
  type: 'goal_breakdown' | 'action_plan'
  /** Accumulated Q&A context from previous clarification rounds */
  accumulated_context?: string
}

/**
 * Result of a cascade breakdown operation
 */
export interface CascadeBreakdownResult {
  /** Whether the breakdown completed successfully */
  success: boolean
  /** The generated sub-goals (for non-daily goals) */
  sub_goals?: SubGoalResult[]
  /** The generated action plan (for daily goals) */
  action_plan?: ActionPlanResult
  /** Error message if breakdown failed */
  error?: string
  /** State if clarification is needed */
  clarification_state?: BreakdownState
}

/**
 * Options for the cascade breakdown
 */
export interface CascadeBreakdownOptions {
  /** Callback to report status changes */
  onStatusChange?: BreakdownStatusCallback
  /** Handler for clarifying questions (if not provided, breakdown will pause) */
  onClarifyingQuestions?: ClarifyingQuestionsHandler
  /** Additional context to append to the goal's context */
  additionalContext?: string
}

// ============================================================================
// Error Class
// ============================================================================

/**
 * Error thrown during cascade breakdown
 */
export class CascadeBreakdownError extends Error {
  constructor(
    message: string,
    public readonly goalId: string,
    public readonly stage: 'breakdown' | 'action_plan' | 'optimization',
    public readonly cause?: unknown
  ) {
    super(message)
    this.name = 'CascadeBreakdownError'
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Build the parent chain for a goal from an array of ancestor goals
 */
export function buildParentChain(ancestors: Goal[]): ParentGoalInfo[] {
  return ancestors.map((ancestor) => ({
    title: ancestor.title,
    horizon: ancestor.horizon,
    deadline: ancestor.deadline
  }))
}

/**
 * Convert a Goal to GoalBreakdownInput format
 */
function toBreakdownInput(
  goal: Goal,
  parentChain: ParentGoalInfo[],
  additionalContext?: string
): GoalBreakdownInput {
  const context = additionalContext
    ? goal.context
      ? `${goal.context}\n\n${additionalContext}`
      : additionalContext
    : goal.context

  return {
    goal_title: goal.title,
    horizon: goal.horizon,
    deadline: goal.deadline,
    confidence: goal.confidence_level,
    context,
    parent_chain: parentChain
  }
}

/**
 * Convert a Goal to ActionPlanGeneratorInput format
 */
function toActionPlanInput(
  goal: Goal,
  parentChain: ParentGoalInfo[],
  additionalContext?: string
): ActionPlanGeneratorInput {
  const context = additionalContext
    ? goal.context
      ? `${goal.context}\n\n${additionalContext}`
      : additionalContext
    : goal.context

  return {
    daily_goal_title: goal.title,
    deadline: goal.deadline,
    context,
    parent_chain: parentChain
  }
}

/**
 * Convert SubGoalSuggestion to GoalInsert format
 */
export function subGoalToInsert(
  suggestion: SubGoalSuggestion,
  parentGoal: Goal,
  userId: string
): GoalInsert {
  const childHorizon = getChildHorizon(parentGoal.horizon)
  if (!childHorizon) {
    throw new Error(`Cannot create sub-goal for daily goal`)
  }

  return {
    user_id: userId,
    parent_goal_id: parentGoal.id,
    title: suggestion.title,
    horizon: childHorizon,
    deadline: suggestion.suggested_deadline,
    confidence_level: null,
    context: suggestion.why,
    status: 'active',
    breakdown_status: 'pending',
    is_ai_generated: true
  }
}

// ============================================================================
// Core Breakdown Functions
// ============================================================================

/**
 * Break down a non-daily goal into sub-goals at the next lower horizon.
 *
 * @param goal - The goal to break down
 * @param parentChain - Chain of parent goals for context
 * @param options - Breakdown options
 * @returns The breakdown result with sub-goals or clarification state
 */
export async function breakdownGoalToSubGoals(
  goal: Goal,
  parentChain: ParentGoalInfo[],
  options: CascadeBreakdownOptions = {}
): Promise<CascadeBreakdownResult> {
  const { onStatusChange, onClarifyingQuestions, additionalContext } = options

  // Validate we can break down this goal
  if (!canBreakdown(goal.horizon)) {
    return {
      success: false,
      error: `Cannot break down a ${goal.horizon} goal. Use breakdownDailyGoalToActionPlan instead.`
    }
  }

  // Update status to breaking_down
  onStatusChange?.(goal.id, 'breaking_down', 'Starting goal breakdown...')

  try {
    const input = toBreakdownInput(goal, parentChain, additionalContext)
    const result = await breakdownGoal(input)
    const output = result.output

    // Handle needs_clarification
    if (output.needs_clarification && output.questions) {
      if (onClarifyingQuestions) {
        // Get answers and retry
        const answers = await onClarifyingQuestions(goal.id, output.questions)
        const retryResult = await breakdownGoalWithAnswers(input, output.questions, answers)

        // If still needs clarification, return the state
        if (retryResult.output.needs_clarification) {
          onStatusChange?.(goal.id, 'pending', 'Still needs clarification')
          return {
            success: false,
            clarification_state: {
              goal,
              parent_chain: parentChain,
              needs_clarification: true,
              questions: retryResult.output.questions,
              type: 'goal_breakdown'
            }
          }
        }

        // Use the retry result
        return processBreakdownOutput(goal, retryResult.output, onStatusChange)
      } else {
        // No handler, return state for UI to handle
        onStatusChange?.(goal.id, 'pending', 'Waiting for clarification')
        return {
          success: false,
          clarification_state: {
            goal,
            parent_chain: parentChain,
            needs_clarification: true,
            questions: output.questions,
            type: 'goal_breakdown'
          }
        }
      }
    }

    return processBreakdownOutput(goal, output, onStatusChange)
  } catch (error) {
    onStatusChange?.(goal.id, 'failed', `Breakdown failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    throw new CascadeBreakdownError(
      `Failed to break down goal "${goal.title}"`,
      goal.id,
      'breakdown',
      error
    )
  }
}

/**
 * Process a successful breakdown output into a result
 */
function processBreakdownOutput(
  goal: Goal,
  output: GoalBreakdownOutput,
  onStatusChange?: BreakdownStatusCallback
): CascadeBreakdownResult {
  const childHorizon = getChildHorizon(goal.horizon)!
  const subGoals: SubGoalResult[] = output.sub_goals.map((suggestion) => ({
    suggestion,
    horizon: childHorizon
  }))

  onStatusChange?.(goal.id, 'ready', `Generated ${subGoals.length} sub-goals`)

  return {
    success: true,
    sub_goals: subGoals
  }
}

/**
 * Break down a daily goal into an Action Plan.
 *
 * @param goal - The daily goal to convert to an Action Plan
 * @param parentChain - Chain of parent goals for context
 * @param options - Breakdown options
 * @returns The breakdown result with action plan or clarification state
 */
export async function breakdownDailyGoalToActionPlan(
  goal: Goal,
  parentChain: ParentGoalInfo[],
  options: CascadeBreakdownOptions = {}
): Promise<CascadeBreakdownResult> {
  const { onStatusChange, onClarifyingQuestions, additionalContext } = options

  // Validate this is a daily goal
  if (goal.horizon !== 'daily') {
    return {
      success: false,
      error: `Expected a daily goal, got ${goal.horizon}. Use breakdownGoalToSubGoals instead.`
    }
  }

  // Update status to breaking_down
  onStatusChange?.(goal.id, 'breaking_down', 'Generating Action Plan...')

  try {
    const input = toActionPlanInput(goal, parentChain, additionalContext)
    const result = await generateActionPlan(input)
    const output = result.output

    // Handle needs_clarification
    if (output.needs_clarification && output.questions) {
      if (onClarifyingQuestions) {
        // Get answers and retry
        const answers = await onClarifyingQuestions(goal.id, output.questions)
        const retryResult = await generateActionPlanWithAnswers(
          input,
          output.questions,
          answers
        )

        // If still needs clarification, return the state
        if (retryResult.output.needs_clarification) {
          onStatusChange?.(goal.id, 'pending', 'Still needs clarification')
          return {
            success: false,
            clarification_state: {
              goal,
              parent_chain: parentChain,
              needs_clarification: true,
              questions: retryResult.output.questions as ClarifyingQuestion[],
              type: 'action_plan'
            }
          }
        }

        // Optimize and return
        return await optimizeAndReturnActionPlan(
          goal,
          retryResult.output.action_plan,
          onStatusChange
        )
      } else {
        // No handler, return state for UI to handle
        onStatusChange?.(goal.id, 'pending', 'Waiting for clarification')
        return {
          success: false,
          clarification_state: {
            goal,
            parent_chain: parentChain,
            needs_clarification: true,
            questions: output.questions as ClarifyingQuestion[],
            type: 'action_plan'
          }
        }
      }
    }

    // Optimize and return
    return await optimizeAndReturnActionPlan(goal, output.action_plan, onStatusChange)
  } catch (error) {
    const stage = error instanceof CascadeBreakdownError ? error.stage : 'action_plan'
    onStatusChange?.(goal.id, 'failed', `Action Plan generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    throw new CascadeBreakdownError(
      `Failed to generate Action Plan for goal "${goal.title}"`,
      goal.id,
      stage,
      error
    )
  }
}

/**
 * Get the current date in YYYY-MM-DD format (local timezone)
 */
function getCurrentDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Optimize an action plan and return the result
 */
async function optimizeAndReturnActionPlan(
  goal: Goal,
  generatedPlan: GeneratedActionPlan,
  onStatusChange?: BreakdownStatusCallback
): Promise<CascadeBreakdownResult> {
  onStatusChange?.(goal.id, 'breaking_down', 'Optimizing Action Plan...')

  try {
    const optimizerInput: ActionPlanOptimizerInput = {
      action_plan: generatedPlan,
      current_date: getCurrentDateString(),
      deadline: goal.deadline
    }
    const optimizerResult = await optimizeActionPlan(optimizerInput)
    const optimizedOutput = optimizerResult.output

    // Even if not valid, we return the optimized plan with warnings
    const warnings = [
      ...optimizedOutput.issues.map((i) => i.description),
      ...optimizedOutput.warnings.map((w) => w.description)
    ]

    if (!optimizedOutput.is_valid) {
      onStatusChange?.(goal.id, 'ready', `Action Plan generated with issues: ${warnings.join(', ')}`)
    } else if (warnings.length > 0) {
      onStatusChange?.(goal.id, 'ready', `Action Plan generated with warnings`)
    } else {
      onStatusChange?.(goal.id, 'ready', 'Action Plan generated successfully')
    }

    return {
      success: true,
      action_plan: {
        plan: optimizedOutput.optimized_plan,
        total_minutes: optimizedOutput.total_minutes,
        warnings
      }
    }
  } catch (error) {
    throw new CascadeBreakdownError(
      `Failed to optimize Action Plan for goal "${goal.title}"`,
      goal.id,
      'optimization',
      error
    )
  }
}

// ============================================================================
// Cascade Breakdown
// ============================================================================

/**
 * Recursively breaks down a goal from any horizon level to Action Plans.
 *
 * This is the main entry point for the breakdown orchestrator. It will:
 * 1. Break down the goal into sub-goals (if not daily)
 * 2. Recursively break down each sub-goal
 * 3. Generate Action Plans for daily goals
 *
 * Note: This function only generates the sub-goals and action plans.
 * The caller is responsible for saving them to the database (see US-022).
 *
 * @param goalWithContext - The goal to break down with its parent chain
 * @param options - Breakdown options including callbacks
 * @returns The cascade breakdown result
 *
 * @example
 * ```typescript
 * const result = await cascadeBreakdown(
 *   {
 *     goal: quarterlyGoal,
 *     parent_chain: []
 *   },
 *   {
 *     onStatusChange: (goalId, status, message) => {
 *       console.log(`Goal ${goalId}: ${status} - ${message}`)
 *     },
 *     onClarifyingQuestions: async (goalId, questions) => {
 *       // Show questions to user and get answers
 *       return await showQuestionsModal(questions)
 *     }
 *   }
 * )
 *
 * if (result.success) {
 *   if (result.sub_goals) {
 *     // Save sub-goals to database
 *     for (const subGoal of result.sub_goals) {
 *       await saveSubGoal(subGoal)
 *     }
 *   }
 *   if (result.action_plan) {
 *     // Save action plan to database
 *     await saveActionPlan(result.action_plan)
 *   }
 * }
 * ```
 */
export async function cascadeBreakdown(
  goalWithContext: GoalWithContext,
  options: CascadeBreakdownOptions = {}
): Promise<CascadeBreakdownResult> {
  const { goal, parent_chain } = goalWithContext

  // Daily goals go directly to Action Plan generation
  if (goal.horizon === 'daily') {
    return breakdownDailyGoalToActionPlan(goal, parent_chain, options)
  }

  // Non-daily goals get broken down into sub-goals
  return breakdownGoalToSubGoals(goal, parent_chain, options)
}

/**
 * Continue a breakdown after clarification has been provided.
 *
 * @param state - The clarification state from a previous breakdown attempt
 * @param answers - The user's answers to the clarifying questions
 * @param options - Breakdown options
 * @returns The cascade breakdown result
 */
export async function continueBreakdownWithAnswers(
  state: BreakdownState,
  answers: string[],
  options: CascadeBreakdownOptions = {}
): Promise<CascadeBreakdownResult> {
  const { goal, parent_chain, questions, type, accumulated_context } = state
  const { onStatusChange, additionalContext } = options

  if (!questions || questions.length === 0) {
    return {
      success: false,
      error: 'No questions to answer'
    }
  }

  // Build Q&A context from this round
  const thisRoundQA = questions
    .map((q, i) => `Q: ${q.question}\nA: ${answers[i] || 'No answer provided'}`)
    .join('\n\n')

  // Accumulate context from previous rounds + this round
  const newAccumulatedContext = accumulated_context
    ? `${accumulated_context}\n\n${thisRoundQA}`
    : thisRoundQA

  // Combine all context: original additionalContext + accumulated Q&A
  const fullContext = additionalContext
    ? `${additionalContext}\n\n## Clarification\n${newAccumulatedContext}`
    : `## Clarification\n${newAccumulatedContext}`

  onStatusChange?.(goal.id, 'breaking_down', 'Processing answers...')

  try {
    if (type === 'goal_breakdown') {
      // Pass accumulated context directly instead of relying on breakdownGoalWithAnswers
      const input = toBreakdownInput(goal, parent_chain, fullContext)
      
      // Call breakdownGoal directly with the full accumulated context
      const result = await breakdownGoal(input)

      if (result.output.needs_clarification) {
        onStatusChange?.(goal.id, 'pending', 'Additional clarification needed')
        return {
          success: false,
          clarification_state: {
            goal,
            parent_chain,
            needs_clarification: true,
            questions: result.output.questions,
            type: 'goal_breakdown',
            accumulated_context: newAccumulatedContext // Preserve accumulated context
          }
        }
      }

      return processBreakdownOutput(goal, result.output, onStatusChange)
    } else {
      // action_plan type
      // Pass accumulated context directly
      const input = toActionPlanInput(goal, parent_chain, fullContext)
      
      // Call generateActionPlan directly with the full accumulated context
      const result = await generateActionPlan(input)

      if (result.output.needs_clarification) {
        onStatusChange?.(goal.id, 'pending', 'Additional clarification needed')
        return {
          success: false,
          clarification_state: {
            goal,
            parent_chain,
            needs_clarification: true,
            questions: result.output.questions as ClarifyingQuestion[],
            type: 'action_plan',
            accumulated_context: newAccumulatedContext // Preserve accumulated context
          }
        }
      }

      return await optimizeAndReturnActionPlan(goal, result.output.action_plan, onStatusChange)
    }
  } catch (error) {
    const stage = type === 'goal_breakdown' ? 'breakdown' : 'action_plan'
    onStatusChange?.(goal.id, 'failed', `Breakdown failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    throw new CascadeBreakdownError(
      `Failed to continue breakdown for goal "${goal.title}"`,
      goal.id,
      stage,
      error
    )
  }
}

/**
 * Recursively cascade breakdown for a goal and all its generated sub-goals.
 *
 * This is a full recursive breakdown that will:
 * 1. Break down the initial goal
 * 2. For each sub-goal, recursively call this function
 * 3. Continue until all daily goals have Action Plans
 *
 * Note: This function is more aggressive and will try to break down everything.
 * For interactive use cases, prefer cascadeBreakdown + manual recursion.
 *
 * @param goalWithContext - The goal to fully break down
 * @param userId - User ID for creating sub-goals
 * @param saveSubGoals - Callback to save sub-goals to database (returns saved goals with IDs)
 * @param saveActionPlan - Callback to save action plan to database
 * @param options - Breakdown options
 * @returns Object with all results and any errors
 */
export async function fullCascadeBreakdown(
  goalWithContext: GoalWithContext,
  userId: string,
  saveSubGoals: (goals: GoalInsert[]) => Promise<Goal[]>,
  saveActionPlan: (goalId: string, plan: ActionPlanResult) => Promise<void>,
  options: CascadeBreakdownOptions = {}
): Promise<{
  completed: boolean
  errors: CascadeBreakdownError[]
  clarification_states: BreakdownState[]
}> {
  const errors: CascadeBreakdownError[] = []
  const clarificationStates: BreakdownState[] = []
  const { goal, parent_chain } = goalWithContext

  // Break down the current goal
  const result = await cascadeBreakdown(goalWithContext, options)

  if (!result.success) {
    if (result.clarification_state) {
      clarificationStates.push(result.clarification_state)
    } else if (result.error) {
      errors.push(
        new CascadeBreakdownError(
          result.error,
          goal.id,
          goal.horizon === 'daily' ? 'action_plan' : 'breakdown'
        )
      )
    }
    return { completed: false, errors, clarification_states: clarificationStates }
  }

  // Handle daily goal (action plan generated)
  if (result.action_plan) {
    try {
      await saveActionPlan(goal.id, result.action_plan)
    } catch (error) {
      errors.push(
        new CascadeBreakdownError(
          `Failed to save action plan: ${error instanceof Error ? error.message : 'Unknown'}`,
          goal.id,
          'action_plan',
          error
        )
      )
      return { completed: false, errors, clarification_states: clarificationStates }
    }
    return { completed: true, errors, clarification_states: clarificationStates }
  }

  // Handle non-daily goal (sub-goals generated)
  if (result.sub_goals && result.sub_goals.length > 0) {
    // Convert suggestions to inserts
    const goalInserts = result.sub_goals.map((sg) =>
      subGoalToInsert(sg.suggestion, goal, userId)
    )

    // Save sub-goals
    let savedGoals: Goal[]
    try {
      savedGoals = await saveSubGoals(goalInserts)
    } catch (error) {
      errors.push(
        new CascadeBreakdownError(
          `Failed to save sub-goals: ${error instanceof Error ? error.message : 'Unknown'}`,
          goal.id,
          'breakdown',
          error
        )
      )
      return { completed: false, errors, clarification_states: clarificationStates }
    }

    // Build new parent chain for sub-goals
    const newParentChain: ParentGoalInfo[] = [
      ...parent_chain,
      {
        title: goal.title,
        horizon: goal.horizon,
        deadline: goal.deadline
      }
    ]

    // Recursively break down each saved sub-goal
    let allCompleted = true
    for (const savedGoal of savedGoals) {
      const subResult = await fullCascadeBreakdown(
        { goal: savedGoal, parent_chain: newParentChain },
        userId,
        saveSubGoals,
        saveActionPlan,
        options
      )

      if (!subResult.completed) {
        allCompleted = false
      }
      errors.push(...subResult.errors)
      clarificationStates.push(...subResult.clarification_states)
    }

    return { completed: allCompleted, errors, clarification_states: clarificationStates }
  }

  // Shouldn't reach here, but handle gracefully
  return { completed: true, errors, clarification_states: clarificationStates }
}
