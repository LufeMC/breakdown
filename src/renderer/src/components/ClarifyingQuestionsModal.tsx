/**
 * ClarifyingQuestionsModal Component
 * Displays AI-generated clarifying questions with lettered options (A, B, C, D)
 * and allows users to select answers before continuing the goal breakdown.
 */

import { useState, useCallback } from 'react'
import type { ClarifyingQuestion } from '@renderer/lib/agents/goalBreakdown'

// ============================================================================
// Types
// ============================================================================

export interface ClarifyingQuestionsModalProps {
  /** Array of clarifying questions to display */
  questions: ClarifyingQuestion[]
  /** Callback when user submits answers */
  onSubmit: (answers: string[]) => void
  /** Callback when user cancels/closes the modal */
  onCancel: () => void
  /** Optional loading state while submitting */
  isLoading?: boolean
  /** Optional goal title to display in the header */
  goalTitle?: string
}

interface QuestionAnswer {
  /** Selected option index, or -1 if 'Other' is selected */
  selectedIndex: number
  /** Custom text if 'Other' is selected */
  otherText: string
}

// ============================================================================
// Letter Options Helper
// ============================================================================

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

/**
 * Get the letter for an option index
 */
function getOptionLetter(index: number): string {
  return LETTERS[index] || String(index + 1)
}

/**
 * Parse option text to remove leading letter if present (e.g., "A) Option" -> "Option")
 */
function parseOptionText(option: string): string {
  // Match patterns like "A)", "A.", "A:" or just "A " at the start
  const match = option.match(/^[A-Z][\).:]\s*(.+)$/i)
  return match ? match[1] : option
}

// ============================================================================
// Component
// ============================================================================

export function ClarifyingQuestionsModal({
  questions,
  onSubmit,
  onCancel,
  isLoading = false,
  goalTitle
}: ClarifyingQuestionsModalProps): React.JSX.Element {
  // Track answers for each question
  const [answers, setAnswers] = useState<QuestionAnswer[]>(
    questions.map(() => ({ selectedIndex: -2, otherText: '' }))
    // -2 means no selection, -1 means 'Other' selected
  )

  const handleOptionSelect = useCallback((questionIndex: number, optionIndex: number) => {
    setAnswers((prev) => {
      const updated = [...prev]
      updated[questionIndex] = {
        ...updated[questionIndex],
        selectedIndex: optionIndex
      }
      return updated
    })
  }, [])

  const handleOtherTextChange = useCallback((questionIndex: number, text: string) => {
    setAnswers((prev) => {
      const updated = [...prev]
      updated[questionIndex] = {
        ...updated[questionIndex],
        otherText: text
      }
      return updated
    })
  }, [])

  const handleSubmit = useCallback(() => {
    // Convert answers to strings
    const answerStrings = answers.map((answer, questionIndex) => {
      if (answer.selectedIndex === -1) {
        // 'Other' selected
        return answer.otherText || 'Custom answer'
      } else if (answer.selectedIndex >= 0) {
        // Option selected
        const option = questions[questionIndex].options[answer.selectedIndex]
        return parseOptionText(option)
      }
      return ''
    })

    onSubmit(answerStrings)
  }, [answers, questions, onSubmit])

  // Check if all questions have been answered
  const allAnswered = answers.every((answer) => {
    if (answer.selectedIndex === -1) {
      // 'Other' selected - need text
      return answer.otherText.trim().length > 0
    }
    return answer.selectedIndex >= 0
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-soft-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100 bg-lavender-50">
          <h2 className="font-heading text-xl font-bold text-gray-800">
            Just a few questions
          </h2>
          {goalTitle && (
            <p className="text-sm text-gray-600 mt-1">
              to break down: <span className="font-medium text-coral-300">{goalTitle}</span>
            </p>
          )}
        </div>

        {/* Questions */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          {questions.map((question, questionIndex) => (
            <div key={questionIndex} className="space-y-3">
              {/* Question text */}
              <p className="font-body font-medium text-gray-800">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coral-100 text-coral-400 text-sm font-bold mr-2">
                  {questionIndex + 1}
                </span>
                {question.question}
              </p>

              {/* Options */}
              <div className="space-y-2 pl-8">
                {question.options.map((option, optionIndex) => {
                  const isSelected = answers[questionIndex].selectedIndex === optionIndex
                  const optionText = parseOptionText(option)
                  const letter = getOptionLetter(optionIndex)

                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      onClick={() => handleOptionSelect(questionIndex, optionIndex)}
                      disabled={isLoading}
                      className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all duration-200 flex items-start gap-3
                        ${
                          isSelected
                            ? 'border-coral-300 bg-coral-50 shadow-soft'
                            : 'border-lavender-200 bg-white hover:border-lavender-300 hover:bg-lavender-50'
                        }
                        ${isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                      `}
                    >
                      <span
                        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold
                          ${isSelected ? 'bg-coral-300 text-white' : 'bg-lavender-100 text-lavender-400'}
                        `}
                      >
                        {letter}
                      </span>
                      <span className="font-body text-gray-700 pt-0.5">{optionText}</span>
                    </button>
                  )
                })}

                {/* Other option */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleOptionSelect(questionIndex, -1)}
                    disabled={isLoading}
                    className={`w-full text-left px-4 py-3 rounded-lg border-2 transition-all duration-200 flex items-start gap-3
                      ${
                        answers[questionIndex].selectedIndex === -1
                          ? 'border-coral-300 bg-coral-50 shadow-soft'
                          : 'border-lavender-200 bg-white hover:border-lavender-300 hover:bg-lavender-50'
                      }
                      ${isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                    `}
                  >
                    <span
                      className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold
                        ${answers[questionIndex].selectedIndex === -1 ? 'bg-coral-300 text-white' : 'bg-lavender-100 text-lavender-400'}
                      `}
                    >
                      {getOptionLetter(question.options.length)}
                    </span>
                    <span className="font-body text-gray-700 pt-0.5">Other</span>
                  </button>

                  {/* Other text input */}
                  {answers[questionIndex].selectedIndex === -1 && (
                    <div className="ml-10">
                      <input
                        type="text"
                        value={answers[questionIndex].otherText}
                        onChange={(e) => handleOtherTextChange(questionIndex, e.target.value)}
                        placeholder="Type your answer..."
                        disabled={isLoading}
                        className="w-full px-4 py-2 rounded-lg border-2 border-lavender-200 bg-white
                          placeholder-gray-400 text-gray-700 font-body
                          focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                          disabled:opacity-50 disabled:cursor-not-allowed
                          transition-all duration-200"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-lavender-100 bg-lavender-50 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-5 py-2.5 rounded-lg font-body font-medium text-gray-600
              border-2 border-lavender-200 bg-white
              hover:bg-lavender-50 hover:border-lavender-300
              disabled:opacity-50 disabled:cursor-not-allowed
              transition-all duration-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!allAnswered || isLoading}
            className={`px-5 py-2.5 rounded-lg font-body font-medium text-white
              transition-all duration-200
              ${
                allAnswered && !isLoading
                  ? 'bg-coral-300 hover:bg-coral-400 shadow-soft hover:shadow-soft-md'
                  : 'bg-gray-300 cursor-not-allowed'
              }
            `}
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Processing...
              </span>
            ) : (
              'Continue'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ClarifyingQuestionsModal
