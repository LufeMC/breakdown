/**
 * KanbanPage Component
 *
 * Displays Action Plans on a Kanban board with three columns:
 * To-do, In Progress, and Complete.
 * Shows count badges on each column header.
 * Uses pastel design system colors.
 */

import { useEffect } from 'react'
import { useAuth } from '@renderer/contexts'
import { useActionPlansStore } from '@renderer/stores'
import type { KanbanStatus } from '@renderer/types/database'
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
// Kanban Card Component (Placeholder - will be enhanced in US-040)
// ============================================================================

interface KanbanCardProps {
  actionPlan: ActionPlanWithProgress
}

function KanbanCard({ actionPlan }: KanbanCardProps): React.JSX.Element {
  return (
    <div className="bg-white rounded-xl shadow-soft p-4 border-l-4 border-lavender-300 hover:shadow-soft-md transition-shadow duration-200 cursor-pointer">
      {/* Goal title */}
      <h4 className="font-heading font-semibold text-gray-800 text-sm mb-2 line-clamp-2">
        {actionPlan.goal.title}
      </h4>

      {/* Progress indicator */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-lavender-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-coral-200 rounded-full transition-all duration-300"
            style={{ width: `${actionPlan.progress}%` }}
          />
        </div>
        <span className="font-body text-xs text-gray-500">
          {actionPlan.completedTasks}/{actionPlan.totalTasks}
        </span>
      </div>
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
  return (
    <div className={`rounded-xl ${config.bgColor} p-3 mb-3 last:mb-0`}>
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
      <div className="space-y-2">
        {actionPlans.length === 0 ? (
          <div className="text-center py-2">
            <p className={`font-body text-xs ${config.textColor} opacity-50`}>
              No items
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
        /* Regular cards for other columns */
        <div className="flex-1 space-y-3">
          {actionPlans.map((plan) => (
            <KanbanCard key={plan.id} actionPlan={plan} />
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export function KanbanPage(): React.JSX.Element {
  const { user } = useAuth()
  const {
    actionPlans,
    isLoading,
    error,
    fetchActionPlans,
    getActionPlansByStatus,
    getActionPlansBySubstate
  } = useActionPlansStore()

  // Fetch action plans on mount
  useEffect(() => {
    if (user?.id) {
      fetchActionPlans(user.id)
    }
  }, [user?.id, fetchActionPlans])

  // Check if there are any action plans
  const hasActionPlans = actionPlans.length > 0

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-gray-800">
          Kanban Board
        </h1>
        <p className="font-body text-gray-500 mt-1">
          Track your action plans from start to finish
        </p>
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

      {/* Kanban Board */}
      {!isLoading && hasActionPlans && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {COLUMN_CONFIG.map((config) => (
            <KanbanColumn
              key={config.status}
              config={config}
              actionPlans={getActionPlansByStatus(config.status)}
              getActionPlansBySubstate={
                config.status === 'in_progress' ? getActionPlansBySubstate : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default KanbanPage
