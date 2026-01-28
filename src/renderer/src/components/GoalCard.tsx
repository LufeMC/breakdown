/**
 * GoalCard Component
 *
 * A feature-rich card component for displaying goals with:
 * - Title and parent goal name display
 * - Deadline and AI badge indicators
 * - Hover reveal for edit/delete buttons
 * - Click to expand showing children or Action Plan link
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGoalsStore } from '@renderer/stores'
import type { Goal, BreakdownStatus } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface GoalCardProps {
  goal: Goal
  onEdit?: (goal: Goal) => void
  onDelete?: (goal: Goal) => void
  onRegenerate?: (goal: Goal) => void
  /** Called when user wants to retry action plan generation for a failed daily goal */
  onRetryActionPlan?: (goal: Goal) => void
  /** Whether an action plan retry is in progress for this goal */
  isRetryingActionPlan?: boolean
}

// ============================================================================
// Helper Functions
// ============================================================================

function formatDeadline(deadline: string | null): string | null {
  if (!deadline) return null
  const date = new Date(deadline)
  const now = new Date()
  const diffDays = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return 'Overdue'
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Tomorrow'
  if (diffDays <= 7) return `${diffDays} days`

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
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

function CalendarIcon(): React.JSX.Element {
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
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function SparklesIcon(): React.JSX.Element {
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
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
      <path d="M5 3v4" />
      <path d="M19 17v4" />
      <path d="M3 5h4" />
      <path d="M17 19h4" />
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

function RefreshIcon(): React.JSX.Element {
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
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  )
}

function ChevronDownIcon(): React.JSX.Element {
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
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function ChevronRightIcon(): React.JSX.Element {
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
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

function ArrowRightIcon(): React.JSX.Element {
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
      <line x1="5" y1="12" x2="19" y2="12" />
      <polyline points="12 5 19 12 12 19" />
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
// GoalCard Component
// ============================================================================

export function GoalCard({ 
  goal, 
  onEdit, 
  onDelete, 
  onRegenerate,
  onRetryActionPlan,
  isRetryingActionPlan = false
}: GoalCardProps): React.JSX.Element {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  const { getGoalById, getChildGoals } = useGoalsStore()

  // Get parent goal if exists
  const parentGoal = goal.parent_goal_id ? getGoalById(goal.parent_goal_id) : null

  // Get children for expanded view
  const children = getChildGoals(goal.id)

  const deadlineDisplay = formatDeadline(goal.deadline)
  const isOverdue = deadlineDisplay === 'Overdue'
  const isDailyGoal = goal.horizon === 'daily'
  const hasChildren = children.length > 0

  // Can regenerate if: not daily goal, has children (breakdown exists)
  const canRegenerate = !isDailyGoal && hasChildren

  // Handle click to toggle expand
  const handleCardClick = (): void => {
    // Only expand if there are children or it's a daily goal with potential action plan
    if (hasChildren || isDailyGoal) {
      setIsExpanded(!isExpanded)
    }
  }

  // Handle edit click
  const handleEditClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onEdit?.(goal)
  }

  // Handle delete click
  const handleDeleteClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onDelete?.(goal)
  }

  // Handle regenerate click
  const handleRegenerateClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onRegenerate?.(goal)
  }

  // Handle retry action plan click
  const handleRetryActionPlanClick = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onRetryActionPlan?.(goal)
  }

  // Can retry action plan if: daily goal with failed breakdown status
  const canRetryActionPlan = isDailyGoal && goal.breakdown_status === 'failed' && onRetryActionPlan

  return (
    <div
      className={`bg-white rounded-xl shadow-soft border-2 border-lavender-100 transition-all duration-200 overflow-hidden
        ${hasChildren || isDailyGoal ? 'cursor-pointer hover:shadow-soft-md hover:border-lavender-200' : ''}
        ${isExpanded ? 'shadow-soft-md border-lavender-200' : ''}
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleCardClick}
    >
      {/* Main Card Content */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            {/* Parent Goal Name */}
            {parentGoal && (
              <p className="font-body text-xs text-gray-400 mb-1 truncate">
                {parentGoal.title}
              </p>
            )}

            {/* Goal Title */}
            <h3 className="font-heading text-base font-semibold text-gray-800 truncate">
              {goal.title}
            </h3>

            <div className="flex items-center gap-3 mt-2 flex-wrap">
              {/* Deadline */}
              {deadlineDisplay && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    isOverdue ? 'text-coral-300' : 'text-gray-500'
                  }`}
                >
                  <CalendarIcon />
                  {deadlineDisplay}
                </span>
              )}

              {/* AI Generated Badge */}
              {goal.is_ai_generated && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-lavender-50 text-lavender-400">
                  <SparklesIcon />
                  AI
                </span>
              )}
            </div>
          </div>

          {/* Right Side: Status Badge + Actions */}
          <div className="flex items-start gap-2">
            {/* Edit/Regenerate/Delete buttons (show on hover) */}
            <div
              className={`flex items-center gap-1 transition-opacity duration-200 ${
                isHovered ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {onEdit && (
                <button
                  onClick={handleEditClick}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-sky-500 hover:bg-sky-50 transition-colors"
                  title="Edit goal"
                >
                  <EditIcon />
                </button>
              )}
              {onRegenerate && canRegenerate && (
                <button
                  onClick={handleRegenerateClick}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-lavender-400 hover:bg-lavender-50 transition-colors"
                  title="Regenerate breakdown"
                >
                  <RefreshIcon />
                </button>
              )}
              {canRetryActionPlan && (
                <button
                  onClick={handleRetryActionPlanClick}
                  disabled={isRetryingActionPlan}
                  className={`p-1.5 rounded-lg transition-colors ${
                    isRetryingActionPlan
                      ? 'text-gray-300 cursor-not-allowed'
                      : 'text-gray-400 hover:text-coral-400 hover:bg-coral-50'
                  }`}
                  title="Retry action plan generation"
                >
                  {isRetryingActionPlan ? <SpinnerIcon /> : <RefreshIcon />}
                </button>
              )}
              {onDelete && (
                <button
                  onClick={handleDeleteClick}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-coral-300 hover:bg-coral-50 transition-colors"
                  title="Delete goal"
                >
                  <TrashIcon />
                </button>
              )}
            </div>

            {/* Breakdown Status Badge */}
            <BreakdownStatusBadge status={goal.breakdown_status} />

            {/* Expand Indicator */}
            {(hasChildren || isDailyGoal) && (
              <span className="text-gray-400 transition-transform duration-200">
                {isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="border-t-2 border-lavender-50 bg-lavender-50/30 p-4">
          {/* Daily Goals: Show Action Plan link */}
          {isDailyGoal && goal.breakdown_status === 'ready' && (
            <Link
              to={`/action-plan/${goal.id}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-mint-100 text-mint-400 font-medium text-sm hover:bg-mint-200 transition-colors"
            >
              View Action Plan
              <ArrowRightIcon />
            </Link>
          )}

          {/* Daily Goals: Breaking down */}
          {isDailyGoal && goal.breakdown_status === 'breaking_down' && (
            <div className="flex items-center gap-2 text-sm text-sky-500">
              <SpinnerIcon />
              <span>Action Plan is being generated...</span>
            </div>
          )}

          {/* Daily Goals: Failed - show retry button */}
          {isDailyGoal && goal.breakdown_status === 'failed' && (
            <div className="space-y-3">
              <p className="text-sm text-coral-400">
                Action Plan generation failed.
              </p>
              {canRetryActionPlan && (
                <button
                  onClick={handleRetryActionPlanClick}
                  disabled={isRetryingActionPlan}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg font-medium text-sm transition-colors ${
                    isRetryingActionPlan
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-coral-100 text-coral-400 hover:bg-coral-200'
                  }`}
                >
                  {isRetryingActionPlan ? (
                    <>
                      <SpinnerIcon />
                      Retrying...
                    </>
                  ) : (
                    <>
                      <RefreshIcon />
                      Retry Action Plan
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Daily Goals: Pending */}
          {isDailyGoal && goal.breakdown_status === 'pending' && (
            <p className="text-sm text-gray-500 italic">
              No Action Plan yet. Breakdown will generate one.
            </p>
          )}

          {/* Non-daily Goals with Children: Show children list */}
          {!isDailyGoal && hasChildren && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                Sub-goals ({children.length})
              </p>
              <ul className="space-y-1.5">
                {children.map((child) => (
                  <li
                    key={child.id}
                    className="flex items-center gap-2 text-sm text-gray-700"
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        child.status === 'completed'
                          ? 'bg-mint-300'
                          : child.status === 'dropped'
                            ? 'bg-gray-300'
                            : 'bg-sky-300'
                      }`}
                    />
                    <span className="truncate flex-1">{child.title}</span>
                    {child.is_ai_generated && (
                      <span className="text-lavender-400">
                        <SparklesIcon />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Non-daily Goals with no Children */}
          {!isDailyGoal && !hasChildren && (
            <p className="text-sm text-gray-500 italic">
              {goal.breakdown_status === 'breaking_down'
                ? 'Sub-goals are being generated...'
                : goal.breakdown_status === 'failed'
                  ? 'Breakdown failed. Try regenerating.'
                  : 'No sub-goals yet. Breakdown will generate them.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default GoalCard
