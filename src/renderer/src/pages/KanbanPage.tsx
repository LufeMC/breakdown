/**
 * KanbanPage Component
 *
 * Displays Action Plans on a Kanban board with three columns:
 * To-do, In Progress, and Complete.
 * Shows count badges on each column header.
 * Uses pastel design system colors.
 * Supports drag-and-drop between columns and swimlanes.
 */

import { useEffect, useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  DndContext,
  DragOverlay,
  useSensor,
  useSensors,
  PointerSensor,
  KeyboardSensor,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import { useAuth } from '@renderer/contexts'
import { useActionPlansStore, useGoalsStore } from '@renderer/stores'
import { KanbanCard } from '@renderer/components'
import { fireCascadeConfetti } from '@renderer/lib/confetti'
import type { KanbanStatus, Goal } from '@renderer/types/database'
import type {
  ActionPlanWithProgress,
  ActionPlanSubstate
} from '@renderer/stores/useActionPlansStore'

// ============================================================================
// Types
// ============================================================================

interface ColumnConfig {
  status: KanbanStatus
  title: string
  bgColor: string
  headerBgColor: string
  borderColor: string
  textColor: string
  countBgColor: string
}

interface SwimlaneConfig {
  substate: ActionPlanSubstate
  title: string
  percentRange: string
  bgColor: string
  headerBgColor: string
  textColor: string
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Swimlane configuration for In Progress column
 * Cards auto-sort into swimlanes based on task completion percentage
 */
const SWIMLANE_CONFIG: SwimlaneConfig[] = [
  {
    substate: 'just_started',
    title: 'Just Started',
    percentRange: '1-33%',
    bgColor: 'bg-sky-50/50',
    headerBgColor: 'bg-sky-100/60',
    textColor: 'text-sky-400'
  },
  {
    substate: 'midway',
    title: 'Midway',
    percentRange: '34-66%',
    bgColor: 'bg-sky-50/70',
    headerBgColor: 'bg-sky-100/80',
    textColor: 'text-sky-400'
  },
  {
    substate: 'almost_done',
    title: 'Almost Done',
    percentRange: '67-99%',
    bgColor: 'bg-sky-100/50',
    headerBgColor: 'bg-sky-200/60',
    textColor: 'text-sky-400'
  }
]

const COLUMN_CONFIG: ColumnConfig[] = [
  {
    status: 'todo',
    title: 'To-do',
    bgColor: 'bg-lavender-50',
    headerBgColor: 'bg-lavender-100',
    borderColor: 'border-lavender-200',
    textColor: 'text-lavender-400',
    countBgColor: 'bg-lavender-200'
  },
  {
    status: 'in_progress',
    title: 'In Progress',
    bgColor: 'bg-sky-50',
    headerBgColor: 'bg-sky-100',
    borderColor: 'border-sky-200',
    textColor: 'text-sky-400',
    countBgColor: 'bg-sky-200'
  },
  {
    status: 'completed',
    title: 'Complete',
    bgColor: 'bg-mint-50',
    headerBgColor: 'bg-mint-100',
    borderColor: 'border-mint-200',
    textColor: 'text-mint-400',
    countBgColor: 'bg-mint-200'
  }
]

/**
 * Filter option for the goal hierarchy dropdown
 */
interface FilterOption {
  id: string
  label: string
  horizon: string
  level: number // indentation level
}

// ============================================================================
// Goal Filter Dropdown Component
// ============================================================================

interface GoalFilterDropdownProps {
  goals: Goal[]
  selectedGoalId: string | null
  onSelect: (goalId: string | null) => void
}

/**
 * Build filter options from goals, grouped by Quarterly > Monthly > Weekly
 */
function buildFilterOptions(goals: Goal[]): FilterOption[] {
  const options: FilterOption[] = []

  // Get all quarterly goals (root level for filtering)
  const quarterlyGoals = goals
    .filter((g) => g.horizon === 'quarterly' && !g.is_ai_generated)
    .sort((a, b) => a.title.localeCompare(b.title))

  for (const quarterly of quarterlyGoals) {
    // Add quarterly goal
    options.push({
      id: quarterly.id,
      label: quarterly.title,
      horizon: 'quarterly',
      level: 0
    })

    // Find monthly children
    const monthlyGoals = goals
      .filter((g) => g.parent_goal_id === quarterly.id && g.horizon === 'monthly')
      .sort((a, b) => a.title.localeCompare(b.title))

    for (const monthly of monthlyGoals) {
      options.push({
        id: monthly.id,
        label: monthly.title,
        horizon: 'monthly',
        level: 1
      })

      // Find weekly children
      const weeklyGoals = goals
        .filter((g) => g.parent_goal_id === monthly.id && g.horizon === 'weekly')
        .sort((a, b) => a.title.localeCompare(b.title))

      for (const weekly of weeklyGoals) {
        options.push({
          id: weekly.id,
          label: weekly.title,
          horizon: 'weekly',
          level: 2
        })
      }
    }
  }

  return options
}

/**
 * Get all descendant goal IDs for a given goal (including the goal itself)
 */
function getDescendantGoalIds(goalId: string, goals: Goal[]): Set<string> {
  const descendants = new Set<string>([goalId])
  const queue = [goalId]

  while (queue.length > 0) {
    const currentId = queue.shift()!
    for (const goal of goals) {
      if (goal.parent_goal_id === currentId && !descendants.has(goal.id)) {
        descendants.add(goal.id)
        queue.push(goal.id)
      }
    }
  }

  return descendants
}

/**
 * Horizon badge colors
 */
const HORIZON_BADGE_COLORS: Record<string, { bg: string; text: string }> = {
  quarterly: { bg: 'bg-lavender-100', text: 'text-lavender-400' },
  monthly: { bg: 'bg-sky-100', text: 'text-sky-400' },
  weekly: { bg: 'bg-mint-100', text: 'text-mint-400' },
  daily: { bg: 'bg-peach-100', text: 'text-peach-400' }
}

function GoalFilterDropdown({
  goals,
  selectedGoalId,
  onSelect
}: GoalFilterDropdownProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const options = useMemo(() => buildFilterOptions(goals), [goals])
  const selectedOption = options.find((o) => o.id === selectedGoalId)

  return (
    <div className="relative">
      {/* Dropdown trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-white border-2 border-lavender-200 rounded-xl font-body text-sm text-gray-700 hover:border-lavender-300 transition-colors shadow-soft min-w-[180px]"
      >
        {/* Filter icon */}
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
          className="text-lavender-300"
        >
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>

        {/* Selected label */}
        <span className="flex-1 text-left truncate">
          {selectedOption ? selectedOption.label : 'All Goals'}
        </span>

        {/* Chevron */}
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
          className={`text-lavender-300 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Clear filter button */}
      {selectedGoalId && (
        <button
          onClick={() => onSelect(null)}
          className="ml-2 px-2 py-2 text-gray-400 hover:text-coral-400 hover:bg-coral-50 rounded-lg transition-colors"
          title="Clear filter"
        >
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
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}

      {/* Dropdown menu */}
      {isOpen && (
        <>
          {/* Backdrop to close on click outside */}
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />

          <div className="absolute top-full left-0 mt-2 w-72 bg-white border-2 border-lavender-100 rounded-xl shadow-soft-lg z-20 py-2 max-h-80 overflow-y-auto">
            {/* All option */}
            <button
              onClick={() => {
                onSelect(null)
                setIsOpen(false)
              }}
              className={`w-full px-4 py-2 text-left font-body text-sm hover:bg-lavender-50 transition-colors flex items-center gap-2 ${
                !selectedGoalId ? 'bg-lavender-50 text-lavender-400 font-medium' : 'text-gray-700'
              }`}
            >
              <span className="w-5 h-5 flex items-center justify-center">
                {!selectedGoalId && (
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
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </span>
              All Goals
            </button>

            {/* Divider */}
            {options.length > 0 && <div className="border-t border-lavender-100 my-2" />}

            {/* Goal options */}
            {options.map((option) => {
              const colors = HORIZON_BADGE_COLORS[option.horizon] || HORIZON_BADGE_COLORS.quarterly
              const isSelected = selectedGoalId === option.id

              return (
                <button
                  key={option.id}
                  onClick={() => {
                    onSelect(option.id)
                    setIsOpen(false)
                  }}
                  className={`w-full px-4 py-2 text-left font-body text-sm hover:bg-lavender-50 transition-colors flex items-center gap-2 ${
                    isSelected ? 'bg-lavender-50 text-lavender-400 font-medium' : 'text-gray-700'
                  }`}
                  style={{ paddingLeft: `${16 + option.level * 16}px` }}
                >
                  {/* Checkmark for selected */}
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">
                    {isSelected && (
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
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>

                  {/* Horizon badge */}
                  <span
                    className={`px-1.5 py-0.5 rounded text-xs font-medium shrink-0 ${colors.bg} ${colors.text}`}
                  >
                    {option.horizon.charAt(0).toUpperCase()}
                  </span>

                  {/* Goal title */}
                  <span className="truncate">{option.label}</span>
                </button>
              )
            })}

            {/* Empty state */}
            {options.length === 0 && (
              <div className="px-4 py-3 text-center">
                <p className="font-body text-sm text-gray-400">No goals to filter by</p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

// ============================================================================
// Empty State Component
// ============================================================================

function EmptyState(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      {/* Cute illustration - simple geometric shapes */}
      <div className="relative w-32 h-32 mb-6">
        {/* Background circle */}
        <div className="absolute inset-0 rounded-full bg-lavender-100 opacity-50" />
        {/* Star/sparkle decorations */}
        <div className="absolute top-2 left-4 w-3 h-3 bg-peach-200 rounded-full animate-pulse" />
        <div className="absolute top-6 right-6 w-2 h-2 bg-mint-200 rounded-full animate-pulse delay-100" />
        <div className="absolute bottom-8 left-6 w-2 h-2 bg-sky-200 rounded-full animate-pulse delay-200" />
        {/* Center icon - Kanban board */}
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-lavender-300"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <line x1="9" y1="3" x2="9" y2="21" />
            <line x1="15" y1="3" x2="15" y2="21" />
          </svg>
        </div>
      </div>

      <h3 className="font-heading text-xl font-bold text-gray-700 mb-2">
        No action plans yet
      </h3>
      <p className="font-body text-gray-500 text-center max-w-sm">
        Create a goal using the{' '}
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-coral-100 text-coral-300 text-sm font-bold">
          +
        </span>{' '}
        button above to get started. Your action plans will appear here!
      </p>
    </div>
  )
}

// ============================================================================
// Loading Skeleton Component
// ============================================================================

function LoadingSkeleton(): React.JSX.Element {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {COLUMN_CONFIG.map((column) => (
        <div
          key={column.status}
          className={`rounded-2xl ${column.bgColor} p-4 min-h-[400px]`}
        >
          {/* Header skeleton */}
          <div className={`rounded-xl ${column.headerBgColor} p-3 mb-4`}>
            <div className="flex items-center justify-between">
              <div className="h-5 bg-white/50 rounded w-20 animate-pulse" />
              <div className="h-5 w-6 bg-white/50 rounded-full animate-pulse" />
            </div>
          </div>
          {/* Card skeletons */}
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="bg-white rounded-xl shadow-soft p-4 animate-pulse"
              >
                <div className="h-4 bg-lavender-100 rounded w-3/4 mb-3" />
                <div className="h-3 bg-lavender-50 rounded w-1/2" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================================================
// Swimlane Component (for In Progress column)
// ============================================================================

interface SwimlaneProps {
  config: SwimlaneConfig
  actionPlans: ActionPlanWithProgress[]
}

function Swimlane({ config, actionPlans }: SwimlaneProps): React.JSX.Element {
  // Make swimlane a drop target - drops to in_progress with specific substate indication
  const { isOver, setNodeRef } = useDroppable({
    id: `swimlane-${config.substate}`,
    data: {
      type: 'swimlane',
      status: 'in_progress' as KanbanStatus,
      substate: config.substate
    }
  })

  // Highlight effect when dragging over
  const highlightClass = isOver ? 'ring-2 ring-sky-300 ring-opacity-50 bg-sky-100/80' : ''

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl ${config.bgColor} p-3 mb-3 last:mb-0 transition-all duration-200 ${highlightClass}`}
    >
      {/* Swimlane Header */}
      <div
        className={`rounded-lg ${config.headerBgColor} px-3 py-2 mb-3 flex items-center justify-between`}
      >
        <div className="flex items-center gap-2">
          <span className={`font-heading font-semibold text-sm ${config.textColor}`}>
            {config.title}
          </span>
          <span className={`font-body text-xs ${config.textColor} opacity-70`}>
            ({config.percentRange})
          </span>
        </div>
        <span
          className={`${config.headerBgColor} ${config.textColor} px-1.5 py-0.5 rounded-full text-xs font-semibold min-w-[20px] text-center`}
        >
          {actionPlans.length}
        </span>
      </div>

      {/* Cards in swimlane */}
      <div className="space-y-2 min-h-[40px]">
        {actionPlans.length === 0 ? (
          <div className="text-center py-2">
            <p className={`font-body text-xs ${config.textColor} opacity-50`}>
              {isOver ? 'Drop here' : 'No items'}
            </p>
          </div>
        ) : (
          actionPlans.map((plan) => <KanbanCard key={plan.id} actionPlan={plan} />)
        )}
      </div>
    </div>
  )
}

// ============================================================================
// Droppable Column Content Component (for non-swimlane columns)
// ============================================================================

interface DroppableColumnContentProps {
  status: KanbanStatus
  actionPlans: ActionPlanWithProgress[]
  borderColor: string
}

function DroppableColumnContent({
  status,
  actionPlans,
  borderColor
}: DroppableColumnContentProps): React.JSX.Element {
  const { isOver, setNodeRef } = useDroppable({
    id: `column-${status}`,
    data: {
      type: 'column',
      status
    }
  })

  // Highlight effect when dragging over
  const highlightClass = isOver ? `ring-2 ${borderColor} ring-opacity-50` : ''

  return (
    <div
      ref={setNodeRef}
      className={`flex-1 space-y-3 min-h-[200px] rounded-xl p-2 transition-all duration-200 ${highlightClass}`}
    >
      {actionPlans.length === 0 && isOver && (
        <div className="text-center py-8">
          <p className="font-body text-sm text-gray-400">Drop here</p>
        </div>
      )}
      {actionPlans.map((plan) => (
        <KanbanCard key={plan.id} actionPlan={plan} />
      ))}
    </div>
  )
}

// ============================================================================
// Kanban Column Component
// ============================================================================

interface KanbanColumnProps {
  config: ColumnConfig
  actionPlans: ActionPlanWithProgress[]
  getActionPlansBySubstate?: (substate: ActionPlanSubstate) => ActionPlanWithProgress[]
}

function KanbanColumn({
  config,
  actionPlans,
  getActionPlansBySubstate
}: KanbanColumnProps): React.JSX.Element {
  const isInProgressColumn = config.status === 'in_progress'

  return (
    <div
      className={`rounded-2xl ${config.bgColor} p-4 min-h-[400px] flex flex-col`}
    >
      {/* Column Header */}
      <div className={`rounded-xl ${config.headerBgColor} p-3 mb-4`}>
        <div className="flex items-center justify-between">
          <h3 className={`font-heading font-bold ${config.textColor}`}>
            {config.title}
          </h3>
          <span
            className={`${config.countBgColor} ${config.textColor} px-2 py-0.5 rounded-full text-sm font-semibold min-w-[24px] text-center`}
          >
            {actionPlans.length}
          </span>
        </div>
      </div>

      {/* Swimlanes for In Progress column */}
      {isInProgressColumn && getActionPlansBySubstate ? (
        <div className="flex-1">
          {SWIMLANE_CONFIG.map((swimlaneConfig) => {
            // Filter action plans that are in_progress AND match this substate
            const swimlanePlans = actionPlans.filter(
              (plan) => plan.substate === swimlaneConfig.substate
            )
            return (
              <Swimlane
                key={swimlaneConfig.substate}
                config={swimlaneConfig}
                actionPlans={swimlanePlans}
              />
            )
          })}
        </div>
      ) : (
        /* Droppable content for non-swimlane columns */
        <DroppableColumnContent
          status={config.status}
          actionPlans={actionPlans}
          borderColor={`ring-${config.status === 'todo' ? 'lavender' : 'mint'}-300`}
        />
      )}
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export function KanbanPage(): React.JSX.Element {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    actionPlans,
    isLoading,
    error,
    fetchActionPlans,
    getActionPlanById,
    updateActionPlanStatus
  } = useActionPlansStore()
  const { goals, goalsById, fetchGoals } = useGoalsStore()

  // Track actively dragging item for overlay
  const [activeId, setActiveId] = useState<string | null>(null)

  // Get filter from URL params
  const filterGoalId = searchParams.get('filter')

  // Handle filter selection - update URL params
  const handleFilterSelect = (goalId: string | null): void => {
    if (goalId) {
      setSearchParams({ filter: goalId })
    } else {
      setSearchParams({})
    }
  }

  // Compute filtered action plans based on selected goal
  const filteredActionPlans = useMemo(() => {
    if (!filterGoalId) {
      return actionPlans
    }

    // Get all descendant goal IDs (including daily goals that have action plans)
    const descendantGoalIds = getDescendantGoalIds(filterGoalId, goals)

    // Filter action plans where their goal_id is in the descendant set
    return actionPlans.filter((plan) => descendantGoalIds.has(plan.goal_id))
  }, [actionPlans, filterGoalId, goals])

  // Helper to get action plans by status from filtered list
  const getFilteredActionPlansByStatus = (status: KanbanStatus): ActionPlanWithProgress[] => {
    return filteredActionPlans.filter((p) => p.kanban_status === status)
  }

  // Helper to get action plans by substate from filtered list
  const getFilteredActionPlansBySubstate = (substate: ActionPlanSubstate): ActionPlanWithProgress[] => {
    return filteredActionPlans.filter((p) => p.substate === substate)
  }

  // Configure sensors for drag detection
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8 // 8px movement required before drag starts
      }
    }),
    useSensor(KeyboardSensor)
  )

  // Fetch action plans and goals on mount
  useEffect(() => {
    if (user?.id) {
      fetchActionPlans(user.id)
      fetchGoals(user.id)
    }
  }, [user?.id, fetchActionPlans, fetchGoals])

  // Check if there are any action plans (in total, regardless of filter)
  const hasActionPlans = actionPlans.length > 0

  // Check if filter results in empty (but there are action plans overall)
  const isFilteredEmpty = hasActionPlans && filteredActionPlans.length === 0 && filterGoalId !== null

  // Get the active action plan for the drag overlay
  const activeActionPlan = activeId ? getActionPlanById(activeId) : undefined

  // Handle drag start - track which item is being dragged
  const handleDragStart = (event: DragStartEvent): void => {
    setActiveId(event.active.id as string)
  }

  // Handle drag end - update status in database
  const handleDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event

    setActiveId(null)

    if (!over) return

    const draggedPlanId = active.id as string
    const draggedPlan = getActionPlanById(draggedPlanId)

    if (!draggedPlan) return

    // Determine the target status from the drop zone
    const overData = over.data.current as
      | { type: 'column'; status: KanbanStatus }
      | { type: 'swimlane'; status: KanbanStatus; substate: ActionPlanSubstate }
      | undefined

    if (!overData) return

    const targetStatus = overData.status

    // Only update if the status actually changed
    if (draggedPlan.kanban_status !== targetStatus) {
      try {
        const result = await updateActionPlanStatus(draggedPlanId, targetStatus)

        // Fire confetti for completion cascade
        if (targetStatus === 'completed' && result.completedGoalIds.length > 0) {
          fireCascadeConfetti(result.completedGoalIds, goalsById)
        }
      } catch (err) {
        // Error handling is done in the store with rollback
        console.error('Failed to update action plan status:', err)
      }
    }
  }

  // Handle drag cancel
  const handleDragCancel = (): void => {
    setActiveId(null)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-gray-800">
              Kanban Board
            </h1>
            <p className="font-body text-gray-500 mt-1">
              Track your action plans from start to finish
            </p>
          </div>

          {/* Filter dropdown */}
          {hasActionPlans && (
            <div className="flex items-center">
              <GoalFilterDropdown
                goals={goals}
                selectedGoalId={filterGoalId}
                onSelect={handleFilterSelect}
              />
            </div>
          )}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-coral-50 border-2 border-coral-200 rounded-xl p-4 mb-6">
          <p className="font-body text-coral-400 text-sm">{error}</p>
        </div>
      )}

      {/* Loading State */}
      {isLoading && <LoadingSkeleton />}

      {/* Empty State */}
      {!isLoading && !hasActionPlans && <EmptyState />}

      {/* Filtered Empty State */}
      {!isLoading && isFilteredEmpty && (
        <div className="flex flex-col items-center justify-center py-12 px-4">
          <div className="relative w-24 h-24 mb-4">
            <div className="absolute inset-0 rounded-full bg-lavender-100 opacity-50" />
            <div className="absolute inset-0 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="36"
                height="36"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-lavender-300"
              >
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
            </div>
          </div>
          <h3 className="font-heading text-lg font-bold text-gray-700 mb-2">
            No matching action plans
          </h3>
          <p className="font-body text-gray-500 text-center max-w-sm mb-4">
            No action plans found for the selected goal filter.
          </p>
          <button
            onClick={() => handleFilterSelect(null)}
            className="px-4 py-2 bg-lavender-100 text-lavender-400 rounded-xl font-body text-sm font-medium hover:bg-lavender-200 transition-colors"
          >
            Clear filter
          </button>
        </div>
      )}

      {/* Kanban Board with DnD Context */}
      {!isLoading && hasActionPlans && !isFilteredEmpty && (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {COLUMN_CONFIG.map((config) => (
              <KanbanColumn
                key={config.status}
                config={config}
                actionPlans={getFilteredActionPlansByStatus(config.status)}
                getActionPlansBySubstate={
                  config.status === 'in_progress' ? getFilteredActionPlansBySubstate : undefined
                }
              />
            ))}
          </div>

          {/* Drag Overlay - shows the card being dragged with lift effect */}
          <DragOverlay>
            {activeActionPlan ? (
              <KanbanCard actionPlan={activeActionPlan} isDragOverlay />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}

export default KanbanPage
