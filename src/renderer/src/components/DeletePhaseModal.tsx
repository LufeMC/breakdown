/**
 * DeletePhaseModal Component
 *
 * A confirmation modal for deleting a phase.
 * Shows the phase title and warns about the number of tasks that will be deleted.
 * Styled with cute pastel design system.
 */

import { useEffect } from 'react'
import type { PhaseWithTasks } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface DeletePhaseModalProps {
  phase: PhaseWithTasks | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (phaseId: string) => Promise<void>
  isLoading?: boolean
}

// ============================================================================
// Icons
// ============================================================================

function TrashIcon(): React.JSX.Element {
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
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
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
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

function SpinnerIcon(): React.JSX.Element {
  return (
    <svg
      className="animate-spin"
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
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export function DeletePhaseModal({
  phase,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false
}: DeletePhaseModalProps): React.JSX.Element | null {
  // Handle escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && isOpen && !isLoading) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isLoading, onClose])

  // Handle confirm
  const handleConfirm = async (): Promise<void> => {
    if (!phase || isLoading) return
    await onConfirm(phase.id)
  }

  if (!isOpen || !phase) return null

  const taskCount = phase.tasks.length
  const hasTasks = taskCount > 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={isLoading ? undefined : onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md mx-4 bg-white rounded-2xl shadow-soft-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center gap-3 p-5 border-b border-lavender-100 bg-coral-50">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-coral-100 text-coral-300">
            <TrashIcon />
          </div>
          <div>
            <h2 className="font-heading text-lg font-bold text-gray-800">Delete Phase</h2>
            <p className="font-body text-sm text-gray-500">This action cannot be undone</p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Phase title being deleted */}
          <div className="p-3 bg-lavender-50 rounded-lg border border-lavender-100">
            <p className="font-body text-sm text-gray-500 mb-1">Phase to delete:</p>
            <p className="font-heading font-semibold text-gray-800">{phase.title}</p>
          </div>

          {/* Warning about tasks */}
          {hasTasks && (
            <div className="flex items-start gap-3 p-3 bg-peach-50 rounded-lg border border-peach-200">
              <div className="flex-shrink-0 text-peach-400 mt-0.5">
                <AlertTriangleIcon />
              </div>
              <div>
                <p className="font-body text-sm font-medium text-peach-400">
                  This will also delete {taskCount} task{taskCount !== 1 ? 's' : ''}
                </p>
                <p className="font-body text-xs text-gray-500 mt-1">
                  All tasks within this phase will be permanently removed.
                </p>
              </div>
            </div>
          )}

          {/* Confirmation message */}
          <p className="font-body text-sm text-gray-600">
            Are you sure you want to delete this phase
            {hasTasks ? ` and ${taskCount} task${taskCount !== 1 ? 's' : ''}` : ''}?
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-5 border-t border-lavender-100 bg-lavender-50/50">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 font-body font-medium text-gray-600 hover:text-gray-800 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-body font-semibold text-white bg-coral-300 hover:bg-coral-400 transition-colors disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <SpinnerIcon />
                Deleting...
              </>
            ) : (
              <>
                <TrashIcon />
                Delete{hasTasks ? ` (${taskCount + 1})` : ''}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default DeletePhaseModal
