/**
 * DeleteTaskModal Component
 *
 * A confirmation modal for deleting a task.
 * Shows the task title being deleted.
 * Styled with cute pastel design system.
 */

import { useEffect } from 'react'
import type { Task } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface DeleteTaskModalProps {
  task: Task | null
  isOpen: boolean
  onClose: () => void
  onConfirm: (taskId: string) => Promise<void>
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

export function DeleteTaskModal({
  task,
  isOpen,
  onClose,
  onConfirm,
  isLoading = false
}: DeleteTaskModalProps): React.JSX.Element | null {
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
    if (!task || isLoading) return
    await onConfirm(task.id)
  }

  if (!isOpen || !task) return null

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
            <h2 className="font-heading text-lg font-bold text-gray-800">Delete Task</h2>
            <p className="font-body text-sm text-gray-500">This action cannot be undone</p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Task title being deleted */}
          <div className="p-3 bg-lavender-50 rounded-lg border border-lavender-100">
            <p className="font-body text-sm text-gray-500 mb-1">Task to delete:</p>
            <p className="font-heading font-semibold text-gray-800">{task.title}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="font-body text-xs text-gray-400">
                {task.estimated_minutes} min
              </span>
              <span className="font-body text-xs text-gray-300">|</span>
              <span className="font-body text-xs text-gray-400 capitalize">
                {task.energy_required} energy
              </span>
            </div>
          </div>

          {/* Confirmation message */}
          <p className="font-body text-sm text-gray-600">
            Are you sure you want to delete this task? This will permanently remove it from the action plan.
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
                Delete
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default DeleteTaskModal
