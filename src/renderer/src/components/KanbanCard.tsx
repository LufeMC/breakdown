/**
 * KanbanCard Component
 *
 * Displays an Action Plan card on the Kanban board.
 * Shows daily goal title, parent goal chain, task progress,
 * deadline indicator, and color-coded left border.
 *
 * Supports drag-and-drop functionality via @dnd-kit.
 */

import { useMemo } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { useGoalsStore } from '@renderer/stores'
import type { ActionPlanWithProgress } from '@renderer/stores/useActionPlansStore'
import type { Goal } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface KanbanCardProps {
  actionPlan: ActionPlanWithProgress
  onClick?: (actionPlan: ActionPlanWithProgress) => void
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
 *
 * @example
 * ```tsx
 * <KanbanCard
 *   actionPlan={plan}
 *   onClick={(plan) => navigate(`/action-plan/${plan.id}`)}
 * />
 * ```
 */
export function KanbanCard({ actionPlan, onClick, isDragOverlay }: KanbanCardProps): React.JSX.Element {
  const { getAncestors } = useGoalsStore()

  // Draggable hook
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: actionPlan.id,
    data: {
      type: 'action-plan',
      actionPlan
    }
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

  // Handle click (only trigger if not dragging)
  const handleClick = (): void => {
    if (!isDragging) {
      onClick?.(actionPlan)
    }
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
      className={`bg-white rounded-xl shadow-soft p-4 border-l-4 ${borderColor} ${dragClasses} transition-shadow duration-200 touch-none`}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          handleClick()
        }
      }}
      {...listeners}
      {...attributes}
      role="button"
      tabIndex={0}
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
    </div>
  )
}

export default KanbanCard
