/**
 * KanbanPage Component
 *
 * Displays Tasks on a Kanban board with three columns:
 * To-do, In Progress, and Complete.
 * Shows count badges on each column header.
 * Uses pastel design system colors.
 * Supports drag-and-drop between columns.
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
import { useActionPlansRealtime } from '@renderer/hooks'
import { TaskKanbanCard, KanbanBoardSkeleton, EmptyState } from '@renderer/components'
import type { TaskWithContext } from '@renderer/components'
import { fireTaskConfetti } from '@renderer/lib/confetti'
import type { KanbanStatus, Goal } from '@renderer/types/database'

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

interface SubSectionConfig {
  status: KanbanStatus
  title: string
  textColor: string
  borderColor: string
  ringColor: string
}

// ============================================================================
// Constants
// ============================================================================

/** Main column configs for To-do and Complete */
const TODO_CONFIG: ColumnConfig = {
  status: 'todo',
  title: 'To-do',
  bgColor: 'bg-lavender-50',
  headerBgColor: 'bg-lavender-100',
  borderColor: 'border-lavender-200',
  textColor: 'text-lavender-400',
  countBgColor: 'bg-lavender-200'
}

const COMPLETED_CONFIG: ColumnConfig = {
  status: 'completed',
  title: 'Complete',
  bgColor: 'bg-mint-50',
  headerBgColor: 'bg-mint-100',
  borderColor: 'border-mint-200',
  textColor: 'text-mint-400',
  countBgColor: 'bg-mint-200'
}

/** Sub-sections within In Progress column */
const IN_PROGRESS_SUBSECTIONS: SubSectionConfig[] = [
  {
    status: 'about_to_do',
    title: 'About to Do',
    textColor: 'text-peach-400',
    borderColor: 'border-peach-200',
    ringColor: 'ring-peach-300'
  },
  {
    status: 'doing',
    title: 'Doing',
    textColor: 'text-sky-400',
    borderColor: 'border-sky-200',
    ringColor: 'ring-sky-300'
  },
  {
    status: 'almost_done',
    title: 'Almost Done',
    textColor: 'text-lemon-400',
    borderColor: 'border-lemon-200',
    ringColor: 'ring-lemon-300'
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

/**
 * Sort options for the Kanban board
 */
type SortOption = 'default' | 'deadline_asc' | 'deadline_desc'

interface SortConfig {
  value: SortOption
  label: string
  icon: string
}

/**
 * Date filter options for showing tasks due today/tomorrow
 */
type DateFilter = 'all' | 'today' | 'tomorrow'

interface DateFilterConfig {
  value: DateFilter
  label: string
}

const DATE_FILTER_OPTIONS: DateFilterConfig[] = [
  { value: 'all', label: 'All' },
  { value: 'today', label: 'Today' },
  { value: 'tomorrow', label: 'Tomorrow' }
]

/**
 * Helper to get date string in YYYY-MM-DD format for comparison (local timezone)
 */
function getDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Get today's date string
 */
function getTodayString(): string {
  return getDateString(new Date())
}

/**
 * Get tomorrow's date string
 */
function getTomorrowString(): string {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return getDateString(tomorrow)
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
 * Build filter options from goals, showing all user-created root goals
 * with their descendants organized hierarchically
 */
function buildFilterOptions(goals: Goal[]): FilterOption[] {
  const options: FilterOption[] = []

  // Get all root goals (no parent) that are user-created (not AI-generated)
  // These can be any horizon - quarterly, monthly, weekly, or daily
  const rootGoals = goals
    .filter((g) => !g.parent_goal_id && !g.is_ai_generated)
    .sort((a, b) => a.title.localeCompare(b.title))

  /**
   * Recursively add a goal and its children to the options list
   */
  function addGoalWithChildren(goal: Goal, level: number): void {
    options.push({
      id: goal.id,
      label: goal.title,
      horizon: goal.horizon,
      level
    })

    // Find direct children
    const children = goals
      .filter((g) => g.parent_goal_id === goal.id)
      .sort((a, b) => a.title.localeCompare(b.title))

    for (const child of children) {
      addGoalWithChildren(child, level + 1)
    }
  }

  // Add each root goal with its hierarchy
  for (const rootGoal of rootGoals) {
    addGoalWithChildren(rootGoal, 0)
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

const SORT_OPTIONS: SortConfig[] = [
  { value: 'default', label: 'Default', icon: 'layers' },
  { value: 'deadline_asc', label: 'Deadline (Soonest)', icon: 'arrow-up' },
  { value: 'deadline_desc', label: 'Deadline (Latest)', icon: 'arrow-down' }
]

// ============================================================================
// Sort Dropdown Component
// ============================================================================

interface SortDropdownProps {
  selectedSort: SortOption
  onSelect: (sort: SortOption) => void
}

function SortDropdown({ selectedSort, onSelect }: SortDropdownProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const selectedConfig = SORT_OPTIONS.find((s) => s.value === selectedSort) || SORT_OPTIONS[0]

  const renderIcon = (iconName: string, className: string): React.JSX.Element => {
    switch (iconName) {
      case 'arrow-up':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <line x1="12" y1="19" x2="12" y2="5" />
            <polyline points="5 12 12 5 19 12" />
          </svg>
        )
      case 'arrow-down':
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <line x1="12" y1="5" x2="12" y2="19" />
            <polyline points="19 12 12 19 5 12" />
          </svg>
        )
      default:
        return (
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <polygon points="12 2 2 7 12 12 22 7 12 2" />
            <polyline points="2 17 12 22 22 17" />
            <polyline points="2 12 12 17 22 12" />
          </svg>
        )
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-white border-2 border-lavender-200 rounded-xl font-body text-sm text-gray-700 hover:border-lavender-300 transition-colors shadow-soft min-w-[160px]"
      >
        {renderIcon(selectedConfig.icon, 'text-lavender-300')}
        <span className="flex-1 text-left truncate">{selectedConfig.label}</span>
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

      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute top-full left-0 mt-2 w-48 bg-white border-2 border-lavender-100 rounded-xl shadow-soft-lg z-20 py-2">
            {SORT_OPTIONS.map((option) => {
              const isSelected = selectedSort === option.value
              return (
                <button
                  key={option.value}
                  onClick={() => {
                    onSelect(option.value)
                    setIsOpen(false)
                  }}
                  className={`w-full px-4 py-2 text-left font-body text-sm hover:bg-lavender-50 transition-colors flex items-center gap-2 ${isSelected ? 'bg-lavender-50 text-lavender-400 font-medium' : 'text-gray-700'
                    }`}
                >
                  <span className="w-5 h-5 flex items-center justify-center shrink-0">
                    {isSelected && (
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </span>
                  {renderIcon(option.icon, 'text-lavender-300')}
                  <span>{option.label}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

// ============================================================================
// Date Filter Buttons Component
// ============================================================================

interface DateFilterButtonsProps {
  selectedFilter: DateFilter
  onSelect: (filter: DateFilter) => void
}

function DateFilterButtons({ selectedFilter, onSelect }: DateFilterButtonsProps): React.JSX.Element {
  return (
    <div className="flex items-center bg-white border-2 border-lavender-200 rounded-xl shadow-soft overflow-hidden">
      {DATE_FILTER_OPTIONS.map((option, index) => {
        const isSelected = selectedFilter === option.value
        const isFirst = index === 0
        const isLast = index === DATE_FILTER_OPTIONS.length - 1
        
        return (
          <button
            key={option.value}
            onClick={() => onSelect(option.value)}
            className={`px-3 py-2 font-body text-sm transition-colors ${
              isSelected
                ? 'bg-lavender-100 text-lavender-400 font-medium'
                : 'text-gray-600 hover:bg-lavender-50'
            } ${!isFirst ? 'border-l border-lavender-200' : ''} ${
              isFirst ? 'rounded-l-lg' : ''
            } ${isLast ? 'rounded-r-lg' : ''}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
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
    <div className="relative flex items-center">
      {/* Dropdown trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 bg-white border-2 border-lavender-200 rounded-xl font-body text-sm text-gray-700 hover:border-lavender-300 transition-colors shadow-soft min-w-[120px] max-w-[200px]"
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
          className="text-lavender-300 shrink-0"
        >
          <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
        </svg>

        {/* Selected label */}
        <span className="flex-1 text-left truncate min-w-0">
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
          className={`text-lavender-300 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`}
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

          <div className="absolute top-full right-0 mt-2 w-72 bg-white border-2 border-lavender-100 rounded-xl shadow-soft-lg z-20 py-2 max-h-80 overflow-y-auto">
            {/* All option */}
            <button
              onClick={() => {
                onSelect(null)
                setIsOpen(false)
              }}
              className={`w-full px-4 py-2 text-left font-body text-sm hover:bg-lavender-50 transition-colors flex items-center gap-2 ${!selectedGoalId ? 'bg-lavender-50 text-lavender-400 font-medium' : 'text-gray-700'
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
                  className={`w-full px-4 py-2 text-left font-body text-sm hover:bg-lavender-50 transition-colors flex items-center gap-2 ${isSelected ? 'bg-lavender-50 text-lavender-400 font-medium' : 'text-gray-700'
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
// Droppable Column Content Component
// ============================================================================

interface DroppableColumnContentProps {
  status: KanbanStatus
  tasks: TaskWithContext[]
  borderColor: string
}

function DroppableColumnContent({
  status,
  tasks,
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
      {tasks.length === 0 && isOver && (
        <div className="text-center py-8">
          <p className="font-body text-sm text-gray-400">Drop here</p>
        </div>
      )}
      {tasks.map((task) => (
        <TaskKanbanCard key={task.id} task={task} />
      ))}
    </div>
  )
}

// ============================================================================
// Kanban Column Component (for To-do and Complete)
// ============================================================================

interface KanbanColumnProps {
  config: ColumnConfig
  tasks: TaskWithContext[]
}

function KanbanColumn({
  config,
  tasks
}: KanbanColumnProps): React.JSX.Element {
  const ringColor = config.status === 'todo' ? 'ring-lavender-300' : 'ring-mint-300'
  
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
            {tasks.length}
          </span>
        </div>
      </div>

      {/* Droppable content */}
      <DroppableColumnContent
        status={config.status}
        tasks={tasks}
        borderColor={ringColor}
      />
    </div>
  )
}

// ============================================================================
// In Progress Column Component (with sub-sections)
// ============================================================================

interface InProgressColumnProps {
  getTasksByStatus: (status: KanbanStatus) => TaskWithContext[]
}

function InProgressColumn({ getTasksByStatus }: InProgressColumnProps): React.JSX.Element {
  // Calculate total count across all in-progress sub-sections
  const totalCount = IN_PROGRESS_SUBSECTIONS.reduce(
    (sum, section) => sum + getTasksByStatus(section.status).length,
    0
  )

  return (
    <div className="rounded-2xl bg-sky-50 p-4 min-h-[400px] flex flex-col">
      {/* Main Column Header */}
      <div className="rounded-xl bg-sky-100 p-3 mb-4">
        <div className="flex items-center justify-between">
          <h3 className="font-heading font-bold text-sky-400">In Progress</h3>
          <span className="bg-sky-200 text-sky-400 px-2 py-0.5 rounded-full text-sm font-semibold min-w-[24px] text-center">
            {totalCount}
          </span>
        </div>
      </div>

      {/* Sub-sections */}
      <div className="flex-1 space-y-4">
        {IN_PROGRESS_SUBSECTIONS.map((section) => {
          const tasks = getTasksByStatus(section.status)
          return (
            <div key={section.status} className="flex flex-col">
              {/* Sub-section Header */}
              <div className={`flex items-center justify-between mb-2 px-2`}>
                <h4 className={`font-body text-sm font-semibold ${section.textColor}`}>
                  {section.title}
                </h4>
                <span className={`${section.textColor} text-xs font-medium`}>
                  {tasks.length}
                </span>
              </div>
              
              {/* Sub-section Droppable Content */}
              <DroppableColumnContent
                status={section.status}
                tasks={tasks}
                borderColor={section.ringColor}
              />
            </div>
          )
        })}
      </div>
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
    completeTask,
    updateTaskKanbanStatus
  } = useActionPlansStore()
  const { goals, goalsById, fetchGoals } = useGoalsStore()

  // Enable real-time updates for action plans
  useActionPlansRealtime(user?.id)

  // Track actively dragging item for overlay
  const [activeId, setActiveId] = useState<string | null>(null)

  // Get filter, sort, and date filter from URL params
  const filterGoalId = searchParams.get('filter')
  const sortParam = searchParams.get('sort') as SortOption | null
  const dateFilterParam = searchParams.get('date') as DateFilter | null
  const currentSort: SortOption = sortParam && ['default', 'deadline_asc', 'deadline_desc'].includes(sortParam)
    ? sortParam
    : 'deadline_asc'
  const currentDateFilter: DateFilter = dateFilterParam && ['all', 'today', 'tomorrow'].includes(dateFilterParam)
    ? dateFilterParam
    : 'all'

  // Helper to build URL params preserving all filters
  const buildSearchParams = (
    goalId: string | null,
    sort: SortOption,
    dateFilter: DateFilter
  ): Record<string, string> => {
    const newParams: Record<string, string> = {}
    if (goalId) {
      newParams.filter = goalId
    }
    if (sort !== 'default') {
      newParams.sort = sort
    }
    if (dateFilter !== 'all') {
      newParams.date = dateFilter
    }
    return newParams
  }

  // Handle filter selection - update URL params (preserve sort and date filter)
  const handleFilterSelect = (goalId: string | null): void => {
    setSearchParams(buildSearchParams(goalId, currentSort, currentDateFilter))
  }

  // Handle sort selection - update URL params (preserve filter and date filter)
  const handleSortSelect = (sort: SortOption): void => {
    setSearchParams(buildSearchParams(filterGoalId, sort, currentDateFilter))
  }

  // Handle date filter selection - update URL params (preserve filter and sort)
  const handleDateFilterSelect = (dateFilter: DateFilter): void => {
    setSearchParams(buildSearchParams(filterGoalId, currentSort, dateFilter))
  }

  // Extract all tasks from action plans with context
  const allTasks = useMemo((): TaskWithContext[] => {
    let tasks: TaskWithContext[] = []

    // Filter action plans first if filter is applied
    let filteredPlans = actionPlans
    if (filterGoalId) {
      const descendantGoalIds = getDescendantGoalIds(filterGoalId, goals)
      filteredPlans = actionPlans.filter((plan) => descendantGoalIds.has(plan.goal_id))
    }

    for (const plan of filteredPlans) {
      for (const phase of plan.phases) {
        for (const task of phase.tasks) {
          tasks.push({
            ...task,
            actionPlan: plan,
            phaseName: phase.title
          })
        }
      }
    }

    // Apply date filter
    if (currentDateFilter !== 'all') {
      const targetDate = currentDateFilter === 'today' ? getTodayString() : getTomorrowString()
      tasks = tasks.filter((task) => {
        if (!task.due_date) return false
        // Compare just the date portion (YYYY-MM-DD)
        const taskDate = task.due_date.split('T')[0]
        return taskDate === targetDate
      })
    }

    // Apply sort based on deadline
    if (currentSort !== 'default') {
      tasks.sort((a, b) => {
        const goalA = goalsById[a.actionPlan.goal_id]
        const goalB = goalsById[b.actionPlan.goal_id]
        const deadlineA = goalA?.deadline
        const deadlineB = goalB?.deadline

        if (!deadlineA && !deadlineB) return 0
        if (!deadlineA) return 1
        if (!deadlineB) return -1

        const dateA = new Date(deadlineA).getTime()
        const dateB = new Date(deadlineB).getTime()

        return currentSort === 'deadline_asc' ? dateA - dateB : dateB - dateA
      })
    }

    return tasks
  }, [actionPlans, filterGoalId, goals, currentSort, currentDateFilter, goalsById])

  // Helper to get tasks by kanban column
  // Column logic:
  // - Completed tasks -> 'completed' column
  // - Pending tasks from action plans -> shown in their action plan's kanban_status column
  //   (todo, about_to_do, doing, almost_done)
  const getTasksByColumn = (column: KanbanStatus): TaskWithContext[] => {
    return allTasks.filter((task) => task.kanban_status === column)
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

  // Check if there are any action plans (which contain tasks)
  const hasActionPlans = actionPlans.length > 0

  // Check if filter results in empty (either goal filter or date filter)
  const hasActiveFilters = filterGoalId !== null || currentDateFilter !== 'all'
  const isFilteredEmpty = hasActionPlans && allTasks.length === 0 && hasActiveFilters

  // Get the active task for the drag overlay
  const activeTask = activeId ? allTasks.find((t) => t.id === activeId) : undefined

  // Handle drag start - track which item is being dragged
  const handleDragStart = (event: DragStartEvent): void => {
    setActiveId(event.active.id as string)
  }

  // Handle drag end - update task kanban status and completion
  const handleDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event

    setActiveId(null)

    if (!over) return

    const draggedTaskId = active.id as string
    const draggedTask = allTasks.find((t) => t.id === draggedTaskId)

    if (!draggedTask) return

    // Determine the target status from the drop zone
    const overData = over.data.current as
      | { type: 'column'; status: KanbanStatus }
      | undefined

    if (!overData) return

    const targetColumn = overData.status
    const currentKanbanStatus = draggedTask.kanban_status

    // Update task's kanban status if moving to a different column
    if (currentKanbanStatus !== targetColumn) {
      try {
        await updateTaskKanbanStatus(draggedTaskId, targetColumn)
      } catch (err) {
        console.error('Failed to update task kanban status:', err)
      }
    }

    // If dragging to completed column, mark task as complete
    // If dragging away from completed column, mark task as incomplete
    const isCurrentlyCompleted = draggedTask.status === 'completed'
    const shouldBeCompleted = targetColumn === 'completed'

    if (isCurrentlyCompleted !== shouldBeCompleted) {
      try {
        await completeTask(draggedTaskId, shouldBeCompleted)
        if (shouldBeCompleted) {
          fireTaskConfetti()
        }
      } catch (err) {
        console.error('Failed to update task status:', err)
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
              Track your tasks from start to finish
            </p>
          </div>

          {/* Filter and Sort controls */}
          {hasActionPlans && (
            <div className="flex items-center gap-3 flex-wrap">
              <DateFilterButtons
                selectedFilter={currentDateFilter}
                onSelect={handleDateFilterSelect}
              />
              <SortDropdown
                selectedSort={currentSort}
                onSelect={handleSortSelect}
              />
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
      {isLoading && <KanbanBoardSkeleton />}

      {/* Empty State */}
      {!isLoading && !hasActionPlans && <EmptyState variant="kanban" />}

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
            No matching tasks
          </h3>
          <p className="font-body text-gray-500 text-center max-w-sm mb-4">
            {currentDateFilter === 'today'
              ? "No tasks due today."
              : currentDateFilter === 'tomorrow'
              ? "No tasks due tomorrow."
              : "No tasks found for the selected filters."}
          </p>
          <button
            onClick={() => {
              handleFilterSelect(null)
              handleDateFilterSelect('all')
            }}
            className="px-4 py-2 bg-lavender-100 text-lavender-400 rounded-xl font-body text-sm font-medium hover:bg-lavender-200 transition-colors"
          >
            Clear filters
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
            {/* To-do Column */}
            <KanbanColumn
              config={TODO_CONFIG}
              tasks={getTasksByColumn('todo')}
            />
            
            {/* In Progress Column with sub-sections */}
            <InProgressColumn getTasksByStatus={getTasksByColumn} />
            
            {/* Complete Column */}
            <KanbanColumn
              config={COMPLETED_CONFIG}
              tasks={getTasksByColumn('completed')}
            />
          </div>

          {/* Drag Overlay - shows the task being dragged with lift effect */}
          <DragOverlay>
            {activeTask ? (
              <TaskKanbanCard task={activeTask} isDragOverlay />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  )
}

export default KanbanPage
