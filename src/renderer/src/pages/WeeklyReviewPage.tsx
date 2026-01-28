/**
 * Weekly Review Page
 *
 * Strategic weekly summary showing:
 * - What moved the needle (completed Action Plans grouped by quarterly goal)
 * - What stalled (Action Plans in Just Started for >3 days)
 * - Goal progress bars showing completion percentage
 * - Previous/Next week navigation
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useAuth } from '@renderer/contexts'
import { useGoalsStore, useActionPlansStore } from '@renderer/stores'
import { WeeklyReflectionForm } from '@renderer/components'
import type { Goal } from '@renderer/types/database'
import type { ActionPlanWithProgress } from '@renderer/stores/useActionPlansStore'

// ============================================================================
// Types
// ============================================================================

interface WeekRange {
  start: Date
  end: Date
}

interface GroupedActionPlans {
  quarterlyGoal: Goal | null
  plans: ActionPlanWithProgress[]
}

// ============================================================================
// Date Helper Functions
// ============================================================================

/**
 * Get the start of the week (Monday) for a given date
 */
function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  // If Sunday (0), go back 6 days; otherwise go back to Monday
  const diff = day === 0 ? 6 : day - 1
  d.setDate(d.getDate() - diff)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Get the end of the week (Sunday) for a given date
 */
function getWeekEnd(date: Date): Date {
  const start = getWeekStart(date)
  const end = new Date(start)
  end.setDate(end.getDate() + 6)
  end.setHours(23, 59, 59, 999)
  return end
}

/**
 * Format a date range for display
 */
function formatWeekRange(start: Date, end: Date): string {
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  const startStr = start.toLocaleDateString('en-US', options)
  const endStr = end.toLocaleDateString('en-US', options)
  const year = end.getFullYear()
  return `${startStr} - ${endStr}, ${year}`
}

/**
 * Check if a date is within a week range
 */
function isDateInWeek(date: Date | string, weekStart: Date, weekEnd: Date): boolean {
  const d = typeof date === 'string' ? new Date(date) : date
  return d >= weekStart && d <= weekEnd
}

/**
 * Calculate days since a given date
 */
function daysSince(date: Date | string): number {
  const d = typeof date === 'string' ? new Date(date) : date
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * Format a Date to YYYY-MM-DD string
 */
function formatDateToString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// ============================================================================
// Constants
// ============================================================================

const STALLED_DAYS_THRESHOLD = 3

const HORIZON_COLORS: Record<string, { bg: string; text: string }> = {
  quarterly: { bg: 'bg-lavender-100', text: 'text-lavender-400' },
  monthly: { bg: 'bg-sky-100', text: 'text-sky-300' },
  weekly: { bg: 'bg-mint-100', text: 'text-mint-300' },
  daily: { bg: 'bg-peach-100', text: 'text-peach-300' }
}

// ============================================================================
// Components
// ============================================================================

/**
 * Week navigation header
 */
function WeekNavigation({
  weekRange,
  onPrevious,
  onNext,
  isCurrentWeek
}: {
  weekRange: WeekRange
  onPrevious: () => void
  onNext: () => void
  isCurrentWeek: boolean
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-between mb-6">
      <button
        onClick={onPrevious}
        className="p-2 rounded-lg bg-white shadow-soft hover:shadow-soft-md transition-shadow text-lavender-400 hover:text-lavender-300"
        aria-label="Previous week"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>

      <div className="text-center">
        <h2 className="font-heading text-xl font-bold text-lavender-400">
          {formatWeekRange(weekRange.start, weekRange.end)}
        </h2>
        {isCurrentWeek && (
          <span className="text-sm text-mint-300 font-medium">This Week</span>
        )}
      </div>

      <button
        onClick={onNext}
        disabled={isCurrentWeek}
        className={`p-2 rounded-lg bg-white shadow-soft hover:shadow-soft-md transition-shadow ${
          isCurrentWeek
            ? 'text-lavender-200 cursor-not-allowed'
            : 'text-lavender-400 hover:text-lavender-300'
        }`}
        aria-label="Next week"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>
    </div>
  )
}

/**
 * Loading skeleton for sections
 */
function SectionSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-2xl shadow-soft p-6 animate-pulse">
      <div className="h-6 bg-lavender-100 rounded-lg w-1/3 mb-4" />
      <div className="space-y-3">
        <div className="h-16 bg-lavender-50 rounded-lg" />
        <div className="h-16 bg-lavender-50 rounded-lg" />
      </div>
    </div>
  )
}

/**
 * Empty state for sections
 */
function SectionEmptyState({
  icon,
  title,
  message
}: {
  icon: string
  title: string
  message: string
}): React.JSX.Element {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <span className="text-3xl mb-2">{icon}</span>
      <p className="font-heading text-lg font-semibold text-lavender-300 mb-1">{title}</p>
      <p className="text-sm text-lavender-300">{message}</p>
    </div>
  )
}

/**
 * Progress bar component
 */
function ProgressBar({
  progress,
  colorClass = 'bg-coral-200'
}: {
  progress: number
  colorClass?: string
}): React.JSX.Element {
  return (
    <div className="w-full h-2 bg-lavender-100 rounded-full overflow-hidden">
      <div
        className={`h-full ${colorClass} transition-all duration-300`}
        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
      />
    </div>
  )
}

/**
 * Completed action plan card
 */
function CompletedPlanCard({
  plan,
  goalTitle
}: {
  plan: ActionPlanWithProgress
  goalTitle: string
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 p-3 bg-mint-50 rounded-lg border border-mint-100">
      <div className="w-8 h-8 rounded-full bg-mint-100 flex items-center justify-center flex-shrink-0">
        <svg className="w-4 h-4 text-mint-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-lavender-400 truncate">{goalTitle}</p>
        <p className="text-sm text-lavender-300">
          {plan.totalTasks} tasks completed
        </p>
      </div>
    </div>
  )
}

/**
 * Stalled action plan card
 */
function StalledPlanCard({
  plan,
  goalTitle,
  daysSinceActivity
}: {
  plan: ActionPlanWithProgress
  goalTitle: string
  daysSinceActivity: number
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 p-3 bg-peach-50 rounded-lg border border-peach-100">
      <div className="w-8 h-8 rounded-full bg-peach-100 flex items-center justify-center flex-shrink-0">
        <svg className="w-4 h-4 text-peach-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-lavender-400 truncate">{goalTitle}</p>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-lavender-300">
            {plan.completedTasks}/{plan.totalTasks} tasks
          </span>
          <span className="text-peach-300 font-medium">
            Stalled for {daysSinceActivity} days
          </span>
        </div>
        <div className="mt-1">
          <ProgressBar progress={plan.progress} colorClass="bg-peach-200" />
        </div>
      </div>
    </div>
  )
}

/**
 * Grouped action plans section (by quarterly goal)
 */
function GroupedPlansSection({
  group,
  type
}: {
  group: GroupedActionPlans
  type: 'completed' | 'stalled'
}): React.JSX.Element {
  const quarterlyTitle = group.quarterlyGoal?.title || 'Uncategorized'

  return (
    <div className="mb-4 last:mb-0">
      {/* Quarterly goal header */}
      <div className="flex items-center gap-2 mb-2">
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold ${HORIZON_COLORS.quarterly.bg} ${HORIZON_COLORS.quarterly.text}`}
        >
          Q
        </span>
        <h4 className="font-heading font-semibold text-lavender-400 truncate">{quarterlyTitle}</h4>
      </div>

      {/* Plans list */}
      <div className="space-y-2 pl-7">
        {group.plans.map((plan) => {
          if (type === 'completed') {
            return (
              <CompletedPlanCard
                key={plan.id}
                plan={plan}
                goalTitle={plan.goal.title}
              />
            )
          } else {
            const daysSinceActivity = daysSince(plan.updated_at || plan.created_at)
            return (
              <StalledPlanCard
                key={plan.id}
                plan={plan}
                goalTitle={plan.goal.title}
                daysSinceActivity={daysSinceActivity}
              />
            )
          }
        })}
      </div>
    </div>
  )
}

/**
 * Goal progress section
 */
function GoalProgressSection({
  goals,
  actionPlans,
  getChildGoals
}: {
  goals: Goal[]
  actionPlans: ActionPlanWithProgress[]
  getChildGoals: (parentId: string) => Goal[]
}): React.JSX.Element {
  // Get quarterly goals only
  const quarterlyGoals = goals.filter((g) => g.horizon === 'quarterly' && g.status === 'active')

  if (quarterlyGoals.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-soft p-6">
        <h3 className="font-heading text-lg font-bold text-lavender-400 mb-4 flex items-center gap-2">
          <span className="text-xl">📊</span>
          Goal Progress
        </h3>
        <SectionEmptyState
          icon="🎯"
          title="No quarterly goals yet"
          message="Create a quarterly goal to track your progress"
        />
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-soft p-6">
      <h3 className="font-heading text-lg font-bold text-lavender-400 mb-4 flex items-center gap-2">
        <span className="text-xl">📊</span>
        Goal Progress
      </h3>

      <div className="space-y-4">
        {quarterlyGoals.map((quarterlyGoal) => {
          // Calculate progress based on completed action plans under this quarterly goal
          const descendantDailyGoalIds = new Set<string>()

          // BFS to find all daily goal descendants
          const queue = [quarterlyGoal.id]
          while (queue.length > 0) {
            const currentId = queue.shift()!
            const children = getChildGoals(currentId)
            for (const child of children) {
              if (child.horizon === 'daily') {
                descendantDailyGoalIds.add(child.id)
              } else {
                queue.push(child.id)
              }
            }
          }

          // Find action plans for these daily goals
          const relatedPlans = actionPlans.filter((p) => descendantDailyGoalIds.has(p.goal_id))
          const completedPlans = relatedPlans.filter((p) => p.kanban_status === 'completed')
          const totalPlans = relatedPlans.length
          const progress = totalPlans > 0 ? Math.round((completedPlans.length / totalPlans) * 100) : 0

          return (
            <div key={quarterlyGoal.id} className="p-3 bg-lavender-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 rounded text-xs font-bold ${HORIZON_COLORS.quarterly.bg} ${HORIZON_COLORS.quarterly.text}`}
                  >
                    Q
                  </span>
                  <span className="font-medium text-lavender-400 truncate">{quarterlyGoal.title}</span>
                </div>
                <span className="text-sm font-semibold text-lavender-400 ml-2">
                  {progress}%
                </span>
              </div>
              <ProgressBar progress={progress} colorClass="bg-lavender-300" />
              <p className="text-xs text-lavender-300 mt-1">
                {completedPlans.length} of {totalPlans} action plans completed
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Page-level empty state when no activity
 */
function PageEmptyState(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="relative mb-6">
        {/* Calendar icon */}
        <div className="w-24 h-24 rounded-full bg-lavender-100 flex items-center justify-center">
          <span className="text-5xl">📅</span>
        </div>
        {/* Decorative elements */}
        <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-mint-100 animate-pulse" />
        <div
          className="absolute -bottom-1 -left-3 w-4 h-4 rounded-full bg-peach-100 animate-pulse"
          style={{ animationDelay: '0.2s' }}
        />
        <div
          className="absolute top-1/2 -right-4 w-3 h-3 rounded-full bg-sky-100 animate-pulse"
          style={{ animationDelay: '0.4s' }}
        />
      </div>

      <h2 className="font-heading text-xl font-semibold text-lavender-400 mb-2">
        No activity this week yet
      </h2>
      <p className="font-body text-lavender-300 text-center max-w-sm">
        Complete some action plans and they&apos;ll appear here in your weekly review.
      </p>
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * Weekly Review page component
 * Shows strategic weekly summary with completed and stalled action plans
 */
export function WeeklyReviewPage(): React.JSX.Element {
  const { user } = useAuth()
  const { goals, isLoading: isLoadingGoals, fetchGoals, getAncestors, getChildGoals } = useGoalsStore()
  const { actionPlans, isLoading: isLoadingPlans, fetchActionPlans } = useActionPlansStore()

  // Current week state
  const [currentWeekStart, setCurrentWeekStart] = useState<Date>(() => getWeekStart(new Date()))

  // Compute week range
  const weekRange = useMemo<WeekRange>(() => {
    return {
      start: currentWeekStart,
      end: getWeekEnd(currentWeekStart)
    }
  }, [currentWeekStart])

  // Check if viewing current week
  const isCurrentWeek = useMemo(() => {
    const todayWeekStart = getWeekStart(new Date())
    return currentWeekStart.getTime() === todayWeekStart.getTime()
  }, [currentWeekStart])

  // Fetch data on mount
  useEffect(() => {
    if (user?.id) {
      fetchGoals(user.id)
      fetchActionPlans(user.id)
    }
  }, [user?.id, fetchGoals, fetchActionPlans])

  // Navigation handlers
  const handlePreviousWeek = useCallback(() => {
    setCurrentWeekStart((prev) => {
      const newDate = new Date(prev)
      newDate.setDate(newDate.getDate() - 7)
      return newDate
    })
  }, [])

  const handleNextWeek = useCallback(() => {
    if (!isCurrentWeek) {
      setCurrentWeekStart((prev) => {
        const newDate = new Date(prev)
        newDate.setDate(newDate.getDate() + 7)
        return newDate
      })
    }
  }, [isCurrentWeek])

  // Get quarterly goal for an action plan
  const getQuarterlyGoal = useCallback(
    (plan: ActionPlanWithProgress): Goal | null => {
      const ancestors = getAncestors(plan.goal_id)
      // Find the quarterly goal in ancestors
      const quarterlyGoal = ancestors.find((g) => g.horizon === 'quarterly')
      return quarterlyGoal || null
    },
    [getAncestors]
  )

  // Completed action plans this week (grouped by quarterly goal)
  const completedPlansGrouped = useMemo<GroupedActionPlans[]>(() => {
    // Filter to completed action plans that were updated this week
    const completed = actionPlans.filter((plan) => {
      if (plan.kanban_status !== 'completed') return false
      // Check if completed this week (use updated_at as completion indicator)
      return isDateInWeek(plan.updated_at, weekRange.start, weekRange.end)
    })

    // Group by quarterly goal
    const groups: Record<string, GroupedActionPlans> = {}

    for (const plan of completed) {
      const quarterlyGoal = getQuarterlyGoal(plan)
      const key = quarterlyGoal?.id || 'uncategorized'

      if (!groups[key]) {
        groups[key] = {
          quarterlyGoal,
          plans: []
        }
      }
      groups[key].plans.push(plan)
    }

    return Object.values(groups)
  }, [actionPlans, weekRange, getQuarterlyGoal])

  // Stalled action plans (in just_started substate for >3 days)
  const stalledPlansGrouped = useMemo<GroupedActionPlans[]>(() => {
    const stalled = actionPlans.filter((plan) => {
      if (plan.kanban_status !== 'in_progress') return false
      if (plan.substate !== 'just_started') return false

      // Check if stalled for more than threshold days
      const daysSinceActivity = daysSince(plan.updated_at || plan.created_at)
      return daysSinceActivity >= STALLED_DAYS_THRESHOLD
    })

    // Group by quarterly goal
    const groups: Record<string, GroupedActionPlans> = {}

    for (const plan of stalled) {
      const quarterlyGoal = getQuarterlyGoal(plan)
      const key = quarterlyGoal?.id || 'uncategorized'

      if (!groups[key]) {
        groups[key] = {
          quarterlyGoal,
          plans: []
        }
      }
      groups[key].plans.push(plan)
    }

    return Object.values(groups)
  }, [actionPlans, getQuarterlyGoal])

  // Check if there's any activity
  const hasActivity = completedPlansGrouped.length > 0 || stalledPlansGrouped.length > 0

  const isLoading = isLoadingGoals || isLoadingPlans

  return (
    <div className="min-h-full bg-lavender-50/50 py-6">
      <div className="max-w-2xl mx-auto px-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-bold text-lavender-400 mb-1">Weekly Review</h1>
          <p className="font-body text-sm text-lavender-300">
            Your strategic summary and progress tracking
          </p>
        </div>

        {/* Week Navigation */}
        <WeekNavigation
          weekRange={weekRange}
          onPrevious={handlePreviousWeek}
          onNext={handleNextWeek}
          isCurrentWeek={isCurrentWeek}
        />

        {/* Content */}
        {isLoading ? (
          <div className="space-y-6">
            <SectionSkeleton />
            <SectionSkeleton />
            <SectionSkeleton />
          </div>
        ) : !hasActivity && isCurrentWeek ? (
          <PageEmptyState />
        ) : (
          <div className="space-y-6">
            {/* What Moved the Needle */}
            <div className="bg-white rounded-2xl shadow-soft p-6">
              <h3 className="font-heading text-lg font-bold text-lavender-400 mb-4 flex items-center gap-2">
                <span className="text-xl">🚀</span>
                What Moved the Needle
              </h3>

              {completedPlansGrouped.length === 0 ? (
                <SectionEmptyState
                  icon="✨"
                  title="No completions yet"
                  message="Complete some action plans to see them here"
                />
              ) : (
                <div className="space-y-4">
                  {completedPlansGrouped.map((group, index) => (
                    <GroupedPlansSection key={group.quarterlyGoal?.id || index} group={group} type="completed" />
                  ))}
                </div>
              )}
            </div>

            {/* What Stalled */}
            <div className="bg-white rounded-2xl shadow-soft p-6">
              <h3 className="font-heading text-lg font-bold text-lavender-400 mb-4 flex items-center gap-2">
                <span className="text-xl">⏸️</span>
                What Stalled
              </h3>

              {stalledPlansGrouped.length === 0 ? (
                <SectionEmptyState
                  icon="🎉"
                  title="Nothing stalled"
                  message="Great job keeping your action plans moving!"
                />
              ) : (
                <div className="space-y-4">
                  {stalledPlansGrouped.map((group, index) => (
                    <GroupedPlansSection key={group.quarterlyGoal?.id || index} group={group} type="stalled" />
                  ))}
                </div>
              )}
            </div>

            {/* Goal Progress */}
            <GoalProgressSection
              goals={goals}
              actionPlans={actionPlans}
              getChildGoals={getChildGoals}
            />

            {/* Weekly Reflection Form */}
            {user?.id && (
              <WeeklyReflectionForm
                userId={user.id}
                weekStart={formatDateToString(weekRange.start)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default WeeklyReviewPage
