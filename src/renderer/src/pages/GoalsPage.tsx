/**
 * GoalsPage Component
 *
 * Displays all goals organized by horizon with tab navigation.
 * Shows goal cards with title, deadline, and breakdown status badge.
 * Includes a cute empty state when no goals exist.
 */

import { useEffect, useState } from 'react'
import { useAuth } from '@renderer/contexts'
import { useGoalsStore } from '@renderer/stores'
import type { Goal, GoalHorizon, BreakdownStatus } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

interface TabConfig {
  value: GoalHorizon
  label: string
  color: string
  bgColor: string
  borderColor: string
}

// ============================================================================
// Constants
// ============================================================================

const TABS: TabConfig[] = [
  {
    value: 'daily',
    label: 'Daily',
    color: 'text-peach-400',
    bgColor: 'bg-peach-100',
    borderColor: 'border-peach-300'
  },
  {
    value: 'weekly',
    label: 'Weekly',
    color: 'text-mint-400',
    bgColor: 'bg-mint-100',
    borderColor: 'border-mint-300'
  },
  {
    value: 'monthly',
    label: 'Monthly',
    color: 'text-sky-400',
    bgColor: 'bg-sky-100',
    borderColor: 'border-sky-300'
  },
  {
    value: 'quarterly',
    label: 'Quarterly',
    color: 'text-lavender-400',
    bgColor: 'bg-lavender-100',
    borderColor: 'border-lavender-300'
  }
]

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
// Goal Card Component
// ============================================================================

interface GoalCardProps {
  goal: Goal
}

function GoalCard({ goal }: GoalCardProps): React.JSX.Element {
  const deadlineDisplay = formatDeadline(goal.deadline)
  const isOverdue = deadlineDisplay === 'Overdue'

  return (
    <div className="bg-white rounded-xl shadow-soft p-4 border-2 border-lavender-100 hover:shadow-soft-md hover:border-lavender-200 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-heading text-base font-semibold text-gray-800 truncate">{goal.title}</h3>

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

        {/* Breakdown Status */}
        <BreakdownStatusBadge status={goal.breakdown_status} />
      </div>
    </div>
  )
}

// ============================================================================
// Empty State Component
// ============================================================================

interface EmptyStateProps {
  horizon: GoalHorizon
}

function EmptyState({ horizon }: EmptyStateProps): React.JSX.Element {
  const tabConfig = TABS.find((t) => t.value === horizon)

  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      {/* Cute illustration - simple geometric shapes */}
      <div className="relative w-32 h-32 mb-6">
        {/* Background circle */}
        <div className={`absolute inset-0 rounded-full ${tabConfig?.bgColor || 'bg-lavender-100'} opacity-50`} />
        {/* Star/sparkle decorations */}
        <div className="absolute top-2 left-4 w-3 h-3 bg-peach-200 rounded-full animate-pulse" />
        <div className="absolute top-6 right-6 w-2 h-2 bg-mint-200 rounded-full animate-pulse delay-100" />
        <div className="absolute bottom-8 left-6 w-2 h-2 bg-sky-200 rounded-full animate-pulse delay-200" />
        {/* Center icon */}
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
            className={tabConfig?.color || 'text-lavender-300'}
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M8 14s1.5 2 4 2 4-2 4-2" />
            <line x1="9" y1="9" x2="9.01" y2="9" />
            <line x1="15" y1="9" x2="15.01" y2="9" />
          </svg>
        </div>
      </div>

      <h3 className="font-heading text-xl font-bold text-gray-700 mb-2">
        No {horizon} goals yet
      </h3>
      <p className="font-body text-gray-500 text-center max-w-sm">
        What do you want to accomplish? Create a goal using the{' '}
        <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-coral-100 text-coral-300 text-sm font-bold">
          +
        </span>{' '}
        button above.
      </p>
    </div>
  )
}

// ============================================================================
// Loading Skeleton Component
// ============================================================================

function LoadingSkeleton(): React.JSX.Element {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="bg-white rounded-xl shadow-soft p-4 border-2 border-lavender-100 animate-pulse"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="h-5 bg-lavender-100 rounded w-3/4 mb-3" />
              <div className="h-3 bg-lavender-50 rounded w-1/4" />
            </div>
            <div className="h-5 bg-lavender-100 rounded w-20" />
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export function GoalsPage(): React.JSX.Element {
  const { user } = useAuth()
  const { isLoading, error, fetchGoals, getGoalsByHorizon } = useGoalsStore()
  const [activeTab, setActiveTab] = useState<GoalHorizon>('daily')

  // Fetch goals on mount
  useEffect(() => {
    if (user?.id) {
      fetchGoals(user.id)
    }
  }, [user?.id, fetchGoals])

  // Get goals for active tab
  const filteredGoals = getGoalsByHorizon(activeTab)

  // Get active tab config for styling
  const activeTabConfig = TABS.find((t) => t.value === activeTab)

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-gray-800">Goals</h1>
        <p className="font-body text-gray-500 mt-1">
          Your goals organized by time horizon
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.value
          const count = getGoalsByHorizon(tab.value).length

          return (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-body font-medium transition-all duration-200 whitespace-nowrap
                ${
                  isActive
                    ? `${tab.bgColor} ${tab.color} border-2 ${tab.borderColor} shadow-soft`
                    : 'bg-white text-gray-500 border-2 border-lavender-100 hover:border-lavender-200'
                }
              `}
            >
              {tab.label}
              {count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${
                    isActive ? 'bg-white/50' : 'bg-lavender-100'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-coral-50 border-2 border-coral-200 rounded-xl p-4 mb-6">
          <p className="font-body text-coral-400 text-sm">{error}</p>
        </div>
      )}

      {/* Content */}
      <div
        className={`rounded-2xl p-4 ${activeTabConfig?.bgColor || 'bg-lavender-100'} bg-opacity-30`}
      >
        {isLoading ? (
          <LoadingSkeleton />
        ) : filteredGoals.length === 0 ? (
          <EmptyState horizon={activeTab} />
        ) : (
          <div className="space-y-3">
            {filteredGoals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default GoalsPage
