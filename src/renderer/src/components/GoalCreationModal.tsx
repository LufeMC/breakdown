/**
 * GoalCreationModal Component
 *
 * Modal for quickly capturing goals with horizon selection, optional deadline,
 * confidence level, and context. Follows the cute pastel design system.
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import type { GoalHorizon } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface GoalCreationModalProps {
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal is closed */
  onClose: () => void
  /** Callback when a goal is saved */
  onSave: (goal: GoalFormData) => void | Promise<void>
  /** Optional loading state */
  isLoading?: boolean
}

export interface GoalFormData {
  title: string
  horizon: GoalHorizon
  deadline: string | null
  confidence: 'know_how' | 'need_help'
  context: string | null
}

// ============================================================================
// Horizon Configuration
// ============================================================================

const HORIZONS: { value: GoalHorizon; label: string; color: string }[] = [
  { value: 'daily', label: 'Daily', color: 'bg-peach-100 text-peach-400 border-peach-200' },
  { value: 'weekly', label: 'Weekly', color: 'bg-mint-100 text-mint-400 border-mint-200' },
  { value: 'monthly', label: 'Monthly', color: 'bg-sky-100 text-sky-400 border-sky-200' },
  { value: 'quarterly', label: 'Quarterly', color: 'bg-lavender-100 text-lavender-400 border-lavender-200' }
]

// ============================================================================
// Icons
// ============================================================================

function CalendarIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function CloseIcon(): React.JSX.Element {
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
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

// ============================================================================
// Component
// ============================================================================

export function GoalCreationModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false
}: GoalCreationModalProps): React.JSX.Element | null {
  const [title, setTitle] = useState('')
  const [horizon, setHorizon] = useState<GoalHorizon>('weekly')
  const [deadline, setDeadline] = useState('')
  const [confidence, setConfidence] = useState<'know_how' | 'need_help'>('know_how')
  const [context, setContext] = useState('')

  const titleInputRef = useRef<HTMLInputElement>(null)

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setTitle('')
      setHorizon('weekly')
      setDeadline('')
      setConfidence('know_how')
      setContext('')
      // Auto-focus title input
      setTimeout(() => {
        titleInputRef.current?.focus()
      }, 100)
    }
  }, [isOpen])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!title.trim() || isLoading) return

      const goalData: GoalFormData = {
        title: title.trim(),
        horizon,
        deadline: deadline || null,
        confidence,
        context: context.trim() || null
      }

      await onSave(goalData)
    },
    [title, horizon, deadline, confidence, context, isLoading, onSave]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose()
      }
    },
    [onClose, isLoading]
  )

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-2xl shadow-soft-xl max-w-lg w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100 bg-lavender-50 flex items-center justify-between">
          <h2 className="font-heading text-xl font-bold text-gray-800">New Goal</h2>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-lavender-100 transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Goal Title */}
          <div>
            <label htmlFor="goal-title" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              What do you want to accomplish?
            </label>
            <input
              ref={titleInputRef}
              id="goal-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Learn Spanish basics"
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-lg border-2 border-lavender-200 bg-white
                placeholder-gray-400 text-gray-700 font-body text-lg
                focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200"
              autoComplete="off"
            />
          </div>

          {/* Horizon Selector */}
          <div>
            <label className="block font-body text-sm font-medium text-gray-700 mb-2">Time horizon</label>
            <div className="flex flex-wrap gap-2">
              {HORIZONS.map((h) => {
                const isSelected = horizon === h.value
                return (
                  <button
                    key={h.value}
                    type="button"
                    onClick={() => setHorizon(h.value)}
                    disabled={isLoading}
                    className={`px-4 py-2 rounded-full border-2 font-body text-sm font-medium transition-all duration-200
                      ${
                        isSelected
                          ? `${h.color} shadow-soft`
                          : 'bg-white border-lavender-200 text-gray-500 hover:border-lavender-300'
                      }
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                  >
                    {h.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Deadline (Optional) */}
          <div>
            <label htmlFor="goal-deadline" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Deadline <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <input
                id="goal-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                disabled={isLoading}
                className="w-full px-4 py-2.5 pl-10 rounded-lg border-2 border-lavender-200 bg-white
                  text-gray-700 font-body
                  focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-all duration-200"
              />
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-lavender-300 pointer-events-none">
                <CalendarIcon />
              </div>
            </div>
          </div>

          {/* Confidence Toggle */}
          <div>
            <label className="block font-body text-sm font-medium text-gray-700 mb-2">
              How do you feel about this goal?
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfidence('know_how')}
                disabled={isLoading}
                className={`flex-1 px-4 py-3 rounded-lg border-2 font-body text-sm font-medium transition-all duration-200
                  ${
                    confidence === 'know_how'
                      ? 'border-mint-300 bg-mint-50 text-mint-400 shadow-soft'
                      : 'border-lavender-200 bg-white text-gray-500 hover:border-lavender-300'
                  }
                  disabled:opacity-50 disabled:cursor-not-allowed
                `}
              >
                <span className="block text-lg mb-0.5">I know how</span>
                <span className="text-xs opacity-75">I have a plan</span>
              </button>
              <button
                type="button"
                onClick={() => setConfidence('need_help')}
                disabled={isLoading}
                className={`flex-1 px-4 py-3 rounded-lg border-2 font-body text-sm font-medium transition-all duration-200
                  ${
                    confidence === 'need_help'
                      ? 'border-peach-300 bg-peach-50 text-peach-400 shadow-soft'
                      : 'border-lavender-200 bg-white text-gray-500 hover:border-lavender-300'
                  }
                  disabled:opacity-50 disabled:cursor-not-allowed
                `}
              >
                <span className="block text-lg mb-0.5">I need help</span>
                <span className="text-xs opacity-75">Break it down for me</span>
              </button>
            </div>
          </div>

          {/* Context (Optional) */}
          <div>
            <label htmlFor="goal-context" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Additional context <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="goal-context"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Any details that might help break down this goal..."
              disabled={isLoading}
              rows={3}
              className="w-full px-4 py-2.5 rounded-lg border-2 border-lavender-200 bg-white
                placeholder-gray-400 text-gray-700 font-body resize-none
                focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200"
            />
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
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
              type="submit"
              disabled={!title.trim() || isLoading}
              className={`px-6 py-2.5 rounded-lg font-body font-medium text-white
                transition-all duration-200
                ${
                  title.trim() && !isLoading
                    ? 'bg-coral-300 hover:bg-coral-400 shadow-soft hover:shadow-soft-md'
                    : 'bg-gray-300 cursor-not-allowed'
                }
              `}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Saving...
                </span>
              ) : (
                'Save Goal'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default GoalCreationModal
