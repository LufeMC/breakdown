/**
 * KanbanCard Component
 *
 * Displays an Action Plan card on the Kanban board.
 * Shows daily goal title, parent goal chain, task progress,
 * deadline indicator, and color-coded left border.
 *
 * Supports drag-and-drop functionality via @dnd-kit.
 * Click to expand and show inline task list for quick completion.
 */

import { useMemo, useState, useRef, useEffect } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { useGoalsStore, useActionPlansStore } from '@renderer/stores'
import { fireTaskConfetti } from '@renderer/lib/confetti'
import type { ActionPlanWithProgress } from '@renderer/stores/useActionPlansStore'
import type { Goal, Task, PhaseWithTasks } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface KanbanCardProps {
  actionPlan: ActionPlanWithProgress
  onClick?: (actionPlan: ActionPlanWithProgress) => void
  isDragOverlay?: boolean
  /** Controlled expanded state (optional - if not provided, uses internal state) */
  isExpanded?: boolean
  /** Callback when expanded state changes */
  onExpandChange?: (expanded: boolean) => void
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
 * Energy level badge styling for tasks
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
 * Format deadline for display
 * Shows relative time if within 7 days, otherwise nothing
 */
function formatDeadline(deadline: string | null): string | null {
  if (!deadline) return null

  const deadlineDate = new Date(deadline)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  deadlineDate.setHours(0, 0, 0, 0)

  const diffTime = deadlineDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    return 'Overdue'
  } else if (diffDays === 0) {
    return 'Today'
  } else if (diffDays === 1) {
    return 'Tomorrow'
  } else if (diffDays <= 7) {
    return `${diffDays} days`
  }

  // More than 7 days away - don't show
  return null
}

/**
 * Get deadline styling based on urgency
 */
function getDeadlineStyle(deadline: string | null): { bg: string; text: string } {
  if (!deadline) return { bg: '', text: '' }

  const deadlineDate = new Date(deadline)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  deadlineDate.setHours(0, 0, 0, 0)

  const diffTime = deadlineDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 0) {
    return { bg: 'bg-coral-100', text: 'text-coral-400' }
  } else if (diffDays <= 1) {
    return { bg: 'bg-peach-100', text: 'text-peach-400' }
  } else if (diffDays <= 3) {
    return { bg: 'bg-sky-100', text: 'text-sky-400' }
  }
  return { bg: 'bg-lavender-100', text: 'text-lavender-400' }
}

/**
 * Build parent chain string from ancestors
 * Returns something like "Weekly > Monthly" or "Q1 Goal > Monthly > Weekly"
 */
function buildParentChainDisplay(ancestors: Goal[]): string {
  if (ancestors.length === 0) return ''

  // Show from root to immediate parent (excluding the daily goal itself)
  // Reverse so we show: Quarterly > Monthly > Weekly
  return ancestors.map((g) => g.title).join(' › ')
}

/**
 * Get a stable color for a quarterly goal based on its ID
 */
function getQuarterlyColor(goalId: string): string {
  // Use simple hash of ID to pick consistent color
  let hash = 0
  for (let i = 0; i < goalId.length; i++) {
    hash = (hash << 5) - hash + goalId.charCodeAt(i)
    hash = hash & hash // Convert to 32-bit integer
  }
  const index = Math.abs(hash) % QUARTERLY_COLORS.length
  return QUARTERLY_COLORS[index]
}

// ============================================================================
// Component
// ============================================================================

/**
 * KanbanCard - Displays an Action Plan card on the Kanban board
 *
 * Features:
 * - Daily goal title prominently displayed
 * - Parent goal chain shown in smaller text
 * - Task progress with count and mini progress bar
 * - Deadline indicator if within 7 days
 * - Left border colored by root quarterly goal
 * - Soft shadow and rounded corners
 * - Draggable with lift shadow effect
 * - Click to expand inline task list for quick completion
 *
 * @example
 * ```tsx
 * <KanbanCard
 *   actionPlan={plan}
 *   onClick={(plan) => navigate(`/action-plan/${plan.id}`)}
 * />
 * ```
 */
export function KanbanCard({
  actionPlan,
  onClick,
  isDragOverlay,
  isExpanded: controlledExpanded,
  onExpandChange
}: KanbanCardProps): React.JSX.Element {
  const { getAncestors } = useGoalsStore()
  const { completeTask, isCompletingTask } = useActionPlansStore()

  // Internal expanded state (used when not controlled)
  const [internalExpanded, setInternalExpanded] = useState(false)
  const isExpanded = controlledExpanded !== undefined ? controlledExpanded : internalExpanded

  // Ref for click-outside detection
  const cardRef = useRef<HTMLDivElement>(null)

  // Handle click-outside to collapse
  useEffect(() => {
    if (!isExpanded) return

    function handleClickOutside(event: MouseEvent): void {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        if (controlledExpanded !== undefined) {
          onExpandChange?.(false)
        } else {
          setInternalExpanded(false)
        }
      }
    }

    // Add listener on next tick to avoid immediate close from the click that opened it
    const timeoutId = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside)
    }, 0)

    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isExpanded, controlledExpanded, onExpandChange])

  // Draggable hook
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: actionPlan.id,
    data: {
      type: 'action-plan',
      actionPlan
    },
    // Disable dragging when expanded
    disabled: isExpanded
  })

  // Get the ancestor chain for this action plan's goal
  const ancestors = useMemo(() => {
    return getAncestors(actionPlan.goal_id)
  }, [actionPlan.goal_id, getAncestors])

  // Build parent chain display string
  const parentChainDisplay = useMemo(() => {
    return buildParentChainDisplay(ancestors)
  }, [ancestors])

  // Find the root quarterly goal to determine border color
  const borderColor = useMemo(() => {
    // Find the quarterly goal in ancestors (should be first if exists)
    const quarterlyGoal = ancestors.find((g) => g.horizon === 'quarterly')
    if (quarterlyGoal) {
      return getQuarterlyColor(quarterlyGoal.id)
    }
    // If no quarterly ancestor, use the goal's own ID for color
    return getQuarterlyColor(actionPlan.goal_id)
  }, [ancestors, actionPlan.goal_id])

  // Format deadline if applicable
  const deadlineDisplay = formatDeadline(actionPlan.goal.deadline)
  const deadlineStyle = getDeadlineStyle(actionPlan.goal.deadline)

  // Handle click to toggle expanded state
  const handleClick = (): void => {
    if (isDragging) return

    // Toggle expansion
    const newExpanded = !isExpanded
    if (controlledExpanded !== undefined) {
      onExpandChange?.(newExpanded)
    } else {
      setInternalExpanded(newExpanded)
    }

    // Also call onClick if provided
    onClick?.(actionPlan)
  }

  // Handle task checkbox change
  const handleTaskToggle = async (task: Task, event: React.MouseEvent): Promise<void> => {
    // Prevent card click
    event.stopPropagation()

    const newCompleted = task.status !== 'completed'
    try {
      await completeTask(task.id, newCompleted)
      // Fire small confetti when task is completed
      if (newCompleted) {
        fireTaskConfetti()
      }
    } catch (error) {
      // Error is handled in store, toast would be shown
      console.error('Failed to toggle task:', error)
    }
  }

  // Style for drag transform
  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
    cursor: isExpanded ? 'default' : isDragging ? 'grabbing' : 'grab'
  }

  // Additional classes for drag state and expanded state
  const dragClasses = isDragOverlay
    ? 'shadow-soft-lg scale-105 rotate-2 z-50'
    : isDragging
      ? 'shadow-none'
      : isExpanded
        ? 'shadow-soft-md ring-2 ring-coral-200'
        : 'hover:shadow-soft-md'

  // Combine refs for both dnd-kit and click-outside detection
  const combinedRef = (node: HTMLDivElement | null): void => {
    setNodeRef(node)
    ;(cardRef as React.MutableRefObject<HTMLDivElement | null>).current = node
  }

  return (
    <div
      ref={combinedRef}
      style={style}
      className={`bg-white rounded-xl shadow-soft p-4 border-l-4 ${borderColor} ${dragClasses} transition-all duration-200 touch-none`}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleClick()
        }
        // Allow Escape to collapse
        if (e.key === 'Escape' && isExpanded) {
          e.preventDefault()
          if (controlledExpanded !== undefined) {
            onExpandChange?.(false)
          } else {
            setInternalExpanded(false)
          }
        }
      }}
      {...(isExpanded ? {} : listeners)}
      {...attributes}
      role="button"
      tabIndex={0}
      aria-expanded={isExpanded}
    >
      {/* Parent goal chain */}
      {parentChainDisplay && (
        <p className="font-body text-xs text-gray-400 mb-1 line-clamp-1" title={parentChainDisplay}>
          {parentChainDisplay}
        </p>
      )}

      {/* Daily goal title */}
      <h4 className="font-heading font-semibold text-gray-800 text-sm mb-2 line-clamp-2">
        {actionPlan.goal.title}
      </h4>

      {/* Bottom row: Progress and Deadline */}
      <div className="flex items-center justify-between gap-2">
        {/* Progress section */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {/* Mini progress bar */}
          <div className="flex-1 h-1.5 bg-lavender-100 rounded-full overflow-hidden max-w-[80px]">
            <div
              className="h-full bg-coral-200 rounded-full transition-all duration-300"
              style={{ width: `${actionPlan.progress}%` }}
            />
          </div>
          {/* Task count */}
          <span className="font-body text-xs text-gray-500 whitespace-nowrap">
            {actionPlan.completedTasks}/{actionPlan.totalTasks} tasks
          </span>
        </div>

        {/* Deadline badge */}
        {deadlineDisplay && (
          <span
            className={`font-body text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${deadlineStyle.bg} ${deadlineStyle.text}`}
          >
            {deadlineDisplay}
          </span>
        )}
      </div>

      {/* Expanded Task List */}
      {isExpanded && (
        <div className="mt-4 border-t border-lavender-100 pt-4">
          {actionPlan.phases.map((phase: PhaseWithTasks) => (
            <div key={phase.id} className="mb-3 last:mb-0">
              {/* Phase Header */}
              <h5 className="font-heading text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                {phase.title}
              </h5>

              {/* Tasks in this phase */}
              <div className="space-y-2">
                {phase.tasks.map((task: Task) => {
                  const isCompleted = task.status === 'completed'
                  const isTaskLoading = isCompletingTask === task.id
                  const energyStyle = ENERGY_BADGE_STYLES[task.energy_required] || ENERGY_BADGE_STYLES.medium

                  return (
                    <div
                      key={task.id}
                      className={`flex items-start gap-2 p-2 rounded-lg transition-colors ${
                        isCompleted ? 'bg-mint-50' : 'bg-lavender-50 hover:bg-lavender-100'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => handleTaskToggle(task, e)}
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
                        <p
                          className={`font-body text-sm ${
                            isCompleted ? 'text-gray-400 line-through' : 'text-gray-700'
                          }`}
                        >
                          {task.title}
                        </p>
                        {/* Task meta: time estimate and energy */}
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-body text-xs text-gray-400">
                            {task.estimated_minutes} min
                          </span>
                          <span
                            className={`font-body text-xs px-1.5 py-0.5 rounded ${energyStyle.bg} ${energyStyle.text}`}
                          >
                            {energyStyle.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}

          {/* Empty state if no phases/tasks */}
          {actionPlan.phases.length === 0 && (
            <p className="font-body text-sm text-gray-400 text-center py-4">
              No tasks in this action plan
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default KanbanCard
