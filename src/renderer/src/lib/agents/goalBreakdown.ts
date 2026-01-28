/**
 * Goal Breakdown Agent (Agent 0)
 * Breaks down higher-horizon goals into sub-goals at the next lower horizon level.
 * Quarterly -> Monthly -> Weekly -> Daily
 */

import type { GoalHorizon } from '@renderer/types/database'
import { getJSONCompletion, LLMError, isLLMConfigured } from '@renderer/lib/llm'

// ============================================================================
// Input Types
// ============================================================================

/**
 * Parent goal information in the ancestor chain
 */
export interface ParentGoalInfo {
  title: string
  horizon: GoalHorizon
  deadline: string | null
}

/**
 * Input for the Goal Breakdown Agent
 */
export interface GoalBreakdownInput {
  /** Title of the goal to break down */
  goal_title: string
  /** Current horizon level of the goal */
  horizon: GoalHorizon
  /** Optional deadline for the goal */
  deadline: string | null
  /** User's confidence level ('I know how' or 'I need help') */
  confidence: string | null
  /** Additional context provided by the user */
  context: string | null
  /** Chain of parent goals from root to this goal's parent */
  parent_chain: ParentGoalInfo[]
}

// ============================================================================
// Output Types
// ============================================================================

/**
 * A suggested sub-goal from the breakdown
 */
export interface SubGoalSuggestion {
  /** Title of the suggested sub-goal */
  title: string
  /** Suggested deadline for this sub-goal */
  suggested_deadline: string | null
  /** Explanation of why this sub-goal helps achieve the parent goal */
  why: string
}

/**
 * A clarifying question when the goal is ambiguous
 */
export interface ClarifyingQuestion {
  /** The question to ask */
  question: string
  /** Suggested options (A, B, C, D style) */
  options: string[]
}

/**
 * Output from the Goal Breakdown Agent
 */
export interface GoalBreakdownOutput {
  /** Whether clarification is needed before breakdown */
  needs_clarification: boolean
  /** Questions to ask if clarification is needed */
  questions?: ClarifyingQuestion[]
  /** Generated sub-goals (empty if needs_clarification is true) */
  sub_goals: SubGoalSuggestion[]
}

// ============================================================================
// Horizon Helpers
// ============================================================================

/**
 * Map of horizons to their child horizons
 */
const HORIZON_CHILDREN: Record<GoalHorizon, GoalHorizon | null> = {
  quarterly: 'monthly',
  monthly: 'weekly',
  weekly: 'daily',
  daily: null
}

/**
 * Get the child horizon for a given horizon
 */
export function getChildHorizon(horizon: GoalHorizon): GoalHorizon | null {
  return HORIZON_CHILDREN[horizon]
}

/**
 * Check if a goal can be broken down (not a daily goal)
 */
export function canBreakdown(horizon: GoalHorizon): boolean {
  return horizon !== 'daily'
}

// ============================================================================
// System Prompt
// ============================================================================

/**
 * System prompt for the Goal Breakdown Agent
 */
export const GOAL_BREAKDOWN_SYSTEM_PROMPT = `You are a goal breakdown expert. Your role is to help users break down their goals into smaller, more actionable sub-goals.

## Your Task
Given a goal at a specific horizon level, break it down into sub-goals at the NEXT LOWER horizon level:
- Quarterly goals → Monthly sub-goals
- Monthly goals → Weekly sub-goals
- Weekly goals → Daily sub-goals

## Rules for Creating Sub-Goals

1. **Quantity**: Generate 2-5 sub-goals. Aim for 3-4 in most cases.

2. **Specificity**: Each sub-goal must be SPECIFIC, not generic.
   - BAD: "Make progress on the project"
   - GOOD: "Complete the user authentication module"

3. **Collectively Exhaustive**: The sub-goals together should cover everything needed to achieve the parent goal. If someone completes all sub-goals, they should have achieved the parent goal.

4. **Mutually Exclusive**: Sub-goals should not overlap. Each sub-goal addresses a distinct aspect of the parent goal.

5. **Appropriate Scope**: Sub-goals should be achievable within their horizon timeframe:
   - Monthly sub-goals: ~4 weeks of work
   - Weekly sub-goals: ~1 week of work
   - Daily sub-goals: ~1 day of work (what can become an Action Plan)

6. **Action-Oriented**: Each sub-goal should describe a concrete outcome or deliverable.

7. **Context-Aware**: Consider any context provided about the goal, and maintain consistency with the parent goal chain.

## When to Ask Clarifying Questions

If the goal is too vague or ambiguous to create meaningful sub-goals, set needs_clarification to true and provide questions. Ask for clarification when:
- The goal could mean multiple different things
- Key information is missing (e.g., scope, target audience, technology choices)
- The user's confidence is low and the goal lacks sufficient detail

Questions should:
- Be specific and focused
- Provide 3-4 lettered options (A, B, C, D)
- Help narrow down the scope or approach

## Response Format

Always respond with valid JSON in this exact structure:
{
  "needs_clarification": boolean,
  "questions": [  // Only include if needs_clarification is true
    {
      "question": "string",
      "options": ["A) option", "B) option", "C) option", "D) option"]
    }
  ],
  "sub_goals": [  // Include 2-5 sub-goals if needs_clarification is false
    {
      "title": "string - specific, actionable sub-goal title",
      "suggested_deadline": "YYYY-MM-DD or null",
      "why": "string - brief explanation of why this helps achieve the parent goal"
    }
  ]
}

If needs_clarification is true, sub_goals should be an empty array.
If needs_clarification is false, questions should not be included.`

/**
 * Generate the user prompt for goal breakdown
 */
export function generateBreakdownUserPrompt(input: GoalBreakdownInput): string {
  const childHorizon = getChildHorizon(input.horizon)

  let prompt = `Please break down the following ${input.horizon} goal into ${childHorizon} sub-goals.\n\n`

  prompt += `## Goal to Break Down\n`
  prompt += `Title: ${input.goal_title}\n`
  prompt += `Horizon: ${input.horizon}\n`

  if (input.deadline) {
    prompt += `Deadline: ${input.deadline}\n`
  }

  if (input.confidence) {
    prompt += `User Confidence: ${input.confidence}\n`
  }

  if (input.context) {
    prompt += `\n## Additional Context\n${input.context}\n`
  }

  if (input.parent_chain.length > 0) {
    prompt += `\n## Parent Goal Chain (from root to parent)\n`
    input.parent_chain.forEach((parent, index) => {
      prompt += `${index + 1}. [${parent.horizon}] ${parent.title}`
      if (parent.deadline) {
        prompt += ` (deadline: ${parent.deadline})`
      }
      prompt += `\n`
    })
  }

  prompt += `\nGenerate ${childHorizon} sub-goals that together will accomplish this ${input.horizon} goal.`

  return prompt
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Result of a goal breakdown operation
 */
export interface GoalBreakdownResult {
  /** The breakdown output from the LLM */
  output: GoalBreakdownOutput
  /** Token usage statistics */
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

/**
 * Type guard to validate GoalBreakdownOutput structure
 */
export function isValidGoalBreakdownOutput(response: unknown): response is GoalBreakdownOutput {
  if (typeof response !== 'object' || response === null) {
    return false
  }

  const obj = response as Record<string, unknown>

  // Check needs_clarification is boolean
  if (typeof obj.needs_clarification !== 'boolean') {
    return false
  }

  // Check sub_goals is array
  if (!Array.isArray(obj.sub_goals)) {
    return false
  }

  // If needs clarification, validate questions
  if (obj.needs_clarification) {
    if (!Array.isArray(obj.questions) || obj.questions.length === 0) {
      return false
    }
    for (const q of obj.questions) {
      if (typeof q !== 'object' || q === null) return false
      const question = q as Record<string, unknown>
      if (typeof question.question !== 'string') return false
      if (!Array.isArray(question.options) || question.options.length < 2) return false
    }
  }

  // If not needing clarification, validate sub_goals
  if (!obj.needs_clarification) {
    if (obj.sub_goals.length < 2 || obj.sub_goals.length > 5) {
      return false
    }
    for (const sg of obj.sub_goals) {
      if (typeof sg !== 'object' || sg === null) return false
      const subGoal = sg as Record<string, unknown>
      if (typeof subGoal.title !== 'string' || subGoal.title.length === 0) return false
      if (subGoal.suggested_deadline !== null && typeof subGoal.suggested_deadline !== 'string') return false
      if (typeof subGoal.why !== 'string') return false
    }
  }

  return true
}

// ============================================================================
// Main Function
// ============================================================================

/**
 * Error thrown when the Goal Breakdown Agent encounters an issue
 */
export class GoalBreakdownError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown
  ) {
    super(message)
    this.name = 'GoalBreakdownError'
  }
}

/**
 * Breaks down a goal into sub-goals at the next lower horizon level.
 *
 * This function calls the LLM to analyze the goal and either:
 * 1. Return clarifying questions if the goal is too vague
 * 2. Return 2-5 sub-goals at the next lower horizon level
 *
 * @param input - The goal data to break down
 * @returns The breakdown result with sub-goals or clarifying questions
 * @throws GoalBreakdownError if the breakdown fails
 * @throws LLMError if the LLM call fails
 *
 * @example
 * ```typescript
 * const result = await breakdownGoal({
 *   goal_title: 'Launch MVP',
 *   horizon: 'quarterly',
 *   deadline: '2024-03-31',
 *   confidence: 'I need help',
 *   context: 'Building a task management app',
 *   parent_chain: []
 * })
 *
 * if (result.output.needs_clarification) {
 *   // Show questions to user
 *   console.log(result.output.questions)
 * } else {
 *   // Use the generated sub-goals
 *   console.log(result.output.sub_goals)
 * }
 * ```
 */
export async function breakdownGoal(input: GoalBreakdownInput): Promise<GoalBreakdownResult> {
  // Validate that we can break down this goal
  if (!canBreakdown(input.horizon)) {
    throw new GoalBreakdownError(
      `Cannot break down a ${input.horizon} goal. Daily goals should be converted to Action Plans instead.`
    )
  }

  // Check if LLM is configured
  if (!isLLMConfigured()) {
    throw new GoalBreakdownError(
      'OpenAI API key is not configured. Please set VITE_OPENAI_API_KEY in your .env file.'
    )
  }

  // Generate the user prompt
  const userPrompt = generateBreakdownUserPrompt(input)

  try {
    // Call the LLM with validation
    // maxTokens set to ensure long responses (many sub-goals) don't get truncated
    const result = await getJSONCompletion<GoalBreakdownOutput>({
      systemPrompt: GOAL_BREAKDOWN_SYSTEM_PROMPT,
      userPrompt,
      validate: isValidGoalBreakdownOutput,
      maxTokens: 8192
    })

    return {
      output: result.data,
      usage: result.usage
    }
  } catch (error) {
    // Re-throw LLM errors as-is
    if (error instanceof LLMError) {
      throw error
    }

    // Wrap other errors
    throw new GoalBreakdownError('Failed to break down goal', error)
  }
}

/**
 * Breaks down a goal with additional context from user answers to clarifying questions.
 *
 * This is used when the first breakdown attempt returned needs_clarification: true
 * and the user has answered the questions.
 *
 * @param input - The original goal data
 * @param questions - The clarifying questions that were asked
 * @param answers - The user's answers to the questions
 * @returns The breakdown result with sub-goals
 */
export async function breakdownGoalWithAnswers(
  input: GoalBreakdownInput,
  questions: ClarifyingQuestion[],
  answers: string[]
): Promise<GoalBreakdownResult> {
  // Build additional context from questions and answers
  const qaContext = questions
    .map((q, i) => `Q: ${q.question}\nA: ${answers[i] || 'No answer provided'}`)
    .join('\n\n')

  // Append the Q&A to the context
  const updatedInput: GoalBreakdownInput = {
    ...input,
    context: input.context
      ? `${input.context}\n\n## Clarification\n${qaContext}`
      : `## Clarification\n${qaContext}`
  }

  // Call breakdownGoal with the updated context
  return breakdownGoal(updatedInput)
}
