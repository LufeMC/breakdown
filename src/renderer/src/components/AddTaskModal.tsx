/**
 * AddTaskModal Component
 *
 * Modal for adding a new task to a phase.
 * Includes form validation for task properties:
 * - Title (required)
 * - Estimated minutes (5-45 min range)
 * - Energy level (low/medium/high)
 * - Due date (optional)
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import type { EnergyLevel } from '@renderer/types/database'
import type { TaskFormData } from '@renderer/stores/useActionPlansStore'

// ============================================================================
// Types
// ============================================================================

export interface AddTaskModalProps {
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when the modal is closed */
  onClose: () => void
  /** Callback when a task is saved */
  onSave: (task: TaskFormData) => Promise<void>
  /** Optional loading state */
  isLoading?: boolean
  /** Phase title for context */
  phaseTitle: string
}

// ============================================================================
// Constants
// ============================================================================

const MIN_MINUTES = 5
const MAX_MINUTES = 45

const ENERGY_OPTIONS: { value: EnergyLevel; label: string; color: string }[] = [
  { value: 'low', label: 'Low', color: 'bg-mint-100 text-mint-400 border-mint-200' },
  { value: 'medium', label: 'Medium', color: 'bg-sky-100 text-sky-400 border-sky-200' },
  { value: 'high', label: 'High', color: 'bg-coral-100 text-coral-400 border-coral-200' }
]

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

// ============================================================================
// Component
// ============================================================================

export function AddTaskModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
  phaseTitle
}: AddTaskModalProps): React.JSX.Element | null {
  const [title, setTitle] = useState('')
  const [estimatedMinutes, setEstimatedMinutes] = useState(15)
  const [energyRequired, setEnergyRequired] = useState<EnergyLevel>('medium')
  const [dueDate, setDueDate] = useState('')
  const [minutesError, setMinutesError] = useState<string | null>(null)

  const titleInputRef = useRef<HTMLInputElement>(null)

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setTitle('')
      setEstimatedMinutes(15)
      setEnergyRequired('medium')
      setDueDate('')
      setMinutesError(null)
      // Auto-focus title input
      setTimeout(() => {
        titleInputRef.current?.focus()
      }, 100)
    }
  }, [isOpen])

  // Validate minutes
  const validateMinutes = useCallback((value: number): boolean => {
    if (value < MIN_MINUTES) {
      setMinutesError(`Minimum is ${MIN_MINUTES} minutes`)
      return false
    }
    if (value > MAX_MINUTES) {
      setMinutesError(`Maximum is ${MAX_MINUTES} minutes`)
      return false
    }
    setMinutesError(null)
    return true
  }, [])

  const handleMinutesChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = parseInt(e.target.value, 10)
      if (!isNaN(value)) {
        setEstimatedMinutes(value)
        validateMinutes(value)
      }
    },
    [validateMinutes]
  )

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!title.trim() || isLoading) return

      // Validate minutes before submit
      if (!validateMinutes(estimatedMinutes)) return

      const taskData: TaskFormData = {
        title: title.trim(),
        estimated_minutes: estimatedMinutes,
        energy_required: energyRequired,
        due_date: dueDate || null
      }

      await onSave(taskData)
    },
    [title, estimatedMinutes, energyRequired, dueDate, isLoading, onSave, validateMinutes]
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

  const isValid = title.trim() && !minutesError

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
      onKeyDown={handleKeyDown}
    >
      <div className="bg-white rounded-2xl shadow-soft-xl max-w-lg w-full mx-4 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-lavender-100 bg-lavender-50 flex items-center justify-between">
          <div>
            <h2 className="font-heading text-xl font-bold text-gray-800">Add Task</h2>
            <p className="font-body text-sm text-gray-500 mt-0.5">
              Adding to: <span className="font-medium">{phaseTitle}</span>
            </p>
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
          {/* Task Title */}
          <div>
            <label htmlFor="task-title" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              What needs to be done?
            </label>
            <input
              ref={titleInputRef}
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Review project requirements"
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-lg border-2 border-lavender-200 bg-white
                placeholder-gray-400 text-gray-700 font-body text-lg
                focus:outline-none focus:border-coral-300 focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200"
              autoComplete="off"
            />
          </div>

          {/* Estimated Time */}
          <div>
            <label htmlFor="task-minutes" className="block font-body text-sm font-medium text-gray-700 mb-1.5">
              Estimated time (minutes)
            </label>
            <div className="relative">
              <input
                id="task-minutes"
                type="number"
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                value={estimatedMinutes}
                onChange={handleMinutesChange}
                disabled={isLoading}
                className={`w-full px-4 py-2.5 pl-10 rounded-lg border-2 bg-white
                  text-gray-700 font-body
                  focus:outline-none focus:ring-2
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-all duration-200
                  ${minutesError
                    ? 'border-coral-300 focus:border-coral-300 focus:ring-coral-100'
                    : 'border-lavender-200 focus:border-coral-300 focus:ring-coral-100'
                  }`}
              />
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-lavender-300 pointer-events-none">
                <ClockIcon />
              </div>
            </div>
            {minutesError && (
              <p className="mt-1 font-body text-sm text-coral-400">{minutesError}</p>
            )}
            <p className="mt-1 font-body text-xs text-gray-400">
              Between {MIN_MINUTES} and {MAX_MINUTES} minutes
            </p>
          </div>

          {/* Energy Level */}
          <div>
            <label className="block font-body text-sm font-medium text-gray-700 mb-2">
              Energy required
            </label>
            <div className="flex gap-2">
              {ENERGY_OPTIONS.map((option) => {
                const isSelected = energyRequired === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setEnergyRequired(option.value)}
                    disabled={isLoading}
                    className={`flex-1 px-4 py-2.5 rounded-lg border-2 font-body text-sm font-medium transition-all duration-200
                      ${
                        isSelected
                          ? `${option.color} shadow-soft`
                          : 'border-lavender-200 bg-white text-gray-500 hover:border-lavender-300'
                      }
                      disabled:opacity-50 disabled:cursor-not-allowed
                    `}
                  >
                    {option.label}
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
                  Add Task
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddTaskModal
