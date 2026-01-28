/**
 * GoalsPage Component
 *
 * Displays all goals organized by horizon with tab navigation.
 * Shows goal cards with title, deadline, and breakdown status badge.
 * Includes a Tree View tab showing the full goal hierarchy.
 * Includes a Recurring tab for managing recurring goal templates.
 * Includes a cute empty state when no goals exist.
 * Supports editing goals via GoalEditModal.
 */

import { useEffect, useState } from 'react'
import { useAuth, useBreakdownContext } from '@renderer/contexts'
import { useGoalsStore, useRecurringGoalsStore } from '@renderer/stores'
import { 
  GoalCard, 
  GoalTreeView, 
  GoalEditModal, 
  GoalDeleteModal, 
  RegenerateBreakdownModal, 
  Toast, 
  SkeletonList, 
  EmptyState,
  RecurringGoalCard,
  RecurringGoalCreateModal
} from '@renderer/components'
import type { GoalEditData, ToastType, RecurringGoalFormData } from '@renderer/components'
import type { Goal, GoalHorizon, RecurringGoalTemplate } from '@renderer/types/database'
import { deleteChildGoals } from '@renderer/lib/breakdown/database'

// ============================================================================
// Types
// ============================================================================

type ViewMode = 'horizon' | 'tree' | 'recurring'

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
// Helper for horizon-specific empty state
// ============================================================================

/**
 * Map horizon to color theme for empty state
 */
const HORIZON_COLOR_THEME: Record<GoalHorizon, 'peach' | 'mint' | 'sky' | 'lavender'> = {
  daily: 'peach',
  weekly: 'mint',
  monthly: 'sky',
  quarterly: 'lavender'
}

// ============================================================================
// Main Component
// ============================================================================

export function GoalsPage(): React.JSX.Element {
  const { user } = useAuth()
  const { isLoading, error, fetchGoals, getGoalsByHorizon, getGoalHierarchy, updateGoal, deleteGoal, getAncestors } = useGoalsStore()
  const { 
    templates: recurringTemplates, 
    isLoading: isLoadingRecurring, 
    isCreating: isCreatingRecurring,
    fetchTemplates, 
    createTemplate,
    updateTemplate,
    deleteTemplate: deleteRecurringTemplate,
    updateTemplateBreakdownStatus
  } = useRecurringGoalsStore()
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

  // Retry action plan state
  const [retryingActionPlanGoalId, setRetryingActionPlanGoalId] = useState<string | null>(null)

  // Recurring goal modal state
  const [isRecurringModalOpen, setIsRecurringModalOpen] = useState(false)
  const [editingRecurringTemplate, setEditingRecurringTemplate] = useState<RecurringGoalTemplate | null>(null)

  // Toast state
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null)

  // Fetch goals on mount
  useEffect(() => {
    if (user?.id) {
      fetchGoals(user.id)
      fetchTemplates(user.id)
    }
  }, [user?.id, fetchGoals, fetchTemplates])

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

  // Handle retrying action plan generation for a failed daily goal
  const handleRetryActionPlan = async (goal: Goal): Promise<void> => {
    if (!user?.id || goal.horizon !== 'daily') return

    setRetryingActionPlanGoalId(goal.id)
    try {
      // Get ancestors for the breakdown context
      const ancestors = getAncestors(goal.id)

      // Start the breakdown cascade (which generates action plan for daily goals)
      await startBreakdown(goal, {
        userId: user.id,
        ancestors,
        additionalContext: goal.context || undefined,
        onComplete: (result) => {
          if (result.success) {
            setToast({ message: 'Action plan generated successfully', type: 'success' })
            // Refresh goals to update breakdown status
            fetchGoals(user.id)
          } else {
            setToast({ message: result.error || 'Failed to generate action plan', type: 'error' })
          }
        }
      })
    } catch (err) {
      console.error('Failed to retry action plan:', err)
      setToast({ message: 'Failed to generate action plan', type: 'error' })
    } finally {
      setRetryingActionPlanGoalId(null)
    }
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

  // ============================================================================
  // Recurring Goal Handlers
  // ============================================================================

  // Handle creating a new recurring goal
  const handleCreateRecurringGoal = async (data: RecurringGoalFormData): Promise<void> => {
    if (!user?.id) return

    try {
      // Create the template
      const template = await createTemplate({
        user_id: user.id,
        title: data.title,
        context: data.context,
        recurrence_type: data.recurrence_type,
        days_of_week: data.days_of_week,
        days_of_month: data.days_of_month,
        template_goal_id: null,
        breakdown_status: 'pending',
        is_active: false // Will be activated after breakdown completes
      })

      setIsRecurringModalOpen(false)
      setToast({ message: 'Recurring goal created! Breaking down...', type: 'success' })

      // Now create a template goal and trigger breakdown
      await triggerRecurringBreakdown(template)
    } catch (err) {
      console.error('Failed to create recurring goal:', err)
      setToast({ message: 'Failed to create recurring goal', type: 'error' })
    }
  }

  // Handle editing a recurring goal
  const handleEditRecurringGoal = (template: RecurringGoalTemplate): void => {
    setEditingRecurringTemplate(template)
    setIsRecurringModalOpen(true)
  }

  // Handle saving recurring goal edits
  const handleSaveRecurringGoalEdit = async (data: RecurringGoalFormData): Promise<void> => {
    if (!editingRecurringTemplate) return

    try {
      await updateTemplate(editingRecurringTemplate.id, {
        title: data.title,
        context: data.context,
        recurrence_type: data.recurrence_type,
        days_of_week: data.days_of_week,
        days_of_month: data.days_of_month
      })

      setIsRecurringModalOpen(false)
      setEditingRecurringTemplate(null)
      setToast({ message: 'Recurring goal updated', type: 'success' })
    } catch (err) {
      console.error('Failed to update recurring goal:', err)
      setToast({ message: 'Failed to update recurring goal', type: 'error' })
    }
  }

  // Handle deleting a recurring goal
  const handleDeleteRecurringGoal = async (template: RecurringGoalTemplate): Promise<void> => {
    try {
      await deleteRecurringTemplate(template.id)
      setToast({ message: 'Recurring goal deleted', type: 'success' })
    } catch (err) {
      console.error('Failed to delete recurring goal:', err)
      setToast({ message: 'Failed to delete recurring goal', type: 'error' })
    }
  }

  // Handle toggling recurring goal active state
  const handleToggleRecurringActive = async (template: RecurringGoalTemplate, isActive: boolean): Promise<void> => {
    try {
      await updateTemplate(template.id, { is_active: isActive })
      setToast({ 
        message: isActive ? 'Recurring goal activated' : 'Recurring goal paused', 
        type: 'success' 
      })
    } catch (err) {
      console.error('Failed to toggle recurring goal:', err)
      setToast({ message: 'Failed to update recurring goal', type: 'error' })
    }
  }

  // Trigger breakdown for a recurring goal template
  const triggerRecurringBreakdown = async (template: RecurringGoalTemplate): Promise<void> => {
    if (!user?.id) return

    try {
      // Update status to breaking_down
      await updateTemplateBreakdownStatus(template.id, 'breaking_down')

      // Create a template goal (daily horizon, used for cloning)
      const templateGoal = await useGoalsStore.getState().createGoal({
        user_id: user.id,
        parent_goal_id: null,
        title: template.title,
        horizon: 'daily',
        deadline: null,
        confidence_level: null,
        context: template.context,
        status: 'active',
        breakdown_status: 'pending',
        is_ai_generated: false,
        recurring_template_id: null, // Template goals don't have this set
        instance_date: null
      })

      // Link the template goal to the template
      await updateTemplateBreakdownStatus(template.id, 'breaking_down', templateGoal.id)

      // Start breakdown for the template goal
      await startBreakdown(templateGoal, {
        userId: user.id,
        ancestors: [],
        additionalContext: template.context || undefined,
        onComplete: async (result) => {
          if (result.success) {
            await updateTemplateBreakdownStatus(template.id, 'ready')
            // Activate the template now that it's ready
            await updateTemplate(template.id, { is_active: true })
            fetchGoals(user.id)
            setToast({ message: 'Recurring goal ready!', type: 'success' })
          } else {
            await updateTemplateBreakdownStatus(template.id, 'failed')
            setToast({ message: 'Failed to break down recurring goal', type: 'error' })
          }
        }
      })
    } catch (err) {
      console.error('Failed to trigger recurring breakdown:', err)
      await updateTemplateBreakdownStatus(template.id, 'failed')
      setToast({ message: 'Failed to break down recurring goal', type: 'error' })
    }
  }

  // Handle closing the recurring modal
  const handleCloseRecurringModal = (): void => {
    setIsRecurringModalOpen(false)
    setEditingRecurringTemplate(null)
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
              : viewMode === 'tree'
              ? 'Your goal hierarchy at a glance'
              : 'Goals that repeat on a schedule'}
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
          <button
            onClick={() => setViewMode('recurring')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200 ${
              viewMode === 'recurring'
                ? 'bg-white text-lavender-400 shadow-soft'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            Recurring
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
              <SkeletonList variant="goal" count={3} />
            ) : filteredGoals.length === 0 ? (
              <EmptyState
                variant="goals"
                title={`No ${activeTab} goals yet`}
                colorTheme={HORIZON_COLOR_THEME[activeTab]}
              />
            ) : (
              <div className="space-y-3">
                {filteredGoals.map((goal) => (
                  <GoalCard 
                    key={goal.id} 
                    goal={goal} 
                    onEdit={handleEditGoal} 
                    onDelete={handleDeleteGoal} 
                    onRegenerate={handleRegenerateGoal}
                    onRetryActionPlan={handleRetryActionPlan}
                    isRetryingActionPlan={retryingActionPlanGoalId === goal.id}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Tree View */}
      {viewMode === 'tree' && (
        <GoalTreeView 
          hierarchy={goalHierarchy} 
          isLoading={isLoading} 
          onEdit={handleEditGoal} 
          onDelete={handleDeleteGoal} 
          onRegenerate={handleRegenerateGoal}
          onRetryActionPlan={handleRetryActionPlan}
          retryingActionPlanGoalId={retryingActionPlanGoalId}
        />
      )}

      {/* Recurring View */}
      {viewMode === 'recurring' && (
        <div className="space-y-4">
          {/* Add New Button */}
          <div className="flex justify-end">
            <button
              onClick={() => setIsRecurringModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-lavender-300 text-white rounded-lg font-medium text-sm hover:bg-lavender-400 transition-colors"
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
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              New Recurring Goal
            </button>
          </div>

          {/* Content */}
          <div className="rounded-2xl p-4 bg-lavender-100 bg-opacity-30">
            {isLoadingRecurring ? (
              <SkeletonList variant="goal" count={3} />
            ) : recurringTemplates.length === 0 ? (
              <EmptyState
                variant="goals"
                title="No recurring goals yet"
                colorTheme="lavender"
              />
            ) : (
              <div className="space-y-3">
                {recurringTemplates.map((template) => (
                  <RecurringGoalCard
                    key={template.id}
                    template={template}
                    onEdit={handleEditRecurringGoal}
                    onDelete={handleDeleteRecurringGoal}
                    onToggleActive={handleToggleRecurringActive}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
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

      {/* Recurring Goal Create/Edit Modal */}
      <RecurringGoalCreateModal
        isOpen={isRecurringModalOpen}
        onClose={handleCloseRecurringModal}
        onSave={editingRecurringTemplate ? handleSaveRecurringGoalEdit : handleCreateRecurringGoal}
        isLoading={isCreatingRecurring}
        template={editingRecurringTemplate}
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
