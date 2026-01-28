/**
 * RegenerateBreakdownModal Component
 *
 * A modal dialog for regenerating a goal's breakdown with optional user feedback.
 * Shows a confirmation warning with descendant count (sub-goals and action plans)
 * and allows the user to provide feedback about what should be different.
 */

import { useState, useRef, useEffect } from 'react'
import { useGoalsStore } from '@renderer/stores'
import type { Goal } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface RegenerateBreakdownModalProps {
  /** The goal whose breakdown should be regenerated */
  goal: Goal | null
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal should close */
  onClose: () => void
  /** Callback when regeneration is confirmed */
  onConfirm: (goalId: string, feedback: string | null) => Promise<void>
  /** Whether regeneration is in progress */
  isLoading?: boolean
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Count all descendants (sub-goals) of a goal recursively.
 * Also counts action plans (daily goals count as having action plans).
 */
function countDescendants(
  goalId: string,
  getChildGoals: (parentId: string) => Goal[]
): { subGoals: number; actionPlans: number } {
  const children = getChildGoals(goalId)
  let subGoals = children.length
  let actionPlans = 0

  for (const child of children) {
    if (child.horizon === 'daily' && child.breakdown_status === 'ready') {
      actionPlans++
    }
    const childCounts = countDescendants(child.id, getChildGoals)
    subGoals += childCounts.subGoals
    actionPlans += childCounts.actionPlans
  }

  return { subGoals, actionPlans }
}

// ============================================================================
// Icons
// ============================================================================

function RefreshIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  )
}

function AlertTriangleIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

function SpinnerIcon(): React.JSX.Element {
  return (
    <svg
      className="w-4 h-4 animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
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
  )
}

// ============================================================================
// Component
// ============================================================================

/**
 * Modal for confirming goal breakdown regeneration with optional feedback.
 *
 * @example
 * ```tsx
 * <RegenerateBreakdownModal
 *   goal={selectedGoal}
 *   isOpen={showRegenerateModal}
 *   onClose={() => setShowRegenerateModal(false)}
 *   onConfirm={async (goalId, feedback) => {
 *     await regenerateBreakdown(goalId, feedback)
 *     setShowRegenerateModal(false)
 *   }}
 *   isLoading={isRegenerating}
 * />
 * ```
 */
export function RegenerateBreakdownModal({
  goal,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false
}: RegenerateBreakdownModalProps): React.JSX.Element | null {
  const [feedback, setFeedback] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const { getChildGoals } = useGoalsStore()

  // Calculate descendant counts
  const descendantCounts = goal ? countDescendants(goal.id, getChildGoals) : { subGoals: 0, actionPlans: 0 }
  const hasDescendants = descendantCounts.subGoals > 0 || descendantCounts.actionPlans > 0

  // Focus textarea when modal opens
  useEffect(() => {
    if (isOpen && textareaRef.current) {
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
    if (!goal) return
    const trimmedFeedback = feedback.trim()
    await onConfirm(goal.id, trimmedFeedback.length > 0 ? trimmedFeedback : null)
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

  if (!isOpen || !goal) {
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
        aria-labelledby="regenerate-breakdown-modal-title"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100">
          <div className="flex items-center gap-3">
            {/* Regenerate icon */}
            <div className="w-10 h-10 rounded-full bg-lavender-100 flex items-center justify-center text-lavender-400">
              <RefreshIcon />
            </div>
            <div>
              <h2 id="regenerate-breakdown-modal-title" className="font-heading text-lg font-bold text-gray-800">
                Regenerate Breakdown
              </h2>
              <p className="font-body text-sm text-gray-500 truncate max-w-[300px]">
                {goal.title}
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit}>
          <div className="px-6 py-4 space-y-4">
            {/* Warning message */}
            <div className="flex items-start gap-3 p-3 bg-peach-50 rounded-lg border border-peach-200">
              <span className="text-peach-400 flex-shrink-0 mt-0.5">
                <AlertTriangleIcon />
              </span>
              <div className="font-body text-sm text-peach-400">
                <p className="font-medium mb-1">This will replace the current breakdown</p>
                {hasDescendants ? (
                  <p>
                    {descendantCounts.subGoals > 0 && (
                      <span>
                        <strong>{descendantCounts.subGoals}</strong> sub-goal{descendantCounts.subGoals !== 1 ? 's' : ''}
                      </span>
                    )}
                    {descendantCounts.subGoals > 0 && descendantCounts.actionPlans > 0 && ' and '}
                    {descendantCounts.actionPlans > 0 && (
                      <span>
                        <strong>{descendantCounts.actionPlans}</strong> action plan{descendantCounts.actionPlans !== 1 ? 's' : ''}
                      </span>
                    )}
                    {' '}will be deleted and regenerated by AI.
                  </p>
                ) : (
                  <p>The goal will be re-broken down using AI.</p>
                )}
              </div>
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
                placeholder="e.g., Break into smaller steps, focus on learning first, add more preparation..."
                className="w-full px-4 py-3 border-2 border-lavender-200 rounded-lg font-body text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-coral-100 focus:border-coral-300 transition-colors resize-none disabled:bg-gray-50 disabled:cursor-not-allowed"
                rows={4}
              />
              <p className="mt-1 font-body text-xs text-gray-400">
                Your feedback will help the AI generate a better breakdown for you.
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
                  <SpinnerIcon />
                  Regenerating...
                </>
              ) : (
                <>
                  <RefreshIcon />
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

export default RegenerateBreakdownModal
