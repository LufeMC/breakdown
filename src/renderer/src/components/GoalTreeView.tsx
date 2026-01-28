/**
 * GoalTreeView Component
 *
 * Displays goals in an expandable tree structure showing the full hierarchy.
 * Root nodes are user-created goals (is_ai_generated = false).
 * Child nodes show AI-generated sub-goals indented.
 * Color coding by horizon: Quarterly=purple, Monthly=blue, Weekly=green, Daily=orange.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { GoalWithChildren } from '@renderer/stores/useGoalsStore'
import type { GoalHorizon } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface GoalTreeViewProps {
  hierarchy: GoalWithChildren[]
  isLoading?: boolean
  onEdit?: (goal: GoalWithChildren) => void
  onDelete?: (goal: GoalWithChildren) => void
  onRegenerate?: (goal: GoalWithChildren) => void
  onRetryActionPlan?: (goal: GoalWithChildren) => void
  retryingActionPlanGoalId?: string | null
}

interface TreeNodeProps {
  node: GoalWithChildren
  level: number
  expandedNodes: Set<string>
  toggleNode: (id: string) => void
  onEdit?: (goal: GoalWithChildren) => void
  onDelete?: (goal: GoalWithChildren) => void
  onRegenerate?: (goal: GoalWithChildren) => void
  onRetryActionPlan?: (goal: GoalWithChildren) => void
  retryingActionPlanGoalId?: string | null
}

// ============================================================================
// Constants
// ============================================================================

const HORIZON_COLORS: Record<GoalHorizon, { dot: string; text: string; bg: string }> = {
  quarterly: {
    dot: 'bg-lavender-400',
    text: 'text-lavender-400',
    bg: 'bg-lavender-50'
  },
  monthly: {
    dot: 'bg-sky-400',
    text: 'text-sky-400',
    bg: 'bg-sky-50'
  },
  weekly: {
    dot: 'bg-mint-400',
    text: 'text-mint-400',
    bg: 'bg-mint-50'
  },
  daily: {
    dot: 'bg-peach-400',
    text: 'text-peach-400',
    bg: 'bg-peach-50'
  }
}

const HORIZON_LABELS: Record<GoalHorizon, string> = {
  quarterly: 'Q',
  monthly: 'M',
  weekly: 'W',
  daily: 'D'
}

// ============================================================================
// Icons
// ============================================================================

function ChevronDownIcon(): React.JSX.Element {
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
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function ChevronRightIcon(): React.JSX.Element {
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
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

function SparklesIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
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

function ArrowRightIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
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

function ExpandAllIcon(): React.JSX.Element {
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
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" y1="3" x2="14" y2="10" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  )
}

function CollapseAllIcon(): React.JSX.Element {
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
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" y1="10" x2="21" y2="3" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  )
}

function EditIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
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
      width="12"
      height="12"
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
      width="12"
      height="12"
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

function SpinnerIcon(): React.JSX.Element {
  return (
    <svg
      className="animate-spin"
      xmlns="http://www.w3.org/2000/svg"
      width="12"
      height="12"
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

// ============================================================================
// Tree Node Component
// ============================================================================

function TreeNode({ node, level, expandedNodes, toggleNode, onEdit, onDelete, onRegenerate, onRetryActionPlan, retryingActionPlanGoalId }: TreeNodeProps): React.JSX.Element {
  const hasChildren = node.children.length > 0
  const isExpanded = expandedNodes.has(node.id)
  const horizonColors = HORIZON_COLORS[node.horizon]
  const horizonLabel = HORIZON_LABELS[node.horizon]
  const isDailyGoal = node.horizon === 'daily'

  // Can regenerate if: not daily goal, has children (breakdown exists)
  const canRegenerate = !isDailyGoal && hasChildren
  
  // Can retry action plan if: daily goal with failed breakdown status
  const canRetryActionPlan = isDailyGoal && node.breakdown_status === 'failed' && onRetryActionPlan
  const isRetryingActionPlan = retryingActionPlanGoalId === node.id

  const handleToggle = (e: React.MouseEvent): void => {
    e.stopPropagation()
    toggleNode(node.id)
  }

  const handleEdit = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onEdit?.(node)
  }

  const handleDelete = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onDelete?.(node)
  }

  const handleRegenerate = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onRegenerate?.(node)
  }

  const handleRetryActionPlan = (e: React.MouseEvent): void => {
    e.stopPropagation()
    onRetryActionPlan?.(node)
  }

  return (
    <div className="select-none">
      {/* Node Row */}
      <div
        className={`flex items-center gap-2 py-1.5 px-2 rounded-lg transition-colors hover:bg-lavender-50 group
          ${level > 0 ? 'ml-5' : ''}
        `}
        style={{ marginLeft: level > 0 ? `${level * 20}px` : undefined }}
      >
        {/* Expand/Collapse Toggle */}
        {hasChildren ? (
          <button
            onClick={handleToggle}
            className="w-5 h-5 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
          >
            {isExpanded ? <ChevronDownIcon /> : <ChevronRightIcon />}
          </button>
        ) : (
          <span className="w-5 h-5 flex items-center justify-center">
            <span className={`w-2 h-2 rounded-full ${horizonColors.dot}`} />
          </span>
        )}

        {/* Horizon Badge */}
        <span
          className={`w-5 h-5 flex items-center justify-center rounded text-xs font-bold ${horizonColors.bg} ${horizonColors.text}`}
        >
          {horizonLabel}
        </span>

        {/* Goal Title */}
        <span
          className={`flex-1 text-sm font-medium truncate ${
            node.status === 'completed'
              ? 'text-gray-400 line-through'
              : node.status === 'dropped'
                ? 'text-gray-400'
                : 'text-gray-800'
          }`}
        >
          {node.title}
        </span>

        {/* AI Badge */}
        {node.is_ai_generated && (
          <span className="text-lavender-400" title="AI Generated">
            <SparklesIcon />
          </span>
        )}

        {/* Edit Button (hover reveal) */}
        {onEdit && (
          <button
            onClick={handleEdit}
            className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-400 hover:text-sky-500 hover:bg-sky-50 transition-all"
            title="Edit goal"
          >
            <EditIcon />
          </button>
        )}

        {/* Regenerate Button (hover reveal) */}
        {onRegenerate && canRegenerate && (
          <button
            onClick={handleRegenerate}
            className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-400 hover:text-lavender-400 hover:bg-lavender-50 transition-all"
            title="Regenerate breakdown"
          >
            <RefreshIcon />
          </button>
        )}

        {/* Retry Action Plan Button (hover reveal for failed daily goals) */}
        {canRetryActionPlan && (
          <button
            onClick={handleRetryActionPlan}
            disabled={isRetryingActionPlan}
            className={`opacity-0 group-hover:opacity-100 p-1 rounded transition-all ${
              isRetryingActionPlan
                ? 'text-gray-300 cursor-not-allowed'
                : 'text-gray-400 hover:text-coral-400 hover:bg-coral-50'
            }`}
            title="Retry action plan generation"
          >
            {isRetryingActionPlan ? <SpinnerIcon /> : <RefreshIcon />}
          </button>
        )}

        {/* Delete Button (hover reveal) */}
        {onDelete && (
          <button
            onClick={handleDelete}
            className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-400 hover:text-coral-300 hover:bg-coral-50 transition-all"
            title="Delete goal"
          >
            <TrashIcon />
          </button>
        )}

        {/* Action Plan Link (for daily goals with ready status) */}
        {isDailyGoal && node.breakdown_status === 'ready' && (
          <Link
            to={`/action-plan/${node.id}`}
            onClick={(e) => e.stopPropagation()}
            className={`opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${horizonColors.bg} ${horizonColors.text} hover:brightness-95 transition-all`}
          >
            Action Plan
            <ArrowRightIcon />
          </Link>
        )}
      </div>

      {/* Children (when expanded) */}
      {hasChildren && isExpanded && (
        <div className="border-l-2 border-lavender-100 ml-2">
          {node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              level={level + 1}
              expandedNodes={expandedNodes}
              toggleNode={toggleNode}
              onEdit={onEdit}
              onDelete={onDelete}
              onRegenerate={onRegenerate}
              onRetryActionPlan={onRetryActionPlan}
              retryingActionPlanGoalId={retryingActionPlanGoalId}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Loading Skeleton
// ============================================================================

function TreeSkeleton(): React.JSX.Element {
  return (
    <div className="space-y-2 animate-pulse">
      {[1, 2, 3].map((i) => (
        <div key={i} className="space-y-2">
          <div className="flex items-center gap-2 py-1.5 px-2">
            <div className="w-5 h-5 bg-lavender-100 rounded" />
            <div className="w-5 h-5 bg-lavender-100 rounded" />
            <div className="h-4 bg-lavender-100 rounded w-48" />
          </div>
          <div className="ml-7 space-y-2">
            <div className="flex items-center gap-2 py-1.5 px-2">
              <div className="w-5 h-5" />
              <div className="w-5 h-5 bg-sky-100 rounded" />
              <div className="h-4 bg-sky-50 rounded w-40" />
            </div>
            <div className="flex items-center gap-2 py-1.5 px-2">
              <div className="w-5 h-5" />
              <div className="w-5 h-5 bg-sky-100 rounded" />
              <div className="h-4 bg-sky-50 rounded w-36" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================================================================
// Empty State
// ============================================================================

function EmptyState(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      {/* Cute illustration */}
      <div className="relative w-32 h-32 mb-6">
        <div className="absolute inset-0 rounded-full bg-lavender-100 opacity-50" />
        {/* Tree decorations */}
        <div className="absolute top-4 left-8 w-3 h-3 bg-lavender-200 rounded-full animate-pulse" />
        <div className="absolute top-8 right-8 w-2 h-2 bg-sky-200 rounded-full animate-pulse delay-100" />
        <div className="absolute bottom-8 left-10 w-2 h-2 bg-mint-200 rounded-full animate-pulse delay-200" />
        <div className="absolute bottom-12 right-10 w-2 h-2 bg-peach-200 rounded-full animate-pulse delay-300" />
        {/* Tree icon */}
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-lavender-300"
          >
            <path d="M12 22v-7l-2-2" />
            <path d="M17 8v.8A6 6 0 0 1 13.8 20v0H10v0A6.5 6.5 0 0 1 7 8h0a5 5 0 0 1 10 0Z" />
            <path d="m14 14-2 2" />
          </svg>
        </div>
      </div>

      <h3 className="font-heading text-xl font-bold text-gray-700 mb-2">No goal hierarchy yet</h3>
      <p className="font-body text-gray-500 text-center max-w-sm">
        Create a goal and watch it break down into a beautiful tree of sub-goals.
      </p>
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export function GoalTreeView({ hierarchy, isLoading, onEdit, onDelete, onRegenerate, onRetryActionPlan, retryingActionPlanGoalId }: GoalTreeViewProps): React.JSX.Element {
  // Filter to only show root nodes that are user-created (not AI generated)
  const userCreatedRoots = hierarchy.filter((goal) => !goal.is_ai_generated)

  // State for expanded nodes (all expanded by default for root nodes)
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(() => {
    // Collect all goal IDs for initial expanded state
    const allIds = new Set<string>()
    const collectIds = (nodes: GoalWithChildren[]): void => {
      nodes.forEach((node) => {
        allIds.add(node.id)
        if (node.children.length > 0) {
          collectIds(node.children)
        }
      })
    }
    collectIds(userCreatedRoots)
    return allIds
  })

  // Toggle single node
  const toggleNode = (id: string): void => {
    setExpandedNodes((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // Expand all nodes
  const expandAll = (): void => {
    const allIds = new Set<string>()
    const collectIds = (nodes: GoalWithChildren[]): void => {
      nodes.forEach((node) => {
        allIds.add(node.id)
        if (node.children.length > 0) {
          collectIds(node.children)
        }
      })
    }
    collectIds(userCreatedRoots)
    setExpandedNodes(allIds)
  }

  // Collapse all nodes
  const collapseAll = (): void => {
    setExpandedNodes(new Set())
  }

  // Check if all are expanded (to show collapse button)
  const totalNodeCount = ((): number => {
    let count = 0
    const countNodes = (nodes: GoalWithChildren[]): void => {
      nodes.forEach((node) => {
        count++
        if (node.children.length > 0) {
          countNodes(node.children)
        }
      })
    }
    countNodes(userCreatedRoots)
    return count
  })()

  const allExpanded = expandedNodes.size >= totalNodeCount

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-soft p-4 border-2 border-lavender-100">
        <TreeSkeleton />
      </div>
    )
  }

  if (userCreatedRoots.length === 0) {
    return (
      <div className="bg-white rounded-2xl shadow-soft border-2 border-lavender-100">
        <EmptyState />
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-soft p-4 border-2 border-lavender-100">
      {/* Header with Expand/Collapse All button */}
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-lavender-100">
        <div className="flex items-center gap-3">
          <span className="font-body text-sm text-gray-500">
            {userCreatedRoots.length} root goal{userCreatedRoots.length !== 1 ? 's' : ''}
          </span>

          {/* Legend */}
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-gray-300">|</span>
            <div className="flex items-center gap-1.5">
              {(['quarterly', 'monthly', 'weekly', 'daily'] as GoalHorizon[]).map((horizon) => (
                <span
                  key={horizon}
                  className={`px-1.5 py-0.5 rounded text-xs font-bold ${HORIZON_COLORS[horizon].bg} ${HORIZON_COLORS[horizon].text}`}
                  title={horizon.charAt(0).toUpperCase() + horizon.slice(1)}
                >
                  {HORIZON_LABELS[horizon]}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Expand/Collapse button */}
        <button
          onClick={allExpanded ? collapseAll : expandAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:text-gray-800 hover:bg-lavender-50 transition-colors"
        >
          {allExpanded ? (
            <>
              <CollapseAllIcon />
              Collapse all
            </>
          ) : (
            <>
              <ExpandAllIcon />
              Expand all
            </>
          )}
        </button>
      </div>

      {/* Tree */}
      <div className="space-y-1">
        {userCreatedRoots.map((root) => (
          <TreeNode
            key={root.id}
            node={root}
            level={0}
            expandedNodes={expandedNodes}
            toggleNode={toggleNode}
            onEdit={onEdit}
            onDelete={onDelete}
            onRegenerate={onRegenerate}
            onRetryActionPlan={onRetryActionPlan}
            retryingActionPlanGoalId={retryingActionPlanGoalId}
          />
        ))}
      </div>
    </div>
  )
}

export default GoalTreeView
