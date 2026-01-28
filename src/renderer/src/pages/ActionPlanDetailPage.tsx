/**
 * ActionPlanDetailPage Component
 *
 * Displays the full Action Plan with all details:
 * - Breadcrumb showing goal hierarchy (Quarterly > Monthly > Weekly > Daily)
 * - Objective and Done When criteria list
 * - Phases as expandable accordion sections with tasks
 * - Regenerate button with modal for feedback
 * - Back to Kanban link
 */

import { useEffect, useState, useMemo } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAuth } from '@renderer/contexts'
import { useGoalsStore, useActionPlansStore } from '@renderer/stores'
import {
  RegenerateActionPlanModal,
  SkeletonCard,
  TaskEditModal,
  AddTaskModal,
  AddPhaseModal,
  DeleteTaskModal,
  DeletePhaseModal
} from '@renderer/components'
import type { TaskEditData } from '@renderer/components/TaskEditModal'
import { fireTaskConfetti } from '@renderer/lib/confetti'
import type { ActionPlanWithProgress, TaskFormData } from '@renderer/stores/useActionPlansStore'
import type { Goal, Task, PhaseWithTasks, EnergyLevel } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

interface ExpandedPhases {
  [phaseId: string]: boolean
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Horizon badge styling for breadcrumb
 */
const HORIZON_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  quarterly: { bg: 'bg-lavender-100', text: 'text-lavender-400', label: 'Q' },
  monthly: { bg: 'bg-sky-100', text: 'text-sky-400', label: 'M' },
  weekly: { bg: 'bg-mint-100', text: 'text-mint-400', label: 'W' },
  daily: { bg: 'bg-peach-100', text: 'text-peach-400', label: 'D' }
}

/**
 * Energy level badge styling for tasks
 */
const ENERGY_BADGE_STYLES: Record<EnergyLevel, { bg: string; text: string; label: string }> = {
  low: { bg: 'bg-mint-100', text: 'text-mint-400', label: 'Low Energy' },
  medium: { bg: 'bg-sky-100', text: 'text-sky-400', label: 'Medium Energy' },
  high: { bg: 'bg-coral-100', text: 'text-coral-400', label: 'High Energy' }
}

// ============================================================================
// Helper Components
// ============================================================================

/**
 * Breadcrumb showing goal hierarchy
 */
interface BreadcrumbProps {
  ancestors: Goal[]
  currentGoal: Goal
}

function Breadcrumb({ ancestors, currentGoal }: BreadcrumbProps): React.JSX.Element {
  const allGoals = [...ancestors, currentGoal]

  return (
    <nav aria-label="Goal hierarchy" className="flex items-center flex-wrap gap-1 text-sm">
      {allGoals.map((goal, index) => {
        const style = HORIZON_STYLES[goal.horizon] || HORIZON_STYLES.daily
        const isLast = index === allGoals.length - 1

        return (
          <span key={goal.id} className="flex items-center gap-1">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full font-body ${style.bg} ${style.text}`}
              title={goal.horizon.charAt(0).toUpperCase() + goal.horizon.slice(1)}
            >
              <span className="font-semibold text-xs mr-1">{style.label}</span>
              <span className={`${isLast ? 'font-semibold' : ''}`}>{goal.title}</span>
            </span>
            {!isLast && (
              <svg
                className="w-4 h-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            )}
          </span>
        )
      })}
    </nav>
  )
}

/**
 * Done When criteria checklist
 */
interface DoneWhenListProps {
  items: string[]
}

function DoneWhenList({ items }: DoneWhenListProps): React.JSX.Element {
  if (items.length === 0) {
    return (
      <p className="font-body text-gray-400 italic">No completion criteria defined</p>
    )
  }

  return (
    <ul className="space-y-2">
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-2">
          <svg
            className="w-5 h-5 text-mint-300 flex-shrink-0 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <span className="font-body text-gray-700">{item}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Phase accordion section with tasks
 */
interface PhaseAccordionProps {
  phase: PhaseWithTasks
  isExpanded: boolean
  onToggle: () => void
  onTaskToggle: (task: Task) => Promise<void>
  onTaskEdit: (task: Task) => void
  onTaskDelete: (task: Task) => void
  onAddTask: (phaseId: string) => void
  onDeletePhase: (phase: PhaseWithTasks) => void
  isCompletingTask: string | null
  isUpdatingTask: string | null
  isDeletingTask: string | null
  isDeletingPhase: string | null
}

function PhaseAccordion({
  phase,
  isExpanded,
  onToggle,
  onTaskToggle,
  onTaskEdit,
  onTaskDelete,
  onAddTask,
  onDeletePhase,
  isCompletingTask,
  isUpdatingTask,
  isDeletingTask,
  isDeletingPhase
}: PhaseAccordionProps): React.JSX.Element {
  const completedTasks = phase.tasks.filter((t) => t.status === 'completed').length
  const totalTasks = phase.tasks.length
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
  const isPhaseDeleting = isDeletingPhase === phase.id

  return (
    <div className={`bg-white rounded-xl shadow-soft border-2 border-lavender-100 overflow-hidden ${isPhaseDeleting ? 'opacity-50' : ''}`}>
      {/* Accordion Header */}
      <div className="flex items-center">
        <button
          type="button"
          onClick={onToggle}
          className="flex-1 px-4 py-3 flex items-center justify-between hover:bg-lavender-50 transition-colors"
          aria-expanded={isExpanded}
        >
          <div className="flex items-center gap-3">
            {/* Expand/collapse icon */}
            <svg
              className={`w-5 h-5 text-gray-400 transition-transform duration-200 ${
                isExpanded ? 'rotate-90' : ''
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            {/* Phase title */}
            <h3 className="font-heading font-semibold text-gray-800">{phase.title}</h3>
          </div>

          {/* Progress indicator */}
          <div className="flex items-center gap-2">
            <div className="w-16 h-2 bg-lavender-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-coral-200 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="font-body text-xs text-gray-500 min-w-[4rem] text-right">
              {completedTasks}/{totalTasks} tasks
            </span>
          </div>
        </button>

        {/* Phase action buttons */}
        <div className="flex items-center gap-1 pr-3">
          {/* Add task button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onAddTask(phase.id)
            }}
            disabled={isPhaseDeleting}
            className="p-1.5 rounded-lg text-gray-400 hover:text-mint-400 hover:bg-mint-50 transition-colors disabled:opacity-50"
            aria-label="Add task to phase"
            title="Add task"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
          {/* Delete phase button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDeletePhase(phase)
            }}
            disabled={isPhaseDeleting}
            className="p-1.5 rounded-lg text-gray-400 hover:text-coral-400 hover:bg-coral-50 transition-colors disabled:opacity-50"
            aria-label="Delete phase"
            title="Delete phase"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>

      {/* Accordion Content */}
      {isExpanded && (
        <div className="px-4 pb-4 border-t border-lavender-100">
          <div className="pt-3 space-y-2">
            {phase.tasks.map((task) => {
              const isCompleted = task.status === 'completed'
              const isLoading = isCompletingTask === task.id
              const isUpdating = isUpdatingTask === task.id
              const isDeleting = isDeletingTask === task.id
              const energyStyle = ENERGY_BADGE_STYLES[task.energy_required]

              return (
                <div
                  key={task.id}
                  className={`group flex items-start gap-3 p-3 rounded-lg transition-colors ${
                    isCompleted ? 'bg-mint-50' : 'bg-lavender-50 hover:bg-lavender-100'
                  } ${isUpdating || isDeleting ? 'opacity-70' : ''}`}
                >
                  {/* Checkbox */}
                  <button
                    type="button"
                    onClick={() => onTaskToggle(task)}
                    disabled={isLoading || isUpdating || isDeleting}
                    className={`flex-shrink-0 w-6 h-6 rounded-md border-2 flex items-center justify-center transition-colors mt-0.5 ${
                      isCompleted
                        ? 'bg-mint-200 border-mint-300 text-mint-400'
                        : 'border-lavender-300 hover:border-coral-300'
                    } ${isLoading || isUpdating || isDeleting ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
                    aria-label={isCompleted ? 'Mark as incomplete' : 'Mark as complete'}
                  >
                    {isLoading ? (
                      <svg className="w-4 h-4 animate-spin text-coral-300" fill="none" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                    ) : isCompleted ? (
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
                  </button>

                  {/* Task content */}
                  <div className="flex-1 min-w-0">
                    <p
                      className={`font-body text-sm ${
                        isCompleted ? 'text-gray-400 line-through' : 'text-gray-700'
                      }`}
                    >
                      {task.title}
                    </p>
                    {/* Task meta: time estimate and energy */}
                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-body text-xs text-gray-400 flex items-center gap-1">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        {task.estimated_minutes} min
                      </span>
                      <span
                        className={`font-body text-xs px-2 py-0.5 rounded-full ${energyStyle.bg} ${energyStyle.text}`}
                      >
                        {energyStyle.label}
                      </span>
                    </div>
                  </div>

                  {/* Task action buttons - visible on hover */}
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* Edit button */}
                    <button
                      type="button"
                      onClick={() => onTaskEdit(task)}
                      disabled={isLoading || isUpdating || isDeleting}
                      className="flex-shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-coral-400 hover:bg-lavender-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      aria-label="Edit task"
                      title="Edit task"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                    </button>
                    {/* Delete button */}
                    <button
                      type="button"
                      onClick={() => onTaskDelete(task)}
                      disabled={isLoading || isUpdating || isDeleting}
                      className="flex-shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-coral-400 hover:bg-coral-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      aria-label="Delete task"
                      title="Delete task"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              )
            })}

            {/* Empty state if no tasks */}
            {phase.tasks.length === 0 && (
              <p className="font-body text-sm text-gray-400 text-center py-4">
                No tasks in this phase
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}


/**
 * Error state component
 */
interface ErrorStateProps {
  message: string
  onRetry?: () => void
}

function ErrorState({ message, onRetry }: ErrorStateProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="w-16 h-16 rounded-full bg-coral-100 flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-coral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
      </div>
      <h3 className="font-heading text-xl font-bold text-gray-700 mb-2">Oops!</h3>
      <p className="font-body text-gray-500 text-center max-w-sm mb-4">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="font-body text-sm px-4 py-2 bg-coral-100 text-coral-400 rounded-lg hover:bg-coral-200 transition-colors"
        >
          Try again
        </button>
      )}
    </div>
  )
}

/**
 * Not found state component
 */
function NotFoundState(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <div className="w-16 h-16 rounded-full bg-lavender-100 flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-lavender-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>
      <h3 className="font-heading text-xl font-bold text-gray-700 mb-2">Action Plan Not Found</h3>
      <p className="font-body text-gray-500 text-center max-w-sm mb-4">
        This action plan may have been deleted or you don&apos;t have access to it.
      </p>
      <Link
        to="/"
        className="font-body text-sm px-4 py-2 bg-coral-100 text-coral-400 rounded-lg hover:bg-coral-200 transition-colors"
      >
        Back to Kanban
      </Link>
    </div>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export function ActionPlanDetailPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()

  const {
    actionPlans,
    isLoading: isLoadingPlans,
    error,
    fetchActionPlans,
    completeTask,
    isCompletingTask,
    updateTask,
    isUpdatingTask,
    regenerateActionPlan,
    isRegenerating,
    addNewTask,
    deleteTaskById,
    addNewPhase,
    deletePhaseById,
    isAddingTask,
    isDeletingTask,
    isAddingPhase,
    isDeletingPhase
  } = useActionPlansStore()

  const { isLoading: isLoadingGoals, fetchGoals, getAncestors } = useGoalsStore()

  // Track which phases are expanded (default all expanded)
  const [expandedPhases, setExpandedPhases] = useState<ExpandedPhases>({})
  const [initialExpansionSet, setInitialExpansionSet] = useState(false)

  // Regeneration modal state
  const [showRegenerateModal, setShowRegenerateModal] = useState(false)

  // Task edit modal state
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [showEditModal, setShowEditModal] = useState(false)

  // Add task modal state
  const [addTaskPhaseId, setAddTaskPhaseId] = useState<string | null>(null)
  const [addTaskPhaseTitle, setAddTaskPhaseTitle] = useState('')
  const [showAddTaskModal, setShowAddTaskModal] = useState(false)

  // Add phase modal state
  const [showAddPhaseModal, setShowAddPhaseModal] = useState(false)

  // Delete task modal state
  const [deletingTask, setDeletingTask] = useState<Task | null>(null)
  const [showDeleteTaskModal, setShowDeleteTaskModal] = useState(false)

  // Delete phase modal state
  const [deletingPhase, setDeletingPhase] = useState<PhaseWithTasks | null>(null)
  const [showDeletePhaseModal, setShowDeletePhaseModal] = useState(false)

  // Fetch data on mount
  useEffect(() => {
    if (user?.id) {
      fetchActionPlans(user.id)
      fetchGoals(user.id)
    }
  }, [user?.id, fetchActionPlans, fetchGoals])

  // Find the action plan by ID or by goal_id (goals page uses goal_id in URL)
  const actionPlan: ActionPlanWithProgress | undefined = useMemo(() => {
    // First try to find by action plan ID
    const byId = actionPlans.find((p) => p.id === id)
    if (byId) return byId
    // If not found, try to find by goal_id (for navigation from goals page)
    return actionPlans.find((p) => p.goal_id === id)
  }, [actionPlans, id])

  // Set initial phase expansion state (all expanded by default)
  useEffect(() => {
    if (actionPlan && !initialExpansionSet) {
      const initialExpanded: ExpandedPhases = {}
      actionPlan.phases.forEach((phase) => {
        initialExpanded[phase.id] = true
      })
      setExpandedPhases(initialExpanded)
      setInitialExpansionSet(true)
    }
  }, [actionPlan, initialExpansionSet])

  // Get ancestors for breadcrumb
  const ancestors = useMemo(() => {
    if (!actionPlan) return []
    return getAncestors(actionPlan.goal_id)
  }, [actionPlan, getAncestors])

  // Toggle phase expansion
  const togglePhase = (phaseId: string): void => {
    setExpandedPhases((prev) => ({
      ...prev,
      [phaseId]: !prev[phaseId]
    }))
  }

  // Expand/collapse all phases
  const expandAllPhases = (): void => {
    if (!actionPlan) return
    const allExpanded: ExpandedPhases = {}
    actionPlan.phases.forEach((phase) => {
      allExpanded[phase.id] = true
    })
    setExpandedPhases(allExpanded)
  }

  const collapseAllPhases = (): void => {
    setExpandedPhases({})
  }

  // Handle task toggle
  const handleTaskToggle = async (task: Task): Promise<void> => {
    const newCompleted = task.status !== 'completed'
    try {
      await completeTask(task.id, newCompleted)
      // Fire small confetti when task is completed
      if (newCompleted) {
        fireTaskConfetti()
      }
    } catch (err) {
      console.error('Failed to toggle task:', err)
    }
  }

  // Handle regenerate button click - opens the modal
  const handleRegenerateClick = (): void => {
    setShowRegenerateModal(true)
  }

  // Handle actual regeneration after user confirms in modal
  const handleRegenerateConfirm = async (feedback: string | null): Promise<void> => {
    if (!id || !user?.id) return

    try {
      await regenerateActionPlan(id, feedback, user.id)
      setShowRegenerateModal(false)
      // Reset phase expansion state since the plan has new phases
      setInitialExpansionSet(false)
    } catch (err) {
      console.error('Failed to regenerate action plan:', err)
      // Error is set in the store, modal stays open for retry
    }
  }

  // Handle task edit button click - opens the edit modal
  const handleTaskEdit = (task: Task): void => {
    setEditingTask(task)
    setShowEditModal(true)
  }

  // Handle task save from edit modal
  const handleTaskSave = async (taskId: string, updates: TaskEditData): Promise<void> => {
    try {
      await updateTask(taskId, updates)
      setShowEditModal(false)
      setEditingTask(null)
    } catch (err) {
      console.error('Failed to update task:', err)
      // Error is set in the store, modal stays open for retry
    }
  }

  // Handle add task button click - opens the add task modal
  const handleAddTaskClick = (phaseId: string): void => {
    const phase = actionPlan?.phases.find((p) => p.id === phaseId)
    if (phase) {
      setAddTaskPhaseId(phaseId)
      setAddTaskPhaseTitle(phase.title)
      setShowAddTaskModal(true)
    }
  }

  // Handle add task save from modal
  const handleAddTaskSave = async (taskData: TaskFormData): Promise<void> => {
    if (!addTaskPhaseId) return
    try {
      await addNewTask(addTaskPhaseId, taskData)
      setShowAddTaskModal(false)
      setAddTaskPhaseId(null)
      setAddTaskPhaseTitle('')
    } catch (err) {
      console.error('Failed to add task:', err)
      // Error is set in the store, modal stays open for retry
    }
  }

  // Handle delete task button click - opens the delete task modal
  const handleDeleteTaskClick = (task: Task): void => {
    setDeletingTask(task)
    setShowDeleteTaskModal(true)
  }

  // Handle delete task confirm from modal
  const handleDeleteTaskConfirm = async (taskId: string): Promise<void> => {
    try {
      await deleteTaskById(taskId)
      setShowDeleteTaskModal(false)
      setDeletingTask(null)
    } catch (err) {
      console.error('Failed to delete task:', err)
      // Error is set in the store, modal stays open for retry
    }
  }

  // Handle add phase button click - opens the add phase modal
  const handleAddPhaseClick = (): void => {
    setShowAddPhaseModal(true)
  }

  // Handle add phase save from modal
  const handleAddPhaseSave = async (title: string): Promise<void> => {
    if (!actionPlan) return
    try {
      const savedPhase = await addNewPhase(actionPlan.id, title)
      setShowAddPhaseModal(false)
      // Expand the newly created phase
      setExpandedPhases((prev) => ({ ...prev, [savedPhase.id]: true }))
    } catch (err) {
      console.error('Failed to add phase:', err)
      // Error is set in the store, modal stays open for retry
    }
  }

  // Handle delete phase button click - opens the delete phase modal
  const handleDeletePhaseClick = (phase: PhaseWithTasks): void => {
    setDeletingPhase(phase)
    setShowDeletePhaseModal(true)
  }

  // Handle delete phase confirm from modal
  const handleDeletePhaseConfirm = async (phaseId: string): Promise<void> => {
    try {
      await deletePhaseById(phaseId)
      setShowDeletePhaseModal(false)
      setDeletingPhase(null)
    } catch (err) {
      console.error('Failed to delete phase:', err)
      // Error is set in the store, modal stays open for retry
    }
  }

  // Loading state
  const isLoading = isLoadingPlans || isLoadingGoals

  if (isLoading) {
    return (
      <div className="px-4 py-6 max-w-4xl mx-auto">
        <SkeletonCard variant="action-plan" />
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className="px-4 py-6 max-w-4xl mx-auto">
        <ErrorState message={error} onRetry={() => user?.id && fetchActionPlans(user.id)} />
      </div>
    )
  }

  // Not found state
  if (!actionPlan) {
    return (
      <div className="px-4 py-6 max-w-4xl mx-auto">
        <NotFoundState />
      </div>
    )
  }

  // Check if all phases are expanded
  const allExpanded = actionPlan.phases.length > 0 && actionPlan.phases.every((p) => expandedPhases[p.id])

  // Calculate total time remaining
  const totalMinutes = actionPlan.phases.reduce((sum, phase) => {
    return (
      sum +
      phase.tasks.reduce((taskSum, task) => {
        return taskSum + (task.status === 'completed' ? 0 : task.estimated_minutes)
      }, 0)
    )
  }, 0)

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      {/* Header with back button and regenerate */}
      <div className="flex items-center justify-between mb-6">
        <Link
          to="/"
          className="flex items-center gap-2 font-body text-sm text-gray-500 hover:text-coral-400 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Kanban
        </Link>

        <button
          onClick={handleRegenerateClick}
          disabled={isRegenerating === id}
          className="flex items-center gap-2 font-body text-sm px-4 py-2 bg-lavender-100 text-lavender-400 rounded-lg hover:bg-lavender-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Regenerate
        </button>
      </div>

      {/* Breadcrumb */}
      <div className="mb-6">
        <Breadcrumb ancestors={ancestors} currentGoal={actionPlan.goal} />
      </div>

      {/* Objective Section */}
      <section className="bg-white rounded-xl shadow-soft p-6 mb-6 border-2 border-lavender-100">
        <h2 className="font-heading text-lg font-bold text-gray-800 mb-2">Objective</h2>
        <p className="font-body text-gray-700 text-lg">{actionPlan.objective}</p>
      </section>

      {/* Done When Section */}
      <section className="bg-white rounded-xl shadow-soft p-6 mb-6 border-2 border-lavender-100">
        <h2 className="font-heading text-lg font-bold text-gray-800 mb-4">Done When</h2>
        <DoneWhenList items={actionPlan.done_when} />
      </section>

      {/* Progress Summary */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <h2 className="font-heading text-lg font-bold text-gray-800">Phases</h2>
          <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-lavender-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-coral-200 rounded-full transition-all duration-300"
                style={{ width: `${actionPlan.progress}%` }}
              />
            </div>
            <span className="font-body text-sm text-gray-500">
              {actionPlan.completedTasks}/{actionPlan.totalTasks} tasks ({actionPlan.progress}%)
            </span>
          </div>
          {totalMinutes > 0 && (
            <span className="font-body text-sm text-gray-400">
              ~{totalMinutes} min remaining
            </span>
          )}
        </div>

        {/* Expand/collapse all button */}
        <button
          onClick={allExpanded ? collapseAllPhases : expandAllPhases}
          className="font-body text-xs px-3 py-1.5 text-gray-500 hover:text-coral-400 hover:bg-lavender-50 rounded-lg transition-colors"
        >
          {allExpanded ? 'Collapse All' : 'Expand All'}
        </button>
      </div>

      {/* Phases Accordion */}
      <div className="space-y-3">
        {actionPlan.phases.map((phase) => (
          <PhaseAccordion
            key={phase.id}
            phase={phase}
            isExpanded={expandedPhases[phase.id] || false}
            onToggle={() => togglePhase(phase.id)}
            onTaskToggle={handleTaskToggle}
            onTaskEdit={handleTaskEdit}
            onTaskDelete={handleDeleteTaskClick}
            onAddTask={handleAddTaskClick}
            onDeletePhase={handleDeletePhaseClick}
            isCompletingTask={isCompletingTask}
            isUpdatingTask={isUpdatingTask}
            isDeletingTask={isDeletingTask}
            isDeletingPhase={isDeletingPhase}
          />
        ))}

        {/* Empty state if no phases */}
        {actionPlan.phases.length === 0 && (
          <div className="bg-white rounded-xl shadow-soft p-8 text-center border-2 border-lavender-100">
            <div className="w-12 h-12 rounded-full bg-lavender-100 flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-lavender-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
            </div>
            <p className="font-body text-gray-400 mb-4">No phases in this action plan</p>
            <button
              onClick={handleAddPhaseClick}
              disabled={isAddingPhase === actionPlan.id}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-body font-medium text-white bg-coral-300 hover:bg-coral-400 transition-colors disabled:opacity-50"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add First Phase
            </button>
          </div>
        )}

        {/* Add Phase button - shown when there are phases */}
        {actionPlan.phases.length > 0 && (
          <button
            onClick={handleAddPhaseClick}
            disabled={isAddingPhase === actionPlan.id}
            className="w-full py-3 border-2 border-dashed border-lavender-200 rounded-xl text-lavender-400 hover:border-coral-300 hover:text-coral-400 hover:bg-coral-50/30 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-body font-medium"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Phase
          </button>
        )}
      </div>

      {/* Regenerate Modal */}
      <RegenerateActionPlanModal
        isOpen={showRegenerateModal}
        onClose={() => setShowRegenerateModal(false)}
        onConfirm={handleRegenerateConfirm}
        isLoading={isRegenerating === id}
        goalTitle={actionPlan.goal.title}
      />

      {/* Task Edit Modal */}
      <TaskEditModal
        task={editingTask}
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false)
          setEditingTask(null)
        }}
        onSave={handleTaskSave}
        isLoading={isUpdatingTask === editingTask?.id}
      />

      {/* Add Task Modal */}
      <AddTaskModal
        isOpen={showAddTaskModal}
        onClose={() => {
          setShowAddTaskModal(false)
          setAddTaskPhaseId(null)
          setAddTaskPhaseTitle('')
        }}
        onSave={handleAddTaskSave}
        isLoading={isAddingTask === addTaskPhaseId}
        phaseTitle={addTaskPhaseTitle}
      />

      {/* Add Phase Modal */}
      <AddPhaseModal
        isOpen={showAddPhaseModal}
        onClose={() => setShowAddPhaseModal(false)}
        onSave={handleAddPhaseSave}
        isLoading={isAddingPhase === actionPlan.id}
        actionPlanObjective={actionPlan.objective}
      />

      {/* Delete Task Modal */}
      <DeleteTaskModal
        task={deletingTask}
        isOpen={showDeleteTaskModal}
        onClose={() => {
          setShowDeleteTaskModal(false)
          setDeletingTask(null)
        }}
        onConfirm={handleDeleteTaskConfirm}
        isLoading={isDeletingTask === deletingTask?.id}
      />

      {/* Delete Phase Modal */}
      <DeletePhaseModal
        phase={deletingPhase}
        isOpen={showDeletePhaseModal}
        onClose={() => {
          setShowDeletePhaseModal(false)
          setDeletingPhase(null)
        }}
        onConfirm={handleDeletePhaseConfirm}
        isLoading={isDeletingPhase === deletingPhase?.id}
      />
    </div>
  )
}

export default ActionPlanDetailPage
