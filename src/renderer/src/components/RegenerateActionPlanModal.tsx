/**
 * RegenerateActionPlanModal Component
 *
 * A modal dialog for regenerating an Action Plan with optional user feedback.
 * Shows a confirmation warning and allows the user to provide feedback about
 * what should be different in the new plan.
 */

import { useState, useRef, useEffect } from 'react'

// ============================================================================
// Types
// ============================================================================

export interface RegenerateActionPlanModalProps {
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal should close */
  onClose: () => void
  /** Callback when regeneration is confirmed */
  onConfirm: (feedback: string | null) => Promise<void>
  /** Whether regeneration is in progress */
  isLoading?: boolean
  /** The daily goal title for context in the modal */
  goalTitle?: string
}

// ============================================================================
// Component
// ============================================================================

/**
 * Modal for confirming Action Plan regeneration with optional feedback.
 *
 * @example
 * ```tsx
 * <RegenerateActionPlanModal
 *   isOpen={showRegenerateModal}
 *   onClose={() => setShowRegenerateModal(false)}
 *   onConfirm={async (feedback) => {
 *     await regenerateActionPlan(planId, feedback)
 *     setShowRegenerateModal(false)
 *   }}
 *   isLoading={isRegenerating}
 *   goalTitle="Set up user authentication"
 * />
 * ```
 */
export function RegenerateActionPlanModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  goalTitle
}: RegenerateActionPlanModalProps): React.JSX.Element | null {
  const [feedback, setFeedback] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Focus textarea when modal opens
  useEffect(() => {
    if (isOpen && textareaRef.current) {
      // Use setTimeout to ensure the modal is rendered before focusing
      setTimeout(() => {
        textareaRef.current?.focus()
      }, 100)
    }
  }, [isOpen])

  // Reset feedback when modal closes
  useEffect(() => {
    if (!isOpen) {
      setFeedback('')
    }
  }, [isOpen])

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const trimmedFeedback = feedback.trim()
    await onConfirm(trimmedFeedback.length > 0 ? trimmedFeedback : null)
  }

  // Handle escape key to close
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !isLoading) {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape)
      return () => document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, isLoading, onClose])

  if (!isOpen) {
    return null
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={isLoading ? undefined : onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        className="relative bg-white rounded-2xl shadow-soft-lg w-full max-w-lg mx-4 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="regenerate-modal-title"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100">
          <div className="flex items-center gap-3">
            {/* Regenerate icon */}
            <div className="w-10 h-10 rounded-full bg-lavender-100 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-lavender-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </div>
            <div>
              <h2 id="regenerate-modal-title" className="font-heading text-lg font-bold text-gray-800">
                Regenerate Action Plan
              </h2>
              {goalTitle && (
                <p className="font-body text-sm text-gray-500 truncate max-w-[300px]">
                  {goalTitle}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4 space-y-4">
            {/* Warning message */}
            <div className="flex items-start gap-3 p-3 bg-peach-50 rounded-lg border border-peach-200">
              <svg
                className="w-5 h-5 text-peach-400 flex-shrink-0 mt-0.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <p className="font-body text-sm text-peach-400">
                This will replace the current plan. All existing phases and tasks will be deleted
                and a new plan will be generated.
              </p>
            </div>

            {/* Feedback textarea */}
            <div>
              <label
                htmlFor="regenerate-feedback"
                className="block font-body text-sm font-medium text-gray-700 mb-2"
              >
                What should be different? <span className="text-gray-400">(optional)</span>
              </label>
              <textarea
                ref={textareaRef}
                id="regenerate-feedback"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                disabled={isLoading}
                placeholder="e.g., Make the tasks shorter, focus more on testing, add a review phase..."
                className="w-full px-4 py-3 border-2 border-lavender-200 rounded-lg font-body text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-coral-100 focus:border-coral-300 transition-colors resize-none disabled:bg-gray-50 disabled:cursor-not-allowed"
                rows={4}
              />
              <p className="mt-1 font-body text-xs text-gray-400">
                Your feedback will help the AI generate a better plan for you.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-lavender-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 font-body text-sm text-gray-600 hover:text-gray-800 hover:bg-lavender-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex items-center gap-2 px-4 py-2 bg-coral-200 text-coral-400 font-body font-semibold rounded-lg hover:bg-coral-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  Regenerating...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                  Regenerate
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default RegenerateActionPlanModal
