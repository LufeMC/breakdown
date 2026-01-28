/**
 * RecurringGoalCard Component
 *
 * A card component for displaying recurring goal templates with:
 * - Title and recurrence pattern display
 * - Breakdown status badge
 * - Active/inactive toggle
 * - Hover reveal for edit/delete buttons
 */

import { useState } from 'react'
import type { RecurringGoalTemplate, BreakdownStatus } from '@renderer/types/database'
import { formatRecurrencePattern } from '@renderer/stores/useRecurringGoalsStore'

// ============================================================================
// Types
// ============================================================================

export interface RecurringGoalCardProps {
  template: RecurringGoalTemplate
  onEdit?: (template: RecurringGoalTemplate) => void
  onDelete?: (template: RecurringGoalTemplate) => void
  onToggleActive?: (template: RecurringGoalTemplate, isActive: boolean) => void
}

// ============================================================================
// Icons
// ============================================================================

function SpinnerIcon(): React.JSX.Element {
  return (
    <svg
      className="animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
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

function CheckCircleIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  )
}

function XCircleIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  )
}

function ClockIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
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

function RepeatIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m17 2 4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="m7 22-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  )
}

function EditIcon(): React.JSX.Element {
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
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  )
}

function TrashIcon(): React.JSX.Element {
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
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" y1="11" x2="10" y2="17" />
      <line x1="14" y1="11" x2="14" y2="17" />
    </svg>
  )
}

// ============================================================================
// Breakdown Status Badge Component
// ============================================================================

interface BreakdownStatusBadgeProps {
  status: BreakdownStatus
}

function BreakdownStatusBadge({ status }: BreakdownStatusBadgeProps): React.JSX.Element {
  switch (status) {
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">
          <ClockIcon />
          Pending
        </span>
      )
    case 'breaking_down':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-500">
          <SpinnerIcon />
          Breaking down
        </span>
      )
    case 'ready':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-mint-100 text-mint-400">
          <CheckCircleIcon />
          Ready
        </span>
      )
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-coral-100 text-coral-300">
          <XCircleIcon />
          Failed
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-500">
          Unknown
        </span>
      )
  }
}

// ============================================================================
// Toggle Switch Component
// ============================================================================

interface ToggleSwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

function ToggleSwitch({ checked, onChange, disabled }: ToggleSwitchProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-lavender-300 focus:ring-offset-2 ${
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      } ${checked ? 'bg-mint-300' : 'bg-gray-200'}`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

// ============================================================================
// RecurringGoalCard Component
// ============================================================================

export function RecurringGoalCard({
  template,
  onEdit,
  onDelete,
  onToggleActive
}: RecurringGoalCardProps): React.JSX.Element {
  const [isHovered, setIsHovered] = useState(false)

  const recurrenceDisplay = formatRecurrencePattern(template)

  // Handle edit click
  const handleEditClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onEdit?.(template)
  }

  // Handle delete click
  const handleDeleteClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onDelete?.(template)
  }

  // Handle toggle active
  const handleToggleActive = (isActive: boolean): void => {
    onToggleActive?.(template, isActive)
  }

  return (
    <div
      className={`bg-white rounded-xl shadow-soft border-2 transition-all duration-200 overflow-hidden ${
        template.is_active
          ? 'border-lavender-100 hover:shadow-soft-md hover:border-lavender-200'
          : 'border-gray-100 opacity-60'
      }`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Main Card Content */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* Goal Title */}
            <h3 className="font-heading text-base font-semibold text-gray-800 truncate">
              {template.title}
            </h3>

            <div className="flex items-center gap-3 mt-2 flex-wrap">
              {/* Recurrence Pattern */}
              <span className="inline-flex items-center gap-1 text-xs font-medium text-lavender-400">
                <RepeatIcon />
                {recurrenceDisplay}
              </span>

              {/* Last instance date */}
              {template.last_instance_date && (
                <span className="text-xs text-gray-400">
                  Last: {new Date(template.last_instance_date).toLocaleDateString()}
                </span>
              )}
            </div>

            {/* Context preview */}
            {template.context && (
              <p className="mt-2 text-xs text-gray-500 line-clamp-2">{template.context}</p>
            )}
          </div>

          {/* Right Side: Status Badge + Actions */}
          <div className="flex items-start gap-2">
            {/* Edit/Delete buttons (show on hover) */}
            <div
              className={`flex items-center gap-1 transition-opacity duration-200 ${
                isHovered ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {onEdit && (
                <button
                  onClick={handleEditClick}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-sky-500 hover:bg-sky-50 transition-colors"
                  title="Edit recurring goal"
                >
                  <EditIcon />
                </button>
              )}
              {onDelete && (
                <button
                  onClick={handleDeleteClick}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-coral-300 hover:bg-coral-50 transition-colors"
                  title="Delete recurring goal"
                >
                  <TrashIcon />
                </button>
              )}
            </div>

            {/* Breakdown Status Badge */}
            <BreakdownStatusBadge status={template.breakdown_status} />

            {/* Active Toggle */}
            {onToggleActive && (
              <ToggleSwitch
                checked={template.is_active}
                onChange={handleToggleActive}
                disabled={template.breakdown_status !== 'ready'}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default RecurringGoalCard
