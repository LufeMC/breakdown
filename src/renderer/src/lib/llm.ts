import OpenAI from 'openai'

const apiKey = import.meta.env.VITE_OPENAI_API_KEY as string

if (!apiKey) {
  console.warn(
    'OpenAI API key is not set. ' +
      'Please set VITE_OPENAI_API_KEY in your .env file to enable AI features.'
  )
}

/**
 * OpenAI client instance for making LLM API calls
 */
export const openai = new OpenAI({
  apiKey: apiKey ?? '',
  dangerouslyAllowBrowser: true // Required for client-side usage in Electron
})

/**
 * Configuration for LLM calls
 */
export const LLM_CONFIG = {
  model: 'gpt-5.2', // Default model for most operations
  maxRetries: 3,
  retryDelayMs: 1000,
  temperature: 0.7
} as const

/**
 * Custom error class for LLM-related errors
 */
export class LLMError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
    public readonly retryable: boolean = false
  ) {
    super(message)
    this.name = 'LLMError'
  }
}

/**
 * Sleep utility for retry delays
 */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Determines if an error is retryable
 */
function isRetryableError(error: unknown): boolean {
  if (error instanceof OpenAI.APIError) {
    // Retry on rate limits (429) and server errors (5xx)
    return error.status === 429 || (error.status !== undefined && error.status >= 500)
  }
  // Retry on network errors
  if (error instanceof Error && error.message.includes('network')) {
    return true
  }
  return false
}

/**
 * Options for JSON completion requests
 */
export interface JSONCompletionOptions<T> {
  /** System prompt for the LLM */
  systemPrompt: string
  /** User message/prompt */
  userPrompt: string
  /** Optional model override */
  model?: string
  /** Optional temperature override */
  temperature?: number
  /** Optional maximum tokens */
  maxTokens?: number
  /** Validation function for the response */
  validate?: (response: unknown) => response is T
}

/**
 * Response from JSON completion
 */
export interface JSONCompletionResult<T> {
  data: T
  usage: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

/**
 * Makes an LLM call expecting structured JSON output with automatic retries
 *
 * @param options - Configuration for the completion request
 * @returns Parsed JSON response with usage statistics
 * @throws LLMError if the call fails after all retries or validation fails
 */
export async function getJSONCompletion<T>(
  options: JSONCompletionOptions<T>
): Promise<JSONCompletionResult<T>> {
  const { systemPrompt, userPrompt, model, temperature, maxTokens, validate } = options

  let lastError: unknown

  for (let attempt = 1; attempt <= LLM_CONFIG.maxRetries; attempt++) {
    try {
      const completion = await openai.chat.completions.create({
        model: model ?? LLM_CONFIG.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        response_format: { type: 'json_object' },
        temperature: temperature ?? LLM_CONFIG.temperature,
        max_completion_tokens: maxTokens,
        stream: false
      })

      const content = completion.choices[0]?.message?.content
      const finishReason = completion.choices[0]?.finish_reason

      if (!content) {
        throw new LLMError('Empty response from LLM', undefined, true)
      }

      // Check if response was truncated due to length
      if (finishReason === 'length') {
        throw new LLMError('Response truncated due to max_tokens limit', { finishReason, contentLength: content.length }, true)
      }

      let parsed: unknown
      try {
        parsed = JSON.parse(content)
      } catch (parseError) {
        throw new LLMError('Failed to parse JSON response from LLM', parseError, true)
      }

      // Validate if a validator is provided
      if (validate && !validate(parsed)) {
        throw new LLMError('Response validation failed', { response: parsed }, false)
      }

      return {
        data: parsed as T,
        usage: {
          promptTokens: completion.usage?.prompt_tokens ?? 0,
          completionTokens: completion.usage?.completion_tokens ?? 0,
          totalTokens: completion.usage?.total_tokens ?? 0
        }
      }
    } catch (error) {
      lastError = error

      // Don't retry non-retryable errors
      if (error instanceof LLMError && !error.retryable) {
        throw error
      }

      // Check if we should retry
      const shouldRetry = isRetryableError(error) || (error instanceof LLMError && error.retryable)

      if (shouldRetry && attempt < LLM_CONFIG.maxRetries) {
        // Exponential backoff
        const delay = LLM_CONFIG.retryDelayMs * Math.pow(2, attempt - 1)
        console.warn(`LLM call failed (attempt ${attempt}/${LLM_CONFIG.maxRetries}), retrying in ${delay}ms...`)
        await sleep(delay)
        continue
      }

      // No more retries
      break
    }
  }

  // All retries exhausted
  if (lastError instanceof LLMError) {
    throw lastError
  }

  throw new LLMError(
    `LLM call failed after ${LLM_CONFIG.maxRetries} attempts`,
    lastError,
    false
  )
}

/**
 * Simple text completion without JSON parsing
 * Useful for generating free-form text responses
 */
export async function getTextCompletion(options: {
  systemPrompt: string
  userPrompt: string
  model?: string
  temperature?: number
  maxTokens?: number
}): Promise<{ text: string; usage: { promptTokens: number; completionTokens: number; totalTokens: number } }> {
  const { systemPrompt, userPrompt, model, temperature, maxTokens } = options

  let lastError: unknown

  for (let attempt = 1; attempt <= LLM_CONFIG.maxRetries; attempt++) {
    try {
      const completion = await openai.chat.completions.create({
        model: model ?? LLM_CONFIG.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: temperature ?? LLM_CONFIG.temperature,
        max_completion_tokens: maxTokens,
        stream: false
      })

      const content = completion.choices[0]?.message?.content

      if (!content) {
        throw new LLMError('Empty response from LLM', undefined, true)
      }

      return {
        text: content,
        usage: {
          promptTokens: completion.usage?.prompt_tokens ?? 0,
          completionTokens: completion.usage?.completion_tokens ?? 0,
          totalTokens: completion.usage?.total_tokens ?? 0
        }
      }
    } catch (error) {
      lastError = error

      if (error instanceof LLMError && !error.retryable) {
        throw error
      }

      const shouldRetry = isRetryableError(error) || (error instanceof LLMError && error.retryable)

      if (shouldRetry && attempt < LLM_CONFIG.maxRetries) {
        const delay = LLM_CONFIG.retryDelayMs * Math.pow(2, attempt - 1)
        console.warn(`LLM call failed (attempt ${attempt}/${LLM_CONFIG.maxRetries}), retrying in ${delay}ms...`)
        await sleep(delay)
        continue
      }

      break
    }
  }

  if (lastError instanceof LLMError) {
    throw lastError
  }

  throw new LLMError(
    `LLM call failed after ${LLM_CONFIG.maxRetries} attempts`,
    lastError,
    false
  )
}

/**
 * Check if the OpenAI API key is configured
 */
export function isLLMConfigured(): boolean {
  return Boolean(apiKey)
}
