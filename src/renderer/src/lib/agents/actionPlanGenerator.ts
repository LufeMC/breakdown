/**
 * Action Plan Generator Agent (Agent 1)
 * Generates detailed Action Plans from daily goals.
 * Creates phases with time-boxed, atomic tasks.
 */

import type { GoalHorizon } from '@renderer/types/database'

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
 * Input for the Action Plan Generator Agent
 */
export interface ActionPlanGeneratorInput {
  /** Title of the daily goal to generate an Action Plan for */
  daily_goal_title: string
  /** Optional deadline for the daily goal */
  deadline: string | null
  /** Additional context provided by the user */
  context: string | null
  /** Chain of parent goals from root to the daily goal's parent (Weekly > Monthly > Quarterly) */
  parent_chain: ParentGoalInfo[]
}

// ============================================================================
// Output Types
// ============================================================================

/**
 * A task within a phase
 */
export interface GeneratedTask {
  /** Action-oriented task title starting with a verb */
  title: string
  /** Estimated time in minutes (5-45) */
  estimated_minutes: number
}

/**
 * A phase grouping related tasks
 */
export interface GeneratedPhase {
  /** Title describing the phase's purpose */
  title: string
  /** Ordered list of tasks in this phase */
  tasks: GeneratedTask[]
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
 * The generated Action Plan structure
 */
export interface GeneratedActionPlan {
  /** Clear objective statement for the action plan */
  objective: string
  /** List of criteria that define when the goal is done */
  done_when: string[]
  /** Phases containing ordered tasks */
  phases: GeneratedPhase[]
}

/**
 * Output from the Action Plan Generator Agent
 */
export interface ActionPlanGeneratorOutput {
  /** Whether clarification is needed before generating the plan */
  needs_clarification: boolean
  /** Questions to ask if clarification is needed */
  questions?: ClarifyingQuestion[]
  /** The generated action plan (empty phases if needs_clarification is true) */
  action_plan: GeneratedActionPlan
}

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * List of forbidden task title starters (vague verbs)
 */
export const FORBIDDEN_TASK_STARTERS = [
  'think about',
  'work on',
  'finish',
  'continue',
  'do',
  'handle',
  'deal with',
  'process',
  'manage',
  'look at',
  'check out',
  'go through',
  'figure out',
  'sort out',
  'take care of'
]

/**
 * Check if a task title starts with a forbidden vague verb
 */
export function startsWithForbiddenVerb(title: string): boolean {
  const lowerTitle = title.toLowerCase().trim()
  return FORBIDDEN_TASK_STARTERS.some((forbidden) => lowerTitle.startsWith(forbidden))
}

/**
 * Validate that estimated_minutes is within the allowed range (5-45)
 */
export function isValidEstimatedMinutes(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= 5 && minutes <= 45
}

// ============================================================================
// System Prompt
// ============================================================================

/**
 * System prompt for the Action Plan Generator Agent
 */
export const ACTION_PLAN_GENERATOR_SYSTEM_PROMPT = `You are an Action Plan expert. Your role is to transform daily goals into concrete, actionable plans with time-boxed tasks.

## Your Task
Given a daily goal (with its parent goal context), create a detailed Action Plan that guides the user through completing the goal today.

## Action Plan Structure

1. **Objective**: A clear, specific statement of what will be accomplished. Should be more detailed than the goal title.

2. **Done When**: 2-5 concrete, verifiable criteria that define success. Each criterion should be:
   - Observable/measurable (not subjective)
   - Binary (clearly done or not done)
   - Specific to this goal

3. **Phases**: 2-4 logical groupings of related tasks. Each phase represents a distinct stage of work.

4. **Tasks**: Individual action items within each phase.

## Task Rules (CRITICAL)

Each task MUST follow these rules:

1. **Time-Boxed**: Every task must take between 5-45 minutes. No shorter, no longer.
   - If something takes less than 5 min, combine it with another task
   - If something takes more than 45 min, break it into smaller tasks

2. **Action Verb Start**: Every task title MUST start with a strong, specific action verb.
   - GOOD: "Write", "Create", "Configure", "Implement", "Test", "Review", "Draft", "Set up", "Install", "Define", "Build", "Design", "Research", "Document", "Refactor", "Debug"
   - BAD (FORBIDDEN): "Think about", "Work on", "Finish", "Continue", "Do", "Handle", "Deal with", "Process", "Manage", "Look at", "Check out", "Go through", "Figure out", "Sort out", "Take care of"

3. **Atomic**: Each task is one discrete action, not a collection of actions.
   - BAD: "Set up environment and write tests"
   - GOOD: "Set up test environment" then "Write unit tests for login function"

4. **Specific**: Tasks describe exactly what to do, not vague intentions.
   - BAD: "Work on the feature"
   - GOOD: "Implement password validation logic in auth service"

5. **Self-Contained**: Each task can be completed independently within its phase.

## When to Ask Clarifying Questions

If the daily goal is too vague or ambiguous, set needs_clarification to true. Ask for clarification when:
- The scope is unclear (what exactly should be built/done?)
- Technical choices need to be made (which library/approach?)
- The definition of "done" is ambiguous
- Key requirements are missing

Questions should:
- Be specific and focused
- Provide 3-4 lettered options (A, B, C, D)
- Help narrow down the approach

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
  "action_plan": {
    "objective": "string - clear statement of what will be accomplished",
    "done_when": ["criterion 1", "criterion 2", ...],  // 2-5 items
    "phases": [
      {
        "title": "Phase title",
        "tasks": [
          {
            "title": "Action verb + specific task description",
            "estimated_minutes": 15  // 5-45
          }
        ]
      }
    ]
  }
}

If needs_clarification is true, action_plan should have empty phases array, but still include a preliminary objective based on the goal title.
If needs_clarification is false, questions should not be included.

## Quality Guidelines

- Total plan time should generally be 1-4 hours (realistic for a daily goal)
- Order tasks logically within phases (dependencies first)
- Phase titles should describe the outcome of that phase
- Consider the parent goal chain for context on priorities and approach`

/**
 * Generate the user prompt for action plan generation
 */
export function generateActionPlanUserPrompt(input: ActionPlanGeneratorInput): string {
  let prompt = `Please create an Action Plan for the following daily goal.\n\n`

  prompt += `## Daily Goal\n`
  prompt += `Title: ${input.daily_goal_title}\n`

  if (input.deadline) {
    prompt += `Deadline: ${input.deadline}\n`
  }

  if (input.context) {
    prompt += `\n## Additional Context\n${input.context}\n`
  }

  if (input.parent_chain.length > 0) {
    prompt += `\n## Parent Goal Chain (from root to parent)\n`
    prompt += `This daily goal is part of a larger goal hierarchy:\n`
    input.parent_chain.forEach((parent, index) => {
      prompt += `${index + 1}. [${parent.horizon}] ${parent.title}`
      if (parent.deadline) {
        prompt += ` (deadline: ${parent.deadline})`
      }
      prompt += `\n`
    })
    prompt += `\nKeep this hierarchy in mind when creating the action plan - ensure tasks align with the broader objectives.\n`
  }

  prompt += `\nGenerate a detailed Action Plan with phases and time-boxed tasks (5-45 minutes each) that will accomplish this daily goal.`

  return prompt
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Result of an action plan generation operation
 */
export interface ActionPlanGeneratorResult {
  /** The generated action plan output from the LLM */
  output: ActionPlanGeneratorOutput
  /** Token usage statistics */
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

/**
 * Type guard to validate ActionPlanGeneratorOutput structure
 */
export function isValidActionPlanGeneratorOutput(
  response: unknown
): response is ActionPlanGeneratorOutput {
  if (typeof response !== 'object' || response === null) {
    return false
  }

  const obj = response as Record<string, unknown>

  // Check needs_clarification is boolean
  if (typeof obj.needs_clarification !== 'boolean') {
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

  // Check action_plan exists and is valid
  if (typeof obj.action_plan !== 'object' || obj.action_plan === null) {
    return false
  }

  const plan = obj.action_plan as Record<string, unknown>

  // Check objective
  if (typeof plan.objective !== 'string' || plan.objective.length === 0) {
    return false
  }

  // Check done_when
  if (!Array.isArray(plan.done_when)) {
    return false
  }

  // Check phases
  if (!Array.isArray(plan.phases)) {
    return false
  }

  // If not needing clarification, validate phases have content
  if (!obj.needs_clarification) {
    // Should have 2-5 done_when criteria
    if (plan.done_when.length < 2 || plan.done_when.length > 5) {
      return false
    }

    // Should have at least 1 phase
    if (plan.phases.length < 1) {
      return false
    }

    // Validate each phase
    for (const phase of plan.phases) {
      if (typeof phase !== 'object' || phase === null) return false
      const p = phase as Record<string, unknown>

      if (typeof p.title !== 'string' || p.title.length === 0) return false
      if (!Array.isArray(p.tasks) || p.tasks.length === 0) return false

      // Validate each task
      for (const task of p.tasks) {
        if (typeof task !== 'object' || task === null) return false
        const t = task as Record<string, unknown>

        if (typeof t.title !== 'string' || t.title.length === 0) return false
        if (typeof t.estimated_minutes !== 'number') return false

        // Validate estimated_minutes range
        if (!isValidEstimatedMinutes(t.estimated_minutes)) {
          return false
        }

        // Validate task doesn't start with forbidden verb
        if (startsWithForbiddenVerb(t.title)) {
          return false
        }
      }
    }
  }

  return true
}

// ============================================================================
// Error Class
// ============================================================================

/**
 * Error thrown when the Action Plan Generator Agent encounters an issue
 */
export class ActionPlanGeneratorError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown
  ) {
    super(message)
    this.name = 'ActionPlanGeneratorError'
  }
}

// ============================================================================
// Main Functions
// ============================================================================

import { getJSONCompletion, LLMError, isLLMConfigured } from '@renderer/lib/llm'

/**
 * Generates an Action Plan for a daily goal.
 *
 * This function calls the LLM to analyze the daily goal and either:
 * 1. Return clarifying questions if the goal is too vague
 * 2. Return a complete Action Plan with phases and time-boxed tasks
 *
 * @param input - The daily goal data to generate an action plan for
 * @returns The action plan result with plan structure or clarifying questions
 * @throws ActionPlanGeneratorError if the generation fails
 * @throws LLMError if the LLM call fails
 *
 * @example
 * ```typescript
 * const result = await generateActionPlan({
 *   daily_goal_title: 'Set up user authentication',
 *   deadline: '2024-01-15',
 *   context: 'Using React and Supabase',
 *   parent_chain: [
 *     { title: 'Launch MVP', horizon: 'quarterly', deadline: '2024-03-31' }
 *   ]
 * })
 *
 * if (result.output.needs_clarification) {
 *   // Show questions to user
 *   console.log(result.output.questions)
 * } else {
 *   // Use the generated action plan
 *   console.log(result.output.action_plan)
 * }
 * ```
 */
export async function generateActionPlan(
  input: ActionPlanGeneratorInput
): Promise<ActionPlanGeneratorResult> {
  // Check if LLM is configured
  if (!isLLMConfigured()) {
    throw new ActionPlanGeneratorError(
      'OpenAI API key is not configured. Please set VITE_OPENAI_API_KEY in your .env file.'
    )
  }

  // Generate the user prompt
  const userPrompt = generateActionPlanUserPrompt(input)

  try {
    // Call the LLM with validation
    // maxTokens set to ensure complex action plans don't get truncated
    const result = await getJSONCompletion<ActionPlanGeneratorOutput>({
      systemPrompt: ACTION_PLAN_GENERATOR_SYSTEM_PROMPT,
      userPrompt,
      validate: isValidActionPlanGeneratorOutput,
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
    throw new ActionPlanGeneratorError('Failed to generate action plan', error)
  }
}

/**
 * Generates an Action Plan with additional context from user answers to clarifying questions.
 *
 * This is used when the first generation attempt returned needs_clarification: true
 * and the user has answered the questions.
 *
 * @param input - The original daily goal data
 * @param questions - The clarifying questions that were asked
 * @param answers - The user's answers to the questions
 * @returns The action plan result with a complete plan
 */
export async function generateActionPlanWithAnswers(
  input: ActionPlanGeneratorInput,
  questions: ClarifyingQuestion[],
  answers: string[]
): Promise<ActionPlanGeneratorResult> {
  // Build additional context from questions and answers
  const qaContext = questions
    .map((q, i) => `Q: ${q.question}\nA: ${answers[i] || 'No answer provided'}`)
    .join('\n\n')

  // Append the Q&A to the context
  const updatedInput: ActionPlanGeneratorInput = {
    ...input,
    context: input.context
      ? `${input.context}\n\n## Clarification\n${qaContext}`
      : `## Clarification\n${qaContext}`
  }

  // Call generateActionPlan with the updated context
  return generateActionPlan(updatedInput)
}
