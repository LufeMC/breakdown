/**
 * RecurringGoalCreateModal Component
 *
 * Modal for creating and editing recurring goal templates with:
 * - Title input
 * - Recurrence type selector (daily/weekly/monthly)
 * - Day picker (checkboxes for days of week or month)
 * - Context textarea
 */

import { useState, useEffect } from 'react'
import type { RecurringGoalTemplate, RecurrenceType } from '@renderer/types/database'
import { DAYS_OF_WEEK, DAY_LABELS } from '@renderer/stores/useRecurringGoalsStore'

// ============================================================================
// Types
// ============================================================================

export interface RecurringGoalFormData {
  title: string
  context: string | null
  recurrence_type: RecurrenceType
  days_of_week: number[] | null
  days_of_month: number[] | null
}

export interface RecurringGoalCreateModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: RecurringGoalFormData) => Promise<void>
  isLoading?: boolean
  /** If provided, the modal is in edit mode */
  template?: RecurringGoalTemplate | null
}

// ============================================================================
// Constants
// ============================================================================

const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string; description: string }[] = [
  { value: 'daily', label: 'Daily', description: 'Every day' },
  { value: 'weekly', label: 'Weekly', description: 'On selected days of the week' },
  { value: 'monthly', label: 'Monthly', description: 'On selected days of the month' }
]

// ============================================================================
// Icons
// ============================================================================

function XIcon(): React.JSX.Element {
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

function SpinnerIcon(): React.JSX.Element {
  return (
    <svg
      className="animate-spin"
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
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

// ============================================================================
// Day Picker Components
// ============================================================================

interface WeekDayPickerProps {
  selectedDays: number[]
  onChange: (days: number[]) => void
}

function WeekDayPicker({ selectedDays, onChange }: WeekDayPickerProps): React.JSX.Element {
  const toggleDay = (day: number): void => {
    if (selectedDays.includes(day)) {
      onChange(selectedDays.filter((d) => d !== day))
    } else {
      onChange([...selectedDays, day].sort((a, b) => a - b))
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {Object.entries(DAYS_OF_WEEK).map(([name, value]) => {
        const isSelected = selectedDays.includes(value)
        return (
          <button
            key={value}
            type="button"
            onClick={() => toggleDay(value)}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isSelected
                ? 'bg-lavender-300 text-white'
                : 'bg-lavender-50 text-lavender-400 hover:bg-lavender-100'
            }`}
          >
            {DAY_LABELS[value]}
          </button>
        )
      })}
    </div>
  )
}

interface MonthDayPickerProps {
  selectedDays: number[]
  onChange: (days: number[]) => void
}

function MonthDayPicker({ selectedDays, onChange }: MonthDayPickerProps): React.JSX.Element {
  const toggleDay = (day: number): void => {
    if (selectedDays.includes(day)) {
      onChange(selectedDays.filter((d) => d !== day))
    } else {
      onChange([...selectedDays, day].sort((a, b) => a - b))
    }
  }

  // Generate days 1-31
  const days = Array.from({ length: 31 }, (_, i) => i + 1)

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {days.map((day) => {
        const isSelected = selectedDays.includes(day)
        return (
          <button
            key={day}
            type="button"
            onClick={() => toggleDay(day)}
            className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
              isSelected
                ? 'bg-lavender-300 text-white'
                : 'bg-lavender-50 text-lavender-400 hover:bg-lavender-100'
            }`}
          >
            {day}
          </button>
        )
      })}
    </div>
  )
}

// ============================================================================
// RecurringGoalCreateModal Component
// ============================================================================

export function RecurringGoalCreateModal({
  isOpen,
  onClose,
  onSave,
  isLoading = false,
  template
}: RecurringGoalCreateModalProps): React.JSX.Element | null {
  const isEditMode = !!template

  // Form state
  const [title, setTitle] = useState('')
  const [context, setContext] = useState('')
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('daily')
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([])
  const [daysOfMonth, setDaysOfMonth] = useState<number[]>([])

  // Reset form when modal opens/closes or template changes
  useEffect(() => {
    if (isOpen) {
      if (template) {
        setTitle(template.title)
        setContext(template.context || '')
        setRecurrenceType(template.recurrence_type)
        setDaysOfWeek(template.days_of_week || [])
        setDaysOfMonth(template.days_of_month || [])
      } else {
        setTitle('')
        setContext('')
        setRecurrenceType('daily')
        setDaysOfWeek([])
        setDaysOfMonth([])
      }
    }
  }, [isOpen, template])

  // Validation
  const isValid = (): boolean => {
    if (!title.trim()) return false
    if (recurrenceType === 'weekly' && daysOfWeek.length === 0) return false
    if (recurrenceType === 'monthly' && daysOfMonth.length === 0) return false
    return true
  }

  // Handle submit
  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!isValid() || isLoading) return

    await onSave({
      title: title.trim(),
      context: context.trim() || null,
      recurrence_type: recurrenceType,
      days_of_week: recurrenceType === 'weekly' ? daysOfWeek : null,
      days_of_month: recurrenceType === 'monthly' ? daysOfMonth : null
    })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-lavender-100">
          <h2 className="font-heading text-lg font-semibold text-gray-800">
            {isEditMode ? 'Edit Recurring Goal' : 'New Recurring Goal'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <XIcon />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Title */}
          <div>
            <label
              htmlFor="title"
              className="block text-sm font-medium text-gray-700 mb-1.5"
            >
              Goal Title
            </label>
            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning workout routine"
              className="w-full px-3 py-2 border-2 border-lavender-100 rounded-lg text-sm focus:outline-none focus:border-lavender-300 transition-colors"
              autoFocus
            />
          </div>

          {/* Recurrence Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Repeat Schedule
            </label>
            <div className="space-y-2">
              {RECURRENCE_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                    recurrenceType === option.value
                      ? 'border-lavender-300 bg-lavender-50'
                      : 'border-lavender-100 hover:border-lavender-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="recurrence_type"
                    value={option.value}
                    checked={recurrenceType === option.value}
                    onChange={() => setRecurrenceType(option.value)}
                    className="mt-0.5 text-lavender-400 focus:ring-lavender-300"
                  />
                  <div>
                    <span className="block text-sm font-medium text-gray-800">
                      {option.label}
                    </span>
                    <span className="block text-xs text-gray-500">{option.description}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Day Picker for Weekly */}
          {recurrenceType === 'weekly' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Days of the Week
              </label>
              <WeekDayPicker selectedDays={daysOfWeek} onChange={setDaysOfWeek} />
              {daysOfWeek.length === 0 && (
                <p className="mt-1.5 text-xs text-coral-400">
                  Please select at least one day
                </p>
              )}
            </div>
          )}

          {/* Day Picker for Monthly */}
          {recurrenceType === 'monthly' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Days of the Month
              </label>
              <MonthDayPicker selectedDays={daysOfMonth} onChange={setDaysOfMonth} />
              {daysOfMonth.length === 0 && (
                <p className="mt-1.5 text-xs text-coral-400">
                  Please select at least one day
                </p>
              )}
            </div>
          )}

          {/* Context */}
          <div>
            <label
              htmlFor="context"
              className="block text-sm font-medium text-gray-700 mb-1.5"
            >
              Context (Optional)
            </label>
            <textarea
              id="context"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Add any additional details or notes..."
              rows={3}
              className="w-full px-3 py-2 border-2 border-lavender-100 rounded-lg text-sm focus:outline-none focus:border-lavender-300 transition-colors resize-none"
            />
            <p className="mt-1 text-xs text-gray-400">
              This context will be used by AI when breaking down the goal.
            </p>
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-lavender-100 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={!isValid() || isLoading}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              isValid() && !isLoading
                ? 'bg-lavender-300 text-white hover:bg-lavender-400'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
            }`}
          >
            {isLoading && <SpinnerIcon />}
            {isEditMode ? 'Save Changes' : 'Create Goal'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default RecurringGoalCreateModal
