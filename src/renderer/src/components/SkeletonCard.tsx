/**
 * SkeletonCard Component
 *
 * Placeholder components for loading states across the app.
 * Uses the cute pastel design system with shimmer animations.
 */

// ============================================================================
// Types
// ============================================================================

export type SkeletonVariant = 'goal' | 'kanban' | 'recommendation' | 'action-plan' | 'generic'

export interface SkeletonCardProps {
  /** The variant/type of skeleton to display */
  variant?: SkeletonVariant
  /** Custom CSS class name */
  className?: string
}

// ============================================================================
// Base Skeleton Block
// ============================================================================

interface SkeletonBlockProps {
  className?: string
}

function SkeletonBlock({ className = '' }: SkeletonBlockProps): React.JSX.Element {
  return (
    <div
      className={`bg-lavender-100 rounded animate-pulse ${className}`}
    />
  )
}

// ============================================================================
// Goal Card Skeleton
// ============================================================================

function GoalCardSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-xl shadow-soft p-4 border-2 border-lavender-100">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          {/* Title */}
          <SkeletonBlock className="h-5 w-3/4 mb-3" />
          {/* Deadline */}
          <SkeletonBlock className="h-3 w-1/4" />
        </div>
        {/* Status badge */}
        <SkeletonBlock className="h-5 w-20" />
      </div>
    </div>
  )
}

// ============================================================================
// Kanban Card Skeleton
// ============================================================================

function KanbanCardSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-xl shadow-soft p-4 border-l-4 border-lavender-200">
      {/* Parent chain */}
      <SkeletonBlock className="h-3 w-1/2 mb-2" />
      {/* Title */}
      <SkeletonBlock className="h-5 w-3/4 mb-3" />
      {/* Progress bar */}
      <div className="flex items-center gap-2">
        <SkeletonBlock className="h-2 flex-1 rounded-full" />
        <SkeletonBlock className="h-4 w-12" />
      </div>
    </div>
  )
}

// ============================================================================
// Recommendation Card Skeleton
// ============================================================================

function RecommendationCardSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-2xl shadow-soft p-5">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            {/* Priority badge */}
            <SkeletonBlock className="h-6 w-6 rounded-full" />
            {/* Title */}
            <SkeletonBlock className="h-5 w-2/3" />
          </div>
          {/* Parent chain */}
          <SkeletonBlock className="h-3 w-1/2 ml-8" />
        </div>
        {/* Energy match badge */}
        <SkeletonBlock className="h-6 w-20 rounded-full" />
      </div>

      {/* Reason */}
      <SkeletonBlock className="h-4 w-full mb-4" />

      {/* Meta info */}
      <div className="flex items-center gap-4 mb-4">
        <SkeletonBlock className="h-4 w-16" />
        <SkeletonBlock className="h-4 w-24" />
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 pt-4 border-t border-lavender-100">
        <SkeletonBlock className="h-9 w-20 rounded-lg" />
        <SkeletonBlock className="h-9 w-24 rounded-lg" />
        <SkeletonBlock className="h-9 w-16 rounded-lg" />
      </div>
    </div>
  )
}

// ============================================================================
// Action Plan Card Skeleton
// ============================================================================

function ActionPlanCardSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-xl shadow-soft p-4 border-2 border-lavender-100">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 mb-4">
        <SkeletonBlock className="h-5 w-6 rounded" />
        <SkeletonBlock className="h-4 w-4" />
        <SkeletonBlock className="h-5 w-6 rounded" />
        <SkeletonBlock className="h-4 w-4" />
        <SkeletonBlock className="h-5 w-6 rounded" />
        <SkeletonBlock className="h-4 w-4" />
        <SkeletonBlock className="h-5 w-6 rounded" />
      </div>

      {/* Objective */}
      <SkeletonBlock className="h-6 w-3/4 mb-4" />

      {/* Done when section */}
      <div className="mb-4">
        <SkeletonBlock className="h-4 w-20 mb-2" />
        <div className="space-y-2">
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-5/6" />
        </div>
      </div>

      {/* Phase accordion header */}
      <div className="space-y-2">
        <div className="bg-lavender-50 rounded-lg p-3">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-5 w-1/3" />
            <SkeletonBlock className="h-4 w-16" />
          </div>
        </div>
        <div className="bg-lavender-50 rounded-lg p-3">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-5 w-1/4" />
            <SkeletonBlock className="h-4 w-16" />
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Generic Card Skeleton
// ============================================================================

function GenericCardSkeleton(): React.JSX.Element {
  return (
    <div className="bg-white rounded-xl shadow-soft p-4 border-2 border-lavender-100">
      <SkeletonBlock className="h-5 w-3/4 mb-3" />
      <SkeletonBlock className="h-3 w-full mb-2" />
      <SkeletonBlock className="h-3 w-2/3" />
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

/**
 * SkeletonCard component for loading state placeholders
 */
export function SkeletonCard({
  variant = 'generic',
  className = ''
}: SkeletonCardProps): React.JSX.Element {
  const wrapperClass = className

  switch (variant) {
    case 'goal':
      return <div className={wrapperClass}><GoalCardSkeleton /></div>
    case 'kanban':
      return <div className={wrapperClass}><KanbanCardSkeleton /></div>
    case 'recommendation':
      return <div className={wrapperClass}><RecommendationCardSkeleton /></div>
    case 'action-plan':
      return <div className={wrapperClass}><ActionPlanCardSkeleton /></div>
    case 'generic':
    default:
      return <div className={wrapperClass}><GenericCardSkeleton /></div>
  }
}

// ============================================================================
// Skeleton List Component
// ============================================================================

export interface SkeletonListProps {
  /** Number of skeleton items to show */
  count?: number
  /** Variant for each skeleton item */
  variant?: SkeletonVariant
  /** Custom CSS class for container */
  className?: string
  /** Gap between items */
  gap?: 'sm' | 'md' | 'lg'
}

const GAP_CONFIG: Record<string, string> = {
  sm: 'space-y-2',
  md: 'space-y-3',
  lg: 'space-y-4'
}

/**
 * Renders a list of skeleton cards
 */
export function SkeletonList({
  count = 3,
  variant = 'generic',
  className = '',
  gap = 'md'
}: SkeletonListProps): React.JSX.Element {
  return (
    <div className={`${GAP_CONFIG[gap]} ${className}`}>
      {Array.from({ length: count }).map((_, index) => (
        <SkeletonCard key={index} variant={variant} />
      ))}
    </div>
  )
}

// ============================================================================
// Kanban Column Skeleton
// ============================================================================

export interface KanbanColumnSkeletonProps {
  /** Column background color class */
  bgColor?: string
  /** Header background color class */
  headerBgColor?: string
  /** Number of cards to show */
  cardCount?: number
}

/**
 * Full kanban column skeleton with header and cards
 */
export function KanbanColumnSkeleton({
  bgColor = 'bg-lavender-50',
  headerBgColor = 'bg-lavender-100',
  cardCount = 2
}: KanbanColumnSkeletonProps): React.JSX.Element {
  return (
    <div className={`rounded-2xl ${bgColor} p-4 min-h-[400px]`}>
      {/* Header skeleton */}
      <div className={`rounded-xl ${headerBgColor} p-3 mb-4`}>
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-5 bg-white/50 w-20" />
          <SkeletonBlock className="h-5 w-6 bg-white/50 rounded-full" />
        </div>
      </div>
      {/* Card skeletons */}
      <div className="space-y-3">
        {Array.from({ length: cardCount }).map((_, index) => (
          <KanbanCardSkeleton key={index} />
        ))}
      </div>
    </div>
  )
}

// ============================================================================
// Full Kanban Board Skeleton
// ============================================================================

/**
 * Full kanban board skeleton with all three columns
 */
export function KanbanBoardSkeleton(): React.JSX.Element {
  const columns = [
    { bgColor: 'bg-lavender-50', headerBgColor: 'bg-lavender-100' },
    { bgColor: 'bg-sky-50', headerBgColor: 'bg-sky-100' },
    { bgColor: 'bg-mint-50', headerBgColor: 'bg-mint-100' }
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {columns.map((col, index) => (
        <KanbanColumnSkeleton
          key={index}
          bgColor={col.bgColor}
          headerBgColor={col.headerBgColor}
          cardCount={2}
        />
      ))}
    </div>
  )
}

export default SkeletonCard
