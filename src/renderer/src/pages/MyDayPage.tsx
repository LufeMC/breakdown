/**
 * My Day Page
 *
 * Displays AI-powered daily recommendations for which Action Plans to work on.
 * Shows recommendations based on user's energy level, deadlines, and progress.
 */

import { useState, useCallback, useEffect, useMemo } from 'react'
import { useAuth } from '@renderer/contexts'
import {
  useGoalsStore,
  useActionPlansStore,
  useDailyStateStore,
  useDailyRecommendationsStore
} from '@renderer/stores'
import type { EnergyMatch } from '@renderer/lib/agents/dailyRecommendation'
import type { EnergyLevel } from '@renderer/types/database'
import type { RecommendationWithDetails } from '@renderer/stores/useDailyRecommendationsStore'

// ============================================================================
// Constants
// ============================================================================

/**
 * Energy match indicator styles
 */
const ENERGY_MATCH_STYLES: Record<EnergyMatch, { bg: string; text: string; label: string }> = {
  good: {
    bg: 'bg-mint-100',
    text: 'text-mint-300',
    label: 'Good match'
  },
  okay: {
    bg: 'bg-peach-100',
    text: 'text-peach-300',
    label: 'Okay match'
  },
  stretch: {
    bg: 'bg-coral-100',
    text: 'text-coral-300',
    label: 'Stretch'
  }
}

/**
 * Energy level display config
 */
const ENERGY_LEVEL_CONFIG: Record<EnergyLevel, { icon: string; label: string }> = {
  low: { icon: '🔋', label: 'Low' },
  medium: { icon: '🔋🔋', label: 'Medium' },
  high: { icon: '🔋🔋🔋', label: 'High' }
}

// ============================================================================
// Components
// ============================================================================

/**
 * Loading skeleton for recommendations
 */
function RecommendationSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-2xl shadow-soft p-5 animate-pulse">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="h-5 bg-lavender-100 rounded-lg w-3/4 mb-2" />
          <div className="h-3 bg-lavender-50 rounded w-1/2" />
        </div>
        <div className="h-6 w-20 bg-mint-100 rounded-full" />
      </div>
      <div className="h-4 bg-lavender-50 rounded w-full mb-4" />
      <div className="flex items-center gap-4">
        <div className="h-4 w-16 bg-lavender-50 rounded" />
        <div className="h-4 w-24 bg-lavender-50 rounded" />
      </div>
      <div className="flex gap-2 mt-4 pt-4 border-t border-lavender-100">
        <div className="h-9 w-20 bg-coral-100 rounded-lg" />
        <div className="h-9 w-24 bg-lavender-100 rounded-lg" />
        <div className="h-9 w-16 bg-lavender-100 rounded-lg" />
      </div>
    </div>
  )
}

/**
 * Empty state when no recommendations
 */
function EmptyState(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="relative mb-6">
        {/* Sun icon */}
        <div className="w-24 h-24 rounded-full bg-peach-100 flex items-center justify-center">
          <span className="text-5xl">☀️</span>
        </div>
        {/* Decorative elements */}
        <div className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-mint-100 animate-pulse" />
        <div
          className="absolute -bottom-1 -left-3 w-4 h-4 rounded-full bg-lavender-100 animate-pulse"
          style={{ animationDelay: '0.2s' }}
        />
        <div
          className="absolute top-1/2 -right-4 w-3 h-3 rounded-full bg-sky-100 animate-pulse"
          style={{ animationDelay: '0.4s' }}
        />
      </div>

      <h2 className="font-heading text-xl font-semibold text-lavender-400 mb-2">
        Nothing planned for today
      </h2>
      <p className="font-body text-lavender-300 text-center max-w-sm mb-6">
        Enjoy the break! When you have active Action Plans, we&apos;ll recommend what to work on
        based on your energy level.
      </p>

      <div className="flex flex-col items-center gap-2 text-sm text-lavender-300">
        <p>To get recommendations:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Create some goals</li>
          <li>Wait for them to break down into Action Plans</li>
          <li>Set your energy level</li>
        </ul>
      </div>
    </div>
  )
}

/**
 * Energy match indicator badge
 */
function EnergyMatchBadge({ match }: { match: EnergyMatch }): React.JSX.Element {
  const style = ENERGY_MATCH_STYLES[match]
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}
    >
      <span
        className={`w-2 h-2 rounded-full ${match === 'good' ? 'bg-mint-300' : match === 'okay' ? 'bg-peach-300' : 'bg-coral-300'}`}
      />
      {style.label}
    </span>
  )
}

/**
 * Single recommendation card
 */
function RecommendationCard({
  recommendation,
  onStart,
  onNotToday,
  onHide,
  isProcessing
}: {
  recommendation: RecommendationWithDetails
  onStart: () => void
  onNotToday: () => void
  onHide: () => void
  isProcessing: boolean
}): React.JSX.Element {
  const { actionPlan, reason, priority, energyMatch, estimatedMinutes, parentChain } =
    recommendation

  const goalTitle = actionPlan.goal.title

  // Format time estimate
  const formatTime = (minutes: number): string => {
    if (minutes < 60) return `~${minutes} min`
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (mins === 0) return `~${hours}h`
    return `~${hours}h ${mins}m`
  }

  return (
    <div className="bg-white rounded-2xl shadow-soft hover:shadow-soft-md transition-shadow p-5">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          {/* Priority badge */}
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-coral-100 text-coral-300 text-xs font-bold">
              {priority}
            </span>
            <h3 className="font-heading text-lg font-semibold text-lavender-400 truncate">
              {goalTitle}
            </h3>
          </div>
          {/* Parent chain */}
          {parentChain.length > 0 && (
            <p className="text-sm text-lavender-300 truncate pl-8">{parentChain.join(' › ')}</p>
          )}
        </div>
        <EnergyMatchBadge match={energyMatch} />
      </div>

      {/* Why today? reason */}
      <div className="mb-4">
        <p className="text-sm text-lavender-300 leading-relaxed">{reason}</p>
      </div>

      {/* Meta info */}
      <div className="flex items-center gap-4 text-sm text-lavender-300 mb-4">
        <span className="inline-flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          {formatTime(estimatedMinutes)}
        </span>
        <span className="inline-flex items-center gap-1">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          {actionPlan.completedTasks}/{actionPlan.totalTasks} tasks
        </span>
        {actionPlan.goal.deadline && (
          <span className="inline-flex items-center gap-1">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            Due {new Date(actionPlan.goal.deadline).toLocaleDateString()}
          </span>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 pt-4 border-t border-lavender-100">
        <button
          onClick={onStart}
          disabled={isProcessing}
          className="flex-1 px-4 py-2 bg-coral-200 hover:bg-coral-300 disabled:bg-lavender-100 text-white disabled:text-lavender-300 font-medium rounded-lg transition-colors text-sm"
        >
          {isProcessing ? 'Starting...' : 'Start'}
        </button>
        <button
          onClick={onNotToday}
          disabled={isProcessing}
          className="px-4 py-2 bg-lavender-100 hover:bg-lavender-200 disabled:bg-lavender-50 text-lavender-400 disabled:text-lavender-300 font-medium rounded-lg transition-colors text-sm"
        >
          Not today
        </button>
        <button
          onClick={onHide}
          disabled={isProcessing}
          className="px-4 py-2 bg-lavender-100 hover:bg-lavender-200 disabled:bg-lavender-50 text-lavender-400 disabled:text-lavender-300 font-medium rounded-lg transition-colors text-sm"
          title="Hide from future recommendations"
        >
          Hide
        </button>
      </div>
    </div>
  )
}

/**
 * Refresh button component
 */
function RefreshButton({
  onClick,
  isLoading
}: {
  onClick: () => void
  isLoading: boolean
}): React.JSX.Element {
  return (
    <button
      onClick={onClick}
      disabled={isLoading}
      className="inline-flex items-center gap-2 px-4 py-2 bg-white hover:bg-lavender-50 disabled:bg-lavender-50 text-lavender-400 disabled:text-lavender-300 font-medium rounded-lg shadow-soft hover:shadow-soft-md transition-all text-sm"
    >
      <svg
        className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
        />
      </svg>
      {isLoading ? 'Refreshing...' : 'Refresh'}
    </button>
  )
}

/**
 * AI Summary banner
 */
function AISummaryBanner({ summary }: { summary: string }): React.JSX.Element {
  return (
    <div className="bg-gradient-to-r from-lavender-100 to-sky-100 rounded-2xl p-4 mb-6">
      <div className="flex items-start gap-3">
        <span className="text-2xl">✨</span>
        <div>
          <p className="font-body text-sm text-lavender-400 leading-relaxed">{summary}</p>
        </div>
      </div>
    </div>
  )
}

/**
 * Error message component
 */
function ErrorMessage({
  message,
  onRetry
}: {
  message: string
  onRetry: () => void
}): React.JSX.Element {
  return (
    <div className="bg-coral-50 border border-coral-100 rounded-2xl p-6 text-center">
      <div className="w-12 h-12 rounded-full bg-coral-100 flex items-center justify-center mx-auto mb-4">
        <span className="text-xl">⚠️</span>
      </div>
      <h3 className="font-heading text-lg font-semibold text-coral-300 mb-2">
        Couldn&apos;t load recommendations
      </h3>
      <p className="font-body text-sm text-coral-200 mb-4">{message}</p>
      <button
        onClick={onRetry}
        className="px-4 py-2 bg-coral-200 hover:bg-coral-300 text-white font-medium rounded-lg transition-colors text-sm"
      >
        Try Again
      </button>
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * My Day page component
 * Displays AI-powered daily recommendations
 */
export function MyDayPage(): React.JSX.Element {
  const { user } = useAuth()
  const { fetchGoals, getAncestors } = useGoalsStore()
  const { actionPlans, isLoading: isLoadingPlans, fetchActionPlans } = useActionPlansStore()
  const { energyLevel, isLoading: isLoadingEnergy } = useDailyStateStore()
  const {
    recommendations,
    summary,
    isLoading: isLoadingRecs,
    isGenerating,
    isUpdatingStatus,
    error,
    fetchTodayRecommendations,
    generateRecommendations,
    updateRecommendationStatus,
    clearError
  } = useDailyRecommendationsStore()

  // Local state
  const [isProcessing, setIsProcessing] = useState<string | null>(null)
  const [hasInitialized, setHasInitialized] = useState(false)
  const [needsGeneration, setNeedsGeneration] = useState(false)

  // Fetch base data on mount
  useEffect(() => {
    if (user?.id) {
      fetchGoals(user.id)
      fetchActionPlans(user.id)
    }
  }, [user?.id, fetchGoals, fetchActionPlans])

  // Try to fetch existing recommendations first, then generate if needed
  useEffect(() => {
    async function initializeRecommendations() {
      if (
        !user?.id ||
        !energyLevel ||
        isLoadingPlans ||
        isLoadingEnergy ||
        hasInitialized ||
        actionPlans.length === 0
      ) {
        return
      }

      setHasInitialized(true)

      // First, try to fetch existing recommendations
      await fetchTodayRecommendations(user.id, actionPlans, getAncestors)

      // Check if we have any recommendations after fetching
      const { recommendations: existingRecs } = useDailyRecommendationsStore.getState()
      if (existingRecs.length === 0) {
        // No existing recommendations - mark for generation
        setNeedsGeneration(true)
      }
    }

    initializeRecommendations()
  }, [
    user?.id,
    energyLevel,
    actionPlans,
    isLoadingPlans,
    isLoadingEnergy,
    hasInitialized,
    fetchTodayRecommendations,
    getAncestors
  ])

  // Generate recommendations if needed
  useEffect(() => {
    async function generate() {
      if (!needsGeneration || !user?.id || !energyLevel || isGenerating) {
        return
      }

      setNeedsGeneration(false)

      try {
        await generateRecommendations(user.id, energyLevel, actionPlans, getAncestors)
      } catch (err) {
        console.error('Failed to generate recommendations:', err)
      }
    }

    generate()
  }, [needsGeneration, user?.id, energyLevel, actionPlans, isGenerating, generateRecommendations, getAncestors])

  // Mark as initialized if no action plans (can't generate recommendations)
  useEffect(() => {
    if (!isLoadingPlans && !isLoadingEnergy && actionPlans.length === 0 && !hasInitialized) {
      setHasInitialized(true)
    }
  }, [isLoadingPlans, isLoadingEnergy, actionPlans.length, hasInitialized])

  // Handlers
  const handleRefresh = useCallback(async () => {
    if (!user?.id || !energyLevel) return

    clearError()
    try {
      await generateRecommendations(user.id, energyLevel, actionPlans, getAncestors)
    } catch (err) {
      console.error('Failed to refresh recommendations:', err)
    }
  }, [user?.id, energyLevel, actionPlans, generateRecommendations, getAncestors, clearError])

  const handleStart = useCallback(
    async (recId: string, actionPlanId: string) => {
      setIsProcessing(recId)
      try {
        // Update recommendation status to accepted
        await updateRecommendationStatus(recId, 'accepted')

        // Move action plan to in_progress
        const { updateActionPlanStatus } = useActionPlansStore.getState()
        await updateActionPlanStatus(actionPlanId, 'in_progress')

        // Auto-refresh recommendations after accepting one
        // Get the latest action plans state after the status update
        const { actionPlans: updatedPlans } = useActionPlansStore.getState()
        if (user?.id && energyLevel) {
          // Use the updated plans to regenerate recommendations
          await generateRecommendations(user.id, energyLevel, updatedPlans, getAncestors)
        }
      } catch (err) {
        console.error('Failed to start action plan:', err)
      } finally {
        setIsProcessing(null)
      }
    },
    [updateRecommendationStatus, user?.id, energyLevel, generateRecommendations, getAncestors]
  )

  const handleNotToday = useCallback(
    async (recId: string) => {
      setIsProcessing(recId)
      try {
        await updateRecommendationStatus(recId, 'dismissed')
      } catch (err) {
        console.error('Failed to dismiss recommendation:', err)
      } finally {
        setIsProcessing(null)
      }
    },
    [updateRecommendationStatus]
  )

  const handleHide = useCallback(
    async (recId: string) => {
      setIsProcessing(recId)
      try {
        await updateRecommendationStatus(recId, 'hidden')
      } catch (err) {
        console.error('Failed to hide recommendation:', err)
      } finally {
        setIsProcessing(null)
      }
    },
    [updateRecommendationStatus]
  )

  // Derived state
  const isLoading =
    isLoadingPlans || isLoadingEnergy || isLoadingRecs || (isGenerating && recommendations.length === 0)
  const hasRecommendations = recommendations.length > 0
  const hasActivePlans = useMemo(
    () => actionPlans.filter((p) => p.kanban_status !== 'completed').length > 0,
    [actionPlans]
  )

  return (
    <div className="min-h-full bg-lavender-50/50 py-6">
      <div className="max-w-2xl mx-auto px-4">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="font-heading text-2xl font-bold text-lavender-400">My Day</h1>
            <p className="font-body text-sm text-lavender-300 mt-1">
              {energyLevel ? (
                <>
                  Your energy today: {ENERGY_LEVEL_CONFIG[energyLevel].icon}{' '}
                  {ENERGY_LEVEL_CONFIG[energyLevel].label}
                </>
              ) : (
                'Set your energy level to get recommendations'
              )}
            </p>
          </div>
          {hasActivePlans && energyLevel && (
            <RefreshButton onClick={handleRefresh} isLoading={isGenerating} />
          )}
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="space-y-4">
            <RecommendationSkeleton />
            <RecommendationSkeleton />
            <RecommendationSkeleton />
          </div>
        ) : error ? (
          <ErrorMessage message={error} onRetry={handleRefresh} />
        ) : !energyLevel ? (
          <div className="bg-white rounded-2xl shadow-soft p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-peach-100 flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">🔋</span>
            </div>
            <h2 className="font-heading text-lg font-semibold text-lavender-400 mb-2">
              How&apos;s your energy today?
            </h2>
            <p className="font-body text-sm text-lavender-300">
              Set your energy level in the header to get personalized recommendations.
            </p>
          </div>
        ) : !hasRecommendations ? (
          <EmptyState />
        ) : (
          <div className="space-y-4">
            {/* AI Summary */}
            {summary && <AISummaryBanner summary={summary} />}

            {/* Recommendation Cards */}
            {recommendations.map((rec) => (
              <RecommendationCard
                key={rec.id}
                recommendation={rec}
                onStart={() => handleStart(rec.id, rec.action_plan_id)}
                onNotToday={() => handleNotToday(rec.id)}
                onHide={() => handleHide(rec.id)}
                isProcessing={isProcessing === rec.id || isUpdatingStatus === rec.id}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default MyDayPage
