/**
 * GoalsPage Component
 *
 * Displays all goals organized by horizon with tab navigation.
 * Shows goal cards with title, deadline, and breakdown status badge.
 * Includes a Tree View tab showing the full goal hierarchy.
 * Includes a cute empty state when no goals exist.
 * Supports editing goals via GoalEditModal.
 */

import { useEffect, useState } from 'react'
import { useAuth, useBreakdownContext } from '@renderer/contexts'
import { useGoalsStore } from '@renderer/stores'
import { GoalCard, GoalTreeView, GoalEditModal, GoalDeleteModal, RegenerateBreakdownModal, Toast } from '@renderer/components'
import type { GoalEditData, ToastType } from '@renderer/components'
import type { Goal, GoalHorizon } from '@renderer/types/database'
import { deleteChildGoals } from '@renderer/lib/breakdown/database'

// ============================================================================
// Types
// ============================================================================

type ViewMode = 'horizon' | 'tree'

interface HorizonTabConfig {
  value: GoalHorizon
  label: string
  color: string
  bgColor: string
  borderColor: string
}

// ============================================================================
// Constants
// ============================================================================

const HORIZON_TABS: HorizonTabConfig[] = [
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
// Empty State Component
// ============================================================================

interface EmptyStateProps {
  horizon: GoalHorizon
}

function EmptyState({ horizon }: EmptyStateProps): React.JSX.Element {
  const tabConfig = HORIZON_TABS.find((t) => t.value === horizon)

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
  const { isLoading, error, fetchGoals, getGoalsByHorizon, getGoalHierarchy, updateGoal, deleteGoal, getAncestors } = useGoalsStore()
  const { startBreakdown } = useBreakdownContext()
  const [viewMode, setViewMode] = useState<ViewMode>('horizon')
  const [activeTab, setActiveTab] = useState<GoalHorizon>('daily')

  // Edit modal state
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  // Delete modal state
  const [deletingGoal, setDeletingGoal] = useState<Goal | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  // Regenerate modal state
  const [regeneratingGoal, setRegeneratingGoal] = useState<Goal | null>(null)
  const [isRegenerateModalOpen, setIsRegenerateModalOpen] = useState(false)
  const [isRegenerating, setIsRegenerating] = useState(false)

  // Toast state
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null)

  // Fetch goals on mount
  useEffect(() => {
    if (user?.id) {
      fetchGoals(user.id)
    }
  }, [user?.id, fetchGoals])

  // Get goals for active tab (horizon view)
  const filteredGoals = getGoalsByHorizon(activeTab)

  // Get goal hierarchy (tree view)
  const goalHierarchy = getGoalHierarchy()

  // Get active tab config for styling
  const activeTabConfig = HORIZON_TABS.find((t) => t.value === activeTab)

  // Handle opening the edit modal
  const handleEditGoal = (goal: Goal): void => {
    setEditingGoal(goal)
    setIsEditModalOpen(true)
  }

  // Handle closing the edit modal
  const handleCloseEditModal = (): void => {
    setIsEditModalOpen(false)
    setEditingGoal(null)
  }

  // Handle opening the delete modal
  const handleDeleteGoal = (goal: Goal): void => {
    setDeletingGoal(goal)
    setIsDeleteModalOpen(true)
  }

  // Handle closing the delete modal
  const handleCloseDeleteModal = (): void => {
    setIsDeleteModalOpen(false)
    setDeletingGoal(null)
  }

  // Handle confirming goal deletion
  const handleConfirmDelete = async (goalId: string): Promise<void> => {
    setIsDeleting(true)
    try {
      await deleteGoal(goalId)
      handleCloseDeleteModal()
      setToast({ message: 'Goal deleted successfully', type: 'success' })
    } catch (err) {
      console.error('Failed to delete goal:', err)
      setToast({ message: 'Failed to delete goal', type: 'error' })
    } finally {
      setIsDeleting(false)
    }
  }

  // Handle opening the regenerate modal
  const handleRegenerateGoal = (goal: Goal): void => {
    setRegeneratingGoal(goal)
    setIsRegenerateModalOpen(true)
  }

  // Handle closing the regenerate modal
  const handleCloseRegenerateModal = (): void => {
    setIsRegenerateModalOpen(false)
    setRegeneratingGoal(null)
  }

  // Handle confirming regeneration
  const handleConfirmRegenerate = async (goalId: string, feedback: string | null): Promise<void> => {
    if (!user?.id) return

    setIsRegenerating(true)
    try {
      // Delete existing children (cascade will handle nested descendants and action plans)
      await deleteChildGoals(goalId)

      // Refetch goals to reflect deleted children
      await fetchGoals(user.id)

      // Get the updated goal from the store
      const updatedGoal = useGoalsStore.getState().getGoalById(goalId)

      if (updatedGoal) {
        // Get ancestors for the breakdown context
        const ancestors = getAncestors(goalId)

        // Build additional context with feedback if provided
        let additionalContext = updatedGoal.context || undefined
        if (feedback) {
          additionalContext = additionalContext
            ? `${additionalContext}\n\n## Regeneration Feedback\n${feedback}`
            : `## Regeneration Feedback\n${feedback}`
        }

        // Start the breakdown cascade
        await startBreakdown(updatedGoal, {
          userId: user.id,
          ancestors,
          additionalContext,
          onComplete: () => {
            // Refresh goals after breakdown completes
            fetchGoals(user.id)
            setToast({ message: 'Breakdown regenerated successfully', type: 'success' })
          }
        })
      }

      handleCloseRegenerateModal()
    } catch (err) {
      console.error('Failed to regenerate breakdown:', err)
      setToast({ message: 'Failed to regenerate breakdown', type: 'error' })
    } finally {
      setIsRegenerating(false)
    }
  }

  // Handle saving goal edits
  const handleSaveGoalEdit = async (
    goalId: string,
    updates: GoalEditData,
    regenerateBreakdown: boolean
  ): Promise<void> => {
    if (!user?.id) return

    setIsSavingEdit(true)
    try {
      // Update the goal in the database
      await updateGoal(goalId, {
        title: updates.title,
        deadline: updates.deadline,
        confidence_level: updates.confidence_level,
        context: updates.context
      })

      // If regenerate breakdown is requested, delete children and restart breakdown
      if (regenerateBreakdown && editingGoal) {
        // Delete existing children (cascade will handle nested descendants)
        await deleteChildGoals(goalId)

        // Refetch goals to reflect deleted children
        await fetchGoals(user.id)

        // Get the updated goal from the store
        const updatedGoal = useGoalsStore.getState().getGoalById(goalId)

        if (updatedGoal) {
          // Get ancestors for the breakdown context
          const ancestors = getAncestors(goalId)

          // Start the breakdown cascade with updated context
          await startBreakdown(updatedGoal, {
            userId: user.id,
            ancestors,
            additionalContext: updates.context || undefined,
            onComplete: () => {
              // Refresh goals after breakdown completes
              fetchGoals(user.id)
            }
          })
        }
      }

      handleCloseEditModal()
    } catch (err) {
      console.error('Failed to save goal edit:', err)
    } finally {
      setIsSavingEdit(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="font-heading text-2xl font-bold text-gray-800">Goals</h1>
          <p className="font-body text-gray-500 mt-1">
            {viewMode === 'horizon'
              ? 'Your goals organized by time horizon'
              : 'Your goal hierarchy at a glance'}
          </p>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center bg-lavender-50 rounded-lg p-1">
          <button
            onClick={() => setViewMode('horizon')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200 ${
              viewMode === 'horizon'
                ? 'bg-white text-lavender-400 shadow-soft'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            By Horizon
          </button>
          <button
            onClick={() => setViewMode('tree')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200 ${
              viewMode === 'tree'
                ? 'bg-white text-lavender-400 shadow-soft'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Tree View
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-coral-50 border-2 border-coral-200 rounded-xl p-4 mb-6">
          <p className="font-body text-coral-400 text-sm">{error}</p>
        </div>
      )}

      {/* Horizon View */}
      {viewMode === 'horizon' && (
        <>
          {/* Tab Navigation */}
          <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
            {HORIZON_TABS.map((tab) => {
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
                  <GoalCard key={goal.id} goal={goal} onEdit={handleEditGoal} onDelete={handleDeleteGoal} onRegenerate={handleRegenerateGoal} />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Tree View */}
      {viewMode === 'tree' && (
        <GoalTreeView hierarchy={goalHierarchy} isLoading={isLoading} onEdit={handleEditGoal} onDelete={handleDeleteGoal} onRegenerate={handleRegenerateGoal} />
      )}

      {/* Goal Edit Modal */}
      <GoalEditModal
        goal={editingGoal}
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        onSave={handleSaveGoalEdit}
        isLoading={isSavingEdit}
      />

      {/* Goal Delete Modal */}
      <GoalDeleteModal
        goal={deletingGoal}
        isOpen={isDeleteModalOpen}
        onClose={handleCloseDeleteModal}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
      />

      {/* Regenerate Breakdown Modal */}
      <RegenerateBreakdownModal
        goal={regeneratingGoal}
        isOpen={isRegenerateModalOpen}
        onClose={handleCloseRegenerateModal}
        onConfirm={handleConfirmRegenerate}
        isLoading={isRegenerating}
      />

      {/* Success/Error Toast */}
      <Toast
        message={toast?.message || ''}
        type={toast?.type}
        isVisible={toast !== null}
        onDismiss={() => setToast(null)}
      />
    </div>
  )
}

export default GoalsPage
