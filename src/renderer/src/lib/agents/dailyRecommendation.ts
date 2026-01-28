/**
 * Daily Recommendation Agent (Agent 3)
 * Generates prioritized recommendations for which Action Plans to work on today.
 * Considers user's energy level, deadlines, momentum, and strategic value.
 */

import type { EnergyLevel, KanbanStatus } from '@renderer/types/database'

// ============================================================================
// Input Types
// ============================================================================

/**
 * Summary of an active Action Plan for recommendation
 */
export interface ActiveActionPlanSummary {
  /** Action Plan ID */
  id: string
  /** The daily goal title */
  daily_goal_title: string
  /** Parent goal chain (Weekly > Monthly > Quarterly) */
  parent_chain: string[]
  /** Current Kanban status */
  kanban_status: KanbanStatus
  /** Deadline if set */
  deadline: string | null
  /** Progress percentage (0-100) */
  progress_percent: number
  /** Progress substate */
  substate: 'not_started' | 'just_started' | 'midway' | 'almost_done' | 'completed'
  /** Total estimated minutes for remaining tasks */
  remaining_minutes: number
  /** Number of days since last activity (0 if worked on today) */
  days_since_activity: number
  /** Average energy level required for remaining tasks */
  average_energy: EnergyLevel
}

/**
 * Summary of a completed Action Plan from yesterday
 */
export interface CompletedActionPlanSummary {
  /** Action Plan ID */
  id: string
  /** The daily goal title */
  daily_goal_title: string
  /** Parent goal chain */
  parent_chain: string[]
}

/**
 * An Action Plan that appears to be stuck
 */
export interface StuckItemSummary {
  /** Action Plan ID */
  id: string
  /** The daily goal title */
  daily_goal_title: string
  /** Why it appears stuck (e.g., "In progress for 5 days with no task completions") */
  stuck_reason: string
  /** Progress percentage */
  progress_percent: number
}

/**
 * Input for the Daily Recommendation Agent
 */
export interface DailyRecommendationInput {
  /** User's energy level for today */
  energy_level: EnergyLevel
  /** List of active (non-completed) Action Plans */
  active_action_plans: ActiveActionPlanSummary[]
  /** Action Plans completed yesterday (for momentum) */
  yesterday_completed: CompletedActionPlanSummary[]
  /** Action Plans that appear stuck */
  stuck_items: StuckItemSummary[]
}

// ============================================================================
// Output Types
// ============================================================================

/**
 * Energy match indicator for a recommendation
 */
export type EnergyMatch = 'good' | 'okay' | 'stretch'

/**
 * A single recommendation from the agent
 */
export interface Recommendation {
  /** The Action Plan ID being recommended */
  action_plan_id: string
  /** Human-readable reason why this is recommended today */
  reason: string
  /** Priority order (1 = highest priority) */
  priority: number
  /** How well this matches the user's energy level */
  energy_match: EnergyMatch
}

/**
 * Output from the Daily Recommendation Agent
 */
export interface DailyRecommendationOutput {
  /** Prioritized list of recommendations (3-5 items) */
  recommendations: Recommendation[]
  /** Brief summary of today's focus areas */
  summary: string
}

// ============================================================================
// Constants
// ============================================================================

/** Minimum number of recommendations to generate */
export const MIN_RECOMMENDATIONS = 3

/** Maximum number of recommendations to generate */
export const MAX_RECOMMENDATIONS = 5

/** Days threshold to consider an item "stuck" */
export const STUCK_DAYS_THRESHOLD = 3

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Determine energy match between user's energy and task requirements
 */
export function determineEnergyMatch(
  userEnergy: EnergyLevel,
  taskEnergy: EnergyLevel
): EnergyMatch {
  if (userEnergy === taskEnergy) {
    return 'good'
  }

  // User has more energy than needed - good match
  if (
    (userEnergy === 'high' && taskEnergy === 'medium') ||
    (userEnergy === 'high' && taskEnergy === 'low') ||
    (userEnergy === 'medium' && taskEnergy === 'low')
  ) {
    return 'good'
  }

  // Slight mismatch - okay
  if (
    (userEnergy === 'medium' && taskEnergy === 'high') ||
    (userEnergy === 'low' && taskEnergy === 'medium')
  ) {
    return 'okay'
  }

  // Low energy trying high energy task - stretch
  return 'stretch'
}

/**
 * Check if a deadline is within N days
 */
export function isDeadlineWithinDays(deadline: string | null, days: number): boolean {
  if (!deadline) return false

  const deadlineDate = new Date(deadline)
  const today = new Date()
  const diffTime = deadlineDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  return diffDays >= 0 && diffDays <= days
}

/**
 * Check if a deadline is overdue
 */
export function isDeadlineOverdue(deadline: string | null): boolean {
  if (!deadline) return false

  const deadlineDate = new Date(deadline)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return deadlineDate < today
}

// ============================================================================
// System Prompt
// ============================================================================

/**
 * System prompt for the Daily Recommendation Agent
 */
export const DAILY_RECOMMENDATION_SYSTEM_PROMPT = `You are a Daily Recommendation Agent for a goal management app. Your role is to analyze a user's active Action Plans and suggest what they should work on today, based on their energy level and various prioritization factors.

## Prioritization Factors (in rough order of importance)

1. **Deadline Proximity**: Items due soon or overdue should be prioritized
   - Overdue items are highest priority
   - Items due within 2 days are high priority
   - Items due within 7 days are medium priority

2. **Energy Match**: Match tasks to user's current energy level
   - If user has HIGH energy: prioritize challenging tasks, deep work items
   - If user has MEDIUM energy: balanced mix, moderate complexity
   - If user has LOW energy: routine tasks, simple items, quick wins

3. **Momentum**: Continue progress on items that have recent activity
   - "Almost done" items (67-99%) - finish what you started
   - Items worked on yesterday - maintain momentum
   - New items from the same parent goal as yesterday's completions

4. **Strategic Value**: Consider the bigger picture
   - Items connected to quarterly goals with upcoming deadlines
   - Items that unblock other work (dependencies)
   - Balance between different quarterly goals (avoid tunnel vision)

5. **Unsticking**: Help users move forward on stuck items
   - Items with no progress for 3+ days
   - Start with small wins to build momentum

## Energy Match Indicators

- **good**: Task energy requirement matches or is below user's energy level
- **okay**: Slight mismatch (user can push a bit)
- **stretch**: Significant mismatch (user is pushing hard, may struggle)

## Response Format

Always respond with valid JSON in this exact structure:
{
  "recommendations": [
    {
      "action_plan_id": "uuid-of-action-plan",
      "reason": "Why this is recommended today (1-2 sentences)",
      "priority": 1,
      "energy_match": "good" | "okay" | "stretch"
    }
  ],
  "summary": "Brief 1-2 sentence summary of today's focus"
}

## Important Rules

1. Return exactly 3-5 recommendations, prioritized from 1 (most important) to N
2. Every recommendation MUST include a reason that explains WHY today
3. Never recommend completed Action Plans
4. If there are fewer than 3 active plans, return all of them
5. The summary should be encouraging and actionable
6. Consider the user's energy level in EVERY recommendation's reason

## Example Reasons (Good)

- "Due tomorrow and 85% complete - let's finish this one!"
- "Matches your high energy today and unblocks your quarterly goal"
- "Quick win at 90% complete - great momentum builder"
- "Been stuck for 4 days - a fresh start with low-energy tasks today"

## Example Reasons (Bad - Too Generic)

- "This is an important task" (no context)
- "You should work on this" (no reason)
- "It's a good idea" (meaningless)

## Example Summary (Good)

- "Focus on finishing 'Launch MVP' today - you're so close! Then tackle some quick wins to maintain momentum."
- "Low energy day? Start with the review tasks, then see how you feel about the bigger items."
- "Two deadlines this week - prioritize the presentation prep, then chip away at the API integration."`

/**
 * Generate the user prompt for daily recommendations
 */
export function generateRecommendationUserPrompt(input: DailyRecommendationInput): string {
  let prompt = `Please recommend what I should work on today.\n\n`

  prompt += `## My Energy Level Today: ${input.energy_level.toUpperCase()}\n\n`

  if (input.yesterday_completed.length > 0) {
    prompt += `## Yesterday I Completed:\n`
    input.yesterday_completed.forEach((item) => {
      prompt += `- ${item.daily_goal_title} (${item.parent_chain.join(' > ')})\n`
    })
    prompt += `\n`
  }

  if (input.stuck_items.length > 0) {
    prompt += `## Items That Seem Stuck:\n`
    input.stuck_items.forEach((item) => {
      prompt += `- ${item.daily_goal_title}: ${item.stuck_reason} (${item.progress_percent}% done)\n`
    })
    prompt += `\n`
  }

  prompt += `## Active Action Plans:\n\n`

  if (input.active_action_plans.length === 0) {
    prompt += `No active action plans.\n`
  } else {
    input.active_action_plans.forEach((plan) => {
      prompt += `### ${plan.daily_goal_title}\n`
      prompt += `- ID: ${plan.id}\n`
      prompt += `- Goal Chain: ${plan.parent_chain.join(' > ')}\n`
      prompt += `- Status: ${plan.kanban_status}\n`
      prompt += `- Progress: ${plan.progress_percent}% (${plan.substate})\n`
      prompt += `- Time Remaining: ~${plan.remaining_minutes} min\n`
      prompt += `- Avg Energy Needed: ${plan.average_energy}\n`
      if (plan.deadline) {
        const isOverdue = isDeadlineOverdue(plan.deadline)
        const isUrgent = isDeadlineWithinDays(plan.deadline, 2)
        prompt += `- Deadline: ${plan.deadline}${isOverdue ? ' ⚠️ OVERDUE' : isUrgent ? ' ⚠️ DUE SOON' : ''}\n`
      }
      if (plan.days_since_activity > 0) {
        prompt += `- Days Since Activity: ${plan.days_since_activity}\n`
      }
      prompt += `\n`
    })
  }

  prompt += `Based on my energy level and the above context, what should I focus on today? Give me ${MIN_RECOMMENDATIONS}-${MAX_RECOMMENDATIONS} prioritized recommendations with specific reasons.`

  return prompt
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Result of a daily recommendation operation
 */
export interface DailyRecommendationResult {
  /** The recommendation output from the LLM */
  output: DailyRecommendationOutput
  /** Token usage statistics */
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

/**
 * Type guard to validate DailyRecommendationOutput structure
 */
export function isValidDailyRecommendationOutput(
  response: unknown
): response is DailyRecommendationOutput {
  if (typeof response !== 'object' || response === null) {
    return false
  }

  const obj = response as Record<string, unknown>

  // Check recommendations array exists
  if (!Array.isArray(obj.recommendations)) {
    return false
  }

  // Validate recommendations count (at least 1, at most MAX)
  if (obj.recommendations.length === 0 || obj.recommendations.length > MAX_RECOMMENDATIONS) {
    return false
  }

  // Validate each recommendation
  const seenPriorities = new Set<number>()
  for (const rec of obj.recommendations) {
    if (typeof rec !== 'object' || rec === null) return false
    const r = rec as Record<string, unknown>

    // Check required fields
    if (typeof r.action_plan_id !== 'string' || r.action_plan_id.length === 0) {
      return false
    }

    if (typeof r.reason !== 'string' || r.reason.length === 0) {
      return false
    }

    if (typeof r.priority !== 'number' || r.priority < 1) {
      return false
    }

    // Check for duplicate priorities
    if (seenPriorities.has(r.priority)) {
      return false
    }
    seenPriorities.add(r.priority)

    // Check energy_match is valid
    if (!['good', 'okay', 'stretch'].includes(r.energy_match as string)) {
      return false
    }
  }

  // Check summary exists and is a non-empty string
  if (typeof obj.summary !== 'string' || obj.summary.length === 0) {
    return false
  }

  return true
}

/**
 * Validate that all recommended action plan IDs exist in the input
 */
export function validateRecommendedIds(
  output: DailyRecommendationOutput,
  input: DailyRecommendationInput
): boolean {
  const validIds = new Set(input.active_action_plans.map((p) => p.id))

  for (const rec of output.recommendations) {
    if (!validIds.has(rec.action_plan_id)) {
      return false
    }
  }

  return true
}

// ============================================================================
// Error Class
// ============================================================================

/**
 * Error thrown when the Daily Recommendation Agent encounters an issue
 */
export class DailyRecommendationError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown
  ) {
    super(message)
    this.name = 'DailyRecommendationError'
  }
}

// ============================================================================
// Main Functions
// ============================================================================

import { getJSONCompletion, LLMError, isLLMConfigured } from '@renderer/lib/llm'

/**
 * Generates daily recommendations for which Action Plans to work on today.
 *
 * This function analyzes the user's active Action Plans and recommends 3-5 items
 * to work on based on:
 * - User's current energy level
 * - Deadline proximity
 * - Momentum (recent activity)
 * - Strategic value
 * - Stuck items that need attention
 *
 * @param input - The input data including energy level and active action plans
 * @returns 3-5 prioritized recommendations with reasons and energy match indicators
 * @throws DailyRecommendationError if there are no active action plans
 * @throws LLMError if the LLM call fails
 *
 * @example
 * ```typescript
 * const result = await generateDailyRecommendations({
 *   energy_level: 'medium',
 *   active_action_plans: [
 *     {
 *       id: 'plan-1',
 *       daily_goal_title: 'Set up user authentication',
 *       parent_chain: ['Build MVP', 'Q1 Launch'],
 *       kanban_status: 'in_progress',
 *       deadline: '2024-01-15',
 *       progress_percent: 67,
 *       substate: 'midway',
 *       remaining_minutes: 90,
 *       days_since_activity: 0,
 *       average_energy: 'medium'
 *     }
 *   ],
 *   yesterday_completed: [],
 *   stuck_items: []
 * })
 *
 * // Display recommendations
 * result.output.recommendations.forEach((rec) => {
 *   console.log(`#${rec.priority}: ${rec.reason} (${rec.energy_match})`)
 * })
 *
 * // Show summary
 * console.log(result.output.summary)
 * ```
 */
export async function generateDailyRecommendations(
  input: DailyRecommendationInput
): Promise<DailyRecommendationResult> {
  // Check if LLM is configured
  if (!isLLMConfigured()) {
    throw new DailyRecommendationError(
      'OpenAI API key is not configured. Please set VITE_OPENAI_API_KEY in your .env file.'
    )
  }

  // Handle edge case: no active action plans
  if (input.active_action_plans.length === 0) {
    throw new DailyRecommendationError(
      'No active action plans available. Create some goals and action plans first.'
    )
  }

  // Generate the user prompt
  const userPrompt = generateRecommendationUserPrompt(input)

  try {
    // Call the LLM with validation
    const result = await getJSONCompletion<DailyRecommendationOutput>({
      systemPrompt: DAILY_RECOMMENDATION_SYSTEM_PROMPT,
      userPrompt,
      validate: isValidDailyRecommendationOutput
    })

    // Additional validation: ensure all recommended IDs exist in input
    if (!validateRecommendedIds(result.data, input)) {
      throw new LLMError(
        'LLM recommended action plan IDs that do not exist in the input',
        { recommendations: result.data.recommendations },
        false
      )
    }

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
    throw new DailyRecommendationError('Failed to generate daily recommendations', error)
  }
}
