/**
 * TaskEditModal Component
 *
 * Modal for editing task properties including:
 * - Title (required)
 * - Time estimate (5-120 minutes)
 * - Energy level (low/medium/high)
 * - Due date (optional)
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import type { Task, EnergyLevel, TaskUpdate } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface TaskEditModalProps {
  /** The task to edit */
  task: Task | null
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal is closed */
  onClose: () => void
  /** Callback when a task is saved */
  onSave: (taskId: string, updates: TaskEditData) => void | Promise<void>
  /** Optional loading state */
  isLoading?: boolean
}

export interface TaskEditData {
  title: string
  estimated_minutes: number
  energy_required: EnergyLevel
  due_date: string | null
}

// ============================================================================
// Constants
// ============================================================================

const ENERGY_LEVELS: { value: EnergyLevel; label: string; description: string; color: string }[] = [
  { value: 'low', label: 'Low', description: 'Easy, routine work', color: 'border-mint-300 bg-mint-50 text-mint-400' },
  { value: 'medium', label: 'Medium', description: 'Moderate focus', color: 'border-sky-300 bg-sky-50 text-sky-400' },
  { value: 'high', label: 'High', description: 'Deep concentration', color: 'border-coral-300 bg-coral-50 text-coral-400' }
]

const MIN_MINUTES = 5
const MAX_MINUTES = 120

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

function ClockIcon(): React.JSX.Element {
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
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  )
}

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

// ============================================================================
// Component
// ============================================================================

export function TaskEditModal({
  task,
  isOpen,
  onClose,
  onSave,
  isLoading = false
}: TaskEditModalProps): React.JSX.Element | null {
  const [title, setTitle] = useState('')
  const [estimatedMinutes, setEstimatedMinutes] = useState(15)
  const [energyRequired, setEnergyRequired] = useState<EnergyLevel>('medium')
  const [dueDate, setDueDate] = useState('')

  const titleInputRef = useRef<HTMLInputElement>(null)

  // Prefill form when modal opens with task data
  useEffect(() => {
    if (isOpen && task) {
      setTitle(task.title)
      setEstimatedMinutes(task.estimated_minutes)
      setEnergyRequired(task.energy_required)
      setDueDate(task.due_date || '')
      // Auto-focus title input
      setTimeout(() => {
        titleInputRef.current?.focus()
      }, 100)
    }
  }, [isOpen, task])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!title.trim() || isLoading || !task) return

      // Clamp minutes to valid range
      const clampedMinutes = Math.min(Math.max(estimatedMinutes, MIN_MINUTES), MAX_MINUTES)

      const updates: TaskEditData = {
        title: title.trim(),
        estimated_minutes: clampedMinutes,
        energy_required: energyRequired,
        due_date: dueDate || null
      }

      await onSave(task.id, updates)
    },
    [title, estimatedMinutes, energyRequired, dueDate, isLoading, task, onSave]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onClose()
      }
    },
    [onClose, isLoading]
  )

  const handleMinutesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10)
    if (!isNaN(value)) {
      setEstimatedMinutes(value)
    }
  }

  if (!isOpen || !task) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-2xl shadow-soft-xl max-w-lg w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100 bg-lavender-50 flex items-center justify-between shrink-0">
          <h2 className="font-heading text-xl font-bold text-gray-800">Edit Task</h2>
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
          {/* Task Title */}
          <div>
            <label htmlFor="task-title" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Task title
            </label>
            <input
              ref={titleInputRef}
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-lg border-2 border-lavender-200 bg-white
                placeholder-gray-400 text-gray-700 font-body text-lg
                focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200"
              autoComplete="off"
            />
          </div>

          {/* Time Estimate */}
          <div>
            <label htmlFor="task-minutes" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Time estimate (minutes)
            </label>
            <div className="relative">
              <input
                id="task-minutes"
                type="number"
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                step={5}
                value={estimatedMinutes}
                onChange={handleMinutesChange}
                disabled={isLoading}
                className="w-full px-4 py-2.5 pl-10 rounded-lg border-2 border-lavender-200 bg-white
                  text-gray-700 font-body
                  focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-all duration-200"
              />
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-lavender-300 pointer-events-none">
                <ClockIcon />
              </div>
            </div>
            <p className="font-body text-xs text-gray-400 mt-1">
              Between {MIN_MINUTES} and {MAX_MINUTES} minutes
            </p>
          </div>

          {/* Energy Level */}
          <div>
            <label className="block font-body text-sm font-medium text-gray-700 mb-2">
              Energy required
            </label>
            <div className="flex gap-2">
              {ENERGY_LEVELS.map((level) => {
                const isSelected = energyRequired === level.value
                return (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => setEnergyRequired(level.value)}
                    disabled={isLoading}
                    className={`flex-1 px-4 py-3 rounded-lg border-2 font-body text-sm font-medium transition-all duration-200
                      ${
                        isSelected
                          ? `${level.color} shadow-soft`
                          : 'border-lavender-200 bg-white text-gray-500 hover:border-lavender-300'
                      }
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                  >
                    <span className="block text-base mb-0.5">{level.label}</span>
                    <span className="text-xs opacity-75">{level.description}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Due Date (Optional) */}
          <div>
            <label htmlFor="task-due-date" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Due date <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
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

export default TaskEditModal
