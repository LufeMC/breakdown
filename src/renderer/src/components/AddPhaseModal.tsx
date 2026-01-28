/**
 * AddPhaseModal Component
 *
 * Modal for adding a new phase to an action plan.
 * Simple form with just a title field.
 */

import { useState, useCallback, useEffect, useRef } from 'react'

// ============================================================================
// Types
// ============================================================================

export interface AddPhaseModalProps {
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal is closed */
  onClose: () => void
  /** Callback when a phase is saved */
  onSave: (title: string) => Promise<void>
  /** Optional loading state */
  isLoading?: boolean
  /** Action plan objective for context */
  actionPlanObjective: string
}

// ============================================================================
// Icons
// ============================================================================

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

function PlusIcon(): React.JSX.Element {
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
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}

function LayersIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  )
}

// ============================================================================
// Component
// ============================================================================

export function AddPhaseModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
  actionPlanObjective
}: AddPhaseModalProps): React.JSX.Element | null {
  const [title, setTitle] = useState('')

  const titleInputRef = useRef<HTMLInputElement>(null)

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setTitle('')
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
      await onSave(title.trim())
    },
    [title, isLoading, onSave]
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

  const isValid = title.trim().length > 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-2xl shadow-soft-xl max-w-lg w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100 bg-lavender-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-full bg-lavender-100 text-lavender-400">
              <LayersIcon />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold text-gray-800">Add Phase</h2>
              <p className="font-body text-sm text-gray-500 mt-0.5 truncate max-w-[300px]">
                {actionPlanObjective}
              </p>
            </div>
          </div>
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
          {/* Phase Title */}
          <div>
            <label htmlFor="phase-title" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Phase name
            </label>
            <input
              ref={titleInputRef}
              id="phase-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Research & Planning"
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-lg border-2 border-lavender-200 bg-white
                placeholder-gray-400 text-gray-700 font-body text-lg
                focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200"
              autoComplete="off"
            />
            <p className="mt-1.5 font-body text-xs text-gray-400">
              Phases group related tasks together. You can add tasks to this phase after creating it.
            </p>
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
              disabled={!isValid || isLoading}
              className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-lg font-body font-medium text-white
                transition-all duration-200
                ${
                  isValid && !isLoading
                    ? 'bg-coral-300 hover:bg-coral-400 shadow-soft hover:shadow-soft-md'
                    : 'bg-gray-300 cursor-not-allowed'
                }
              `}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Adding...
                </span>
              ) : (
                <>
                  <PlusIcon />
                  Add Phase
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddPhaseModal
