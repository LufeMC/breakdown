/**
 * TaskKanbanCard Component
 *
 * Displays a minimal Task card on the Kanban board.
 * Shows task title, time estimate, energy level, and a checkbox to complete.
 * Clicking the card expands it to show full text and linked goal.
 *
 * Supports drag-and-drop functionality via @dnd-kit.
 */

import { useMemo, useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { useGoalsStore, useActionPlansStore } from '@renderer/stores'
import { fireTaskConfetti } from '@renderer/lib/confetti'
import type { Task } from '@renderer/types/database'
import type { ActionPlanWithProgress } from '@renderer/stores/useActionPlansStore'

// ============================================================================
// Types
// ============================================================================

export interface TaskWithContext extends Task {
  actionPlan: ActionPlanWithProgress
  phaseName: string
}

export interface TaskKanbanCardProps {
  task: TaskWithContext
  isDragOverlay?: boolean
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Colors for root quarterly goal border
 * Each quarterly goal gets a color based on its position
 */
const QUARTERLY_COLORS = [
  'border-lavender-300',
  'border-coral-300',
  'border-mint-300',
  'border-sky-300',
  'border-peach-300'
]

/**
 * Energy level badge styling
 */
const ENERGY_BADGE_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  low: { bg: 'bg-mint-100', text: 'text-mint-400', label: 'Low' },
  medium: { bg: 'bg-sky-100', text: 'text-sky-400', label: 'Med' },
  high: { bg: 'bg-coral-100', text: 'text-coral-400', label: 'High' }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get a stable color for a quarterly goal based on its ID
 */
function getQuarterlyColor(goalId: string): string {
  let hash = 0
  for (let i = 0; i < goalId.length; i++) {
    hash = (hash << 5) - hash + goalId.charCodeAt(i)
    hash = hash & hash
  }
  const index = Math.abs(hash) % QUARTERLY_COLORS.length
  return QUARTERLY_COLORS[index]
}

/**
 * Clean up phase name by removing redundant "Phase X:" prefix if present
 */
function cleanPhaseName(phaseName: string): string {
  // Remove patterns like "Phase 1: Phase 1:" or just "Phase 1:"
  return phaseName
    .replace(/^Phase\s*\d*:\s*Phase\s*\d*:\s*/i, '')
    .replace(/^Phase\s*\d*:\s*/i, '')
    .trim()
}

/**
 * Format a due date string to a short, readable format
 * e.g., "2026-02-06" -> "Feb 6"
 */
function formatDueDate(dateStr: string | null): string | null {
  if (!dateStr) return null
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const date = new Date(dateStr)
  
  if (isNaN(date.getTime())) return null
  
  const month = months[date.getMonth()]
  const day = date.getDate()
  
  return `${month} ${day}`
}

/**
 * Check if a date is past due (before today)
 */
function isPastDue(dateStr: string | null): boolean {
  if (!dateStr) return false
  
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const dueDate = new Date(dateStr)
  dueDate.setHours(0, 0, 0, 0)
  
  return dueDate < today
}

/**
 * Check if a date is today
 */
function isToday(dateStr: string | null): boolean {
  if (!dateStr) return false
  
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const dueDate = new Date(dateStr)
  dueDate.setHours(0, 0, 0, 0)
  
  return dueDate.getTime() === today.getTime()
}

/**
 * Format a goal title to be more user-friendly
 * Converts date prefixes like "2026-02-06:" to "Feb 6:"
 * Converts date ranges like "2026-02-06 to 2026-02-08:" to "Feb 6 - Feb 8:"
 */
function formatGoalTitle(title: string): string {
  // Match date range pattern: YYYY-MM-DD to YYYY-MM-DD
  const dateRangePattern = /(\d{4})-(\d{2})-(\d{2})\s*(?:to|-)\s*(\d{4})-(\d{2})-(\d{2})/g
  
  // Match single date pattern: YYYY-MM-DD
  const singleDatePattern = /(\d{4})-(\d{2})-(\d{2})/g
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  
  // First replace date ranges
  let result = title.replace(dateRangePattern, (_match, _y1, m1, d1, _y2, m2, d2) => {
    const month1 = months[parseInt(m1, 10) - 1]
    const day1 = parseInt(d1, 10)
    const month2 = months[parseInt(m2, 10) - 1]
    const day2 = parseInt(d2, 10)
    
    // If same month, show "Feb 6-8"
    if (month1 === month2) {
      return `${month1} ${day1}-${day2}`
    }
    return `${month1} ${day1} - ${month2} ${day2}`
  })
  
  // Then replace remaining single dates
  result = result.replace(singleDatePattern, (_match, _y, m, d) => {
    const month = months[parseInt(m, 10) - 1]
    const day = parseInt(d, 10)
    return `${month} ${day}`
  })
  
  return result
}

// ============================================================================
// Component
// ============================================================================

/**
 * TaskKanbanCard - Displays a minimal Task card on the Kanban board
 *
 * Features:
 * - Task title prominently displayed
 * - Time estimate and energy level badges
 * - Checkbox to toggle completion
 * - Draggable with lift shadow effect
 * - Color-coded left border by quarterly goal
 */
export function TaskKanbanCard({
  task,
  isDragOverlay
}: TaskKanbanCardProps): React.JSX.Element {
  const { getAncestors, goals } = useGoalsStore()
  const { completeTask, isCompletingTask } = useActionPlansStore()
  const [isExpanded, setIsExpanded] = useState(false)

  const isCompleted = task.status === 'completed'
  const isTaskLoading = isCompletingTask === task.id
  const energyStyle = ENERGY_BADGE_STYLES[task.energy_required] || ENERGY_BADGE_STYLES.medium

  // Draggable hook
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: {
      type: 'task',
      task
    }
  })

  // Get the ancestor chain for border color and display
  const ancestors = useMemo(() => {
    return getAncestors(task.actionPlan.goal_id)
  }, [task.actionPlan.goal_id, getAncestors])

  // Get the linked daily goal
  const dailyGoal = useMemo(() => {
    return goals.find((g) => g.id === task.actionPlan.goal_id)
  }, [goals, task.actionPlan.goal_id])

  // Find the root quarterly goal to determine border color
  const borderColor = useMemo(() => {
    const quarterlyGoal = ancestors.find((g) => g.horizon === 'quarterly')
    if (quarterlyGoal) {
      return getQuarterlyColor(quarterlyGoal.id)
    }
    return getQuarterlyColor(task.actionPlan.goal_id)
  }, [ancestors, task.actionPlan.goal_id])

  // Handle task checkbox toggle
  const handleTaskToggle = async (event: React.MouseEvent): Promise<void> => {
    event.stopPropagation()

    const newCompleted = !isCompleted
    try {
      await completeTask(task.id, newCompleted)
      if (newCompleted) {
        fireTaskConfetti()
      }
    } catch (error) {
      console.error('Failed to toggle task:', error)
    }
  }

  // Handle card click to expand/collapse
  const handleCardClick = (event: React.MouseEvent): void => {
    // Don't expand if clicking on checkbox
    if ((event.target as HTMLElement).closest('button')) {
      return
    }
    setIsExpanded(!isExpanded)
  }

  // Style for drag transform
  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
    cursor: isDragging ? 'grabbing' : 'grab'
  }

  // Additional classes for drag state
  const dragClasses = isDragOverlay
    ? 'shadow-soft-lg scale-105 rotate-2 z-50'
    : isDragging
      ? 'shadow-none'
      : 'hover:shadow-soft-md'

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-white rounded-xl shadow-soft p-3 border-l-4 ${borderColor} ${dragClasses} transition-all duration-200 touch-none cursor-pointer`}
      onClick={handleCardClick}
      {...listeners}
      {...attributes}
    >
      <div className="flex items-start gap-2">
        {/* Checkbox */}
        <button
          type="button"
          onClick={handleTaskToggle}
          disabled={isTaskLoading}
          className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center transition-colors mt-0.5 ${
            isCompleted
              ? 'bg-mint-200 border-mint-300 text-mint-400'
              : 'border-lavender-300 hover:border-coral-300'
          } ${isTaskLoading ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
          aria-label={isCompleted ? 'Mark as incomplete' : 'Mark as complete'}
        >
          {isTaskLoading ? (
            <svg
              className="w-3 h-3 animate-spin text-coral-300"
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
          ) : isCompleted ? (
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          ) : null}
        </button>

        {/* Task content */}
        <div className="flex-1 min-w-0">
          {/* Task title - full text when expanded, truncated when collapsed */}
          <h4
            className={`font-heading font-semibold text-sm mb-1.5 ${
              isExpanded ? '' : 'line-clamp-2'
            } ${isCompleted ? 'text-gray-400 line-through' : 'text-gray-800'}`}
          >
            {task.title}
          </h4>

          {/* Task meta: time estimate, energy, and due date */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-body text-xs text-gray-500">
              {task.estimated_minutes} min
            </span>
            <span
              className={`font-body text-xs px-1.5 py-0.5 rounded ${energyStyle.bg} ${energyStyle.text}`}
            >
              {energyStyle.label}
            </span>
            {task.due_date && (
              <span
                className={`font-body text-xs px-1.5 py-0.5 rounded flex items-center gap-1 ${
                  isPastDue(task.due_date) && task.status !== 'completed'
                    ? 'bg-coral-100 text-coral-400'
                    : isToday(task.due_date)
                      ? 'bg-peach-100 text-peach-400'
                      : 'bg-gray-100 text-gray-500'
                }`}
              >
                <svg
                  className="w-3 h-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                {formatDueDate(task.due_date)}
              </span>
            )}
          </div>

          {/* Expanded content: phase and linked goal */}
          {isExpanded && (
            <div className="mt-3 pt-3 border-t border-gray-100 space-y-2">
              {/* Phase */}
              <div className="flex items-center gap-1.5">
                <svg
                  className="w-3.5 h-3.5 text-lavender-300"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h7"
                  />
                </svg>
                <span className="font-body text-xs text-gray-500">
                  {cleanPhaseName(task.phaseName) || task.phaseName}
                </span>
              </div>

              {/* Linked Goal */}
              {dailyGoal && (
                <div className="flex items-start gap-1.5">
                  <svg
                    className="w-3.5 h-3.5 text-coral-300 mt-0.5 flex-shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                  <span className="font-body text-xs text-gray-600">
                    {formatGoalTitle(dailyGoal.title)}
                  </span>
                </div>
              )}

              {/* Goal hierarchy breadcrumb */}
              {ancestors.length > 0 && (
                <div className="flex items-start gap-1.5">
                  <svg
                    className="w-3.5 h-3.5 text-sky-300 mt-0.5 flex-shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
                    />
                  </svg>
                  <span className="font-body text-xs text-gray-500">
                    {ancestors
                      .slice()
                      .reverse()
                      .map((a) => formatGoalTitle(a.title))
                      .join(' → ')}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Expand/collapse indicator */}
          <div className="flex justify-center mt-1">
            <svg
              className={`w-4 h-4 text-gray-300 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TaskKanbanCard
