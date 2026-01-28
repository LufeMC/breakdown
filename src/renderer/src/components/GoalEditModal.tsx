/**
 * GoalEditModal Component
 *
 * Modal for editing existing goals. Allows updating title, deadline,
 * confidence level, and context. Horizon field is read-only.
 * Shows warning if goal has children and option to regenerate breakdown.
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import { useGoalsStore } from '@renderer/stores'
import type { Goal, GoalHorizon } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface GoalEditModalProps {
  /** The goal to edit */
  goal: Goal | null
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal is closed */
  onClose: () => void
  /** Callback when a goal is saved */
  onSave: (goalId: string, updates: GoalEditData, regenerateBreakdown: boolean) => void | Promise<void>
  /** Optional loading state */
  isLoading?: boolean
}

export interface GoalEditData {
  title: string
  deadline: string | null
  confidence_level: string | null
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

function AlertTriangleIcon(): React.JSX.Element {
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
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

function RefreshIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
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

// ============================================================================
// Component
// ============================================================================

export function GoalEditModal({
  goal,
  isOpen,
  onClose,
  onSave,
  isLoading = false
}: GoalEditModalProps): React.JSX.Element | null {
  const [title, setTitle] = useState('')
  const [deadline, setDeadline] = useState('')
  const [confidence, setConfidence] = useState<'know_how' | 'need_help'>('know_how')
  const [context, setContext] = useState('')
  const [regenerateBreakdown, setRegenerateBreakdown] = useState(false)

  const titleInputRef = useRef<HTMLInputElement>(null)
  const { getChildGoals } = useGoalsStore()

  // Get children count for warning
  const childrenCount = goal ? getChildGoals(goal.id).length : 0
  const hasChildren = childrenCount > 0

  // Prefill form when modal opens with goal data
  useEffect(() => {
    if (isOpen && goal) {
      setTitle(goal.title)
      setDeadline(goal.deadline || '')
      setConfidence(goal.confidence_level === 'need_help' ? 'need_help' : 'know_how')
      setContext(goal.context || '')
      setRegenerateBreakdown(false)
      // Auto-focus title input
      setTimeout(() => {
        titleInputRef.current?.focus()
      }, 100)
    }
  }, [isOpen, goal])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!title.trim() || isLoading || !goal) return

      const updates: GoalEditData = {
        title: title.trim(),
        deadline: deadline || null,
        confidence_level: confidence,
        context: context.trim() || null
      }

      await onSave(goal.id, updates, regenerateBreakdown)
    },
    [title, deadline, confidence, context, regenerateBreakdown, isLoading, goal, onSave]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose()
      }
    },
    [onClose, isLoading]
  )

  if (!isOpen || !goal) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-2xl shadow-soft-xl max-w-lg w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100 bg-lavender-50 flex items-center justify-between shrink-0">
          <h2 className="font-heading text-xl font-bold text-gray-800">Edit Goal</h2>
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
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* Warning for goals with children */}
          {hasChildren && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-peach-50 border-2 border-peach-200">
              <div className="text-peach-400 shrink-0 mt-0.5">
                <AlertTriangleIcon />
              </div>
              <div>
                <p className="font-body text-sm font-medium text-peach-400">
                  This goal has {childrenCount} sub-goal{childrenCount > 1 ? 's' : ''}
                </p>
                <p className="font-body text-xs text-peach-300 mt-0.5">
                  Editing this may affect the breakdown. Consider regenerating if making significant changes.
                </p>
              </div>
            </div>
          )}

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

          {/* Horizon Display (Read-only) */}
          <div>
            <label className="block font-body text-sm font-medium text-gray-700 mb-2">
              Time horizon <span className="text-gray-400 font-normal">(read-only)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {HORIZONS.map((h) => {
                const isSelected = goal.horizon === h.value
                return (
                  <div
                    key={h.value}
                    className={`px-4 py-2 rounded-full border-2 font-body text-sm font-medium transition-all duration-200
                      ${
                        isSelected
                          ? `${h.color} shadow-soft`
                          : 'bg-gray-50 border-gray-200 text-gray-300'
                      }
                      cursor-not-allowed
                    `}
                  >
                    {h.label}
                  </div>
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

          {/* Regenerate Breakdown Option */}
          {hasChildren && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-sky-50 border-2 border-sky-200">
              <input
                id="regenerate-breakdown"
                type="checkbox"
                checked={regenerateBreakdown}
                onChange={(e) => setRegenerateBreakdown(e.target.checked)}
                disabled={isLoading}
                className="mt-1 w-4 h-4 rounded border-2 border-sky-300 text-sky-500 focus:ring-sky-200
                  disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <label htmlFor="regenerate-breakdown" className="flex-1 cursor-pointer">
                <div className="flex items-center gap-2">
                  <RefreshIcon />
                  <span className="font-body text-sm font-medium text-sky-500">
                    Regenerate breakdown
                  </span>
                </div>
                <p className="font-body text-xs text-sky-400 mt-0.5">
                  This will replace the current {childrenCount} sub-goal{childrenCount > 1 ? 's' : ''} with new AI-generated ones
                </p>
              </label>
            </div>
          )}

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
                'Save Changes'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default GoalEditModal
