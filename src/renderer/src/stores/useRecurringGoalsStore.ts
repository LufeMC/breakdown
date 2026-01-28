/**
 * Zustand Store for Recurring Goals
 *
 * Manages recurring goal templates and instance generation:
 * - CRUD operations for recurring goal templates
 * - Instance generation (cloning goal + action plan + phases + tasks)
 * - Checking which templates need instances for today
 */

import { create } from 'zustand'
import { supabase } from '@renderer/lib/supabase'
import type {
  RecurringGoalTemplate,
  RecurringGoalTemplateInsert,
  RecurringGoalTemplateUpdate,
  RecurrenceType,
  Goal,
  GoalInsert,
  ActionPlan,
  ActionPlanInsert,
  Phase,
  PhaseInsert,
  Task,
  TaskInsert
} from '@renderer/types/database'
import { useGoalsStore } from './useGoalsStore'
import { useActionPlansStore } from './useActionPlansStore'

// ============================================================================
// Types
// ============================================================================

/**
 * Day of week constants (ISO 8601: 1=Monday, 7=Sunday)
 */
export const DAYS_OF_WEEK = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
  Sunday: 7
} as const

export const DAY_LABELS: Record<number, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
  7: 'Sun'
}

/**
 * Recurring goals store state
 */
export interface RecurringGoalsState {
  // Data
  templates: RecurringGoalTemplate[]
  templatesById: Record<string, RecurringGoalTemplate>

  // Loading states
  isLoading: boolean
  isCreating: boolean
  isUpdating: string | null
  isDeleting: string | null
  isGeneratingInstances: boolean

  // Error state
  error: string | null

  // Actions
  fetchTemplates: (userId: string) => Promise<void>
  createTemplate: (template: RecurringGoalTemplateInsert) => Promise<RecurringGoalTemplate>
  updateTemplate: (id: string, updates: RecurringGoalTemplateUpdate) => Promise<void>
  deleteTemplate: (id: string) => Promise<void>
  updateTemplateBreakdownStatus: (
    id: string,
    status: RecurringGoalTemplate['breakdown_status'],
    templateGoalId?: string
  ) => Promise<void>
  generateTodayInstances: (userId: string) => Promise<Goal[]>
  clearError: () => void
  reset: () => void

  // Computed helpers
  getTemplateById: (id: string) => RecurringGoalTemplate | undefined
  getActiveTemplates: () => RecurringGoalTemplate[]
  getTemplatesDueToday: () => RecurringGoalTemplate[]
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Build a map of templates by ID for quick lookup
 */
function buildTemplatesById(
  templates: RecurringGoalTemplate[]
): Record<string, RecurringGoalTemplate> {
  return templates.reduce(
    (acc, template) => {
      acc[template.id] = template
      return acc
    },
    {} as Record<string, RecurringGoalTemplate>
  )
}

/**
 * Get today's date as YYYY-MM-DD string in local timezone
 */
function getTodayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Get the day of week (1=Monday, 7=Sunday) for a date
 */
function getDayOfWeek(date: Date): number {
  const day = date.getDay()
  // Convert from JS (0=Sunday) to ISO (1=Monday, 7=Sunday)
  return day === 0 ? 7 : day
}

/**
 * Get the day of month (1-31) for a date
 */
function getDayOfMonth(date: Date): number {
  return date.getDate()
}

/**
 * Check if a template is due today based on its recurrence pattern
 */
function isTemplateDueToday(template: RecurringGoalTemplate): boolean {
  if (!template.is_active) return false
  if (template.breakdown_status !== 'ready') return false

  const today = new Date()
  const todayStr = getTodayDateString()

  // Check if already generated today
  if (template.last_instance_date === todayStr) {
    return false
  }

  switch (template.recurrence_type) {
    case 'daily':
      return true

    case 'weekly': {
      const dayOfWeek = getDayOfWeek(today)
      return template.days_of_week?.includes(dayOfWeek) ?? false
    }

    case 'monthly': {
      const dayOfMonth = getDayOfMonth(today)
      return template.days_of_month?.includes(dayOfMonth) ?? false
    }

    default:
      return false
  }
}

/**
 * Format recurrence pattern as human-readable string
 */
export function formatRecurrencePattern(template: RecurringGoalTemplate): string {
  switch (template.recurrence_type) {
    case 'daily':
      return 'Every day'

    case 'weekly': {
      if (!template.days_of_week || template.days_of_week.length === 0) {
        return 'Weekly'
      }
      if (template.days_of_week.length === 7) {
        return 'Every day'
      }
      const dayNames = template.days_of_week
        .sort((a, b) => a - b)
        .map((d) => DAY_LABELS[d])
        .join(', ')
      return `Every ${dayNames}`
    }

    case 'monthly': {
      if (!template.days_of_month || template.days_of_month.length === 0) {
        return 'Monthly'
      }
      const ordinals = template.days_of_month
        .sort((a, b) => a - b)
        .map((d) => getOrdinal(d))
        .join(', ')
      return `Monthly on the ${ordinals}`
    }

    default:
      return 'Unknown'
  }
}

/**
 * Get ordinal suffix for a number (1st, 2nd, 3rd, etc.)
 */
function getOrdinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

// ============================================================================
// Store
// ============================================================================

export const useRecurringGoalsStore = create<RecurringGoalsState>((set, get) => ({
  // Initial state
  templates: [],
  templatesById: {},
  isLoading: false,
  isCreating: false,
  isUpdating: null,
  isDeleting: null,
  isGeneratingInstances: false,
  error: null,

  // ============================================================================
  // Fetch Actions
  // ============================================================================

  /**
   * Fetch all recurring goal templates for a user
   */
  fetchTemplates: async (userId: string) => {
    set({ isLoading: true, error: null })

    try {
      const { data, error } = await supabase
        .from('recurring_goal_templates')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })

      if (error) {
        throw new Error(`Failed to fetch recurring templates: ${error.message}`)
      }

      const templates = (data as RecurringGoalTemplate[]) || []
      const templatesById = buildTemplatesById(templates)

      set({
        templates,
        templatesById,
        isLoading: false,
        error: null
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch templates'
      set({
        isLoading: false,
        error: message
      })
    }
  },

  // ============================================================================
  // Create Action
  // ============================================================================

  /**
   * Create a new recurring goal template
   */
  createTemplate: async (template: RecurringGoalTemplateInsert) => {
    set({ isCreating: true, error: null })

    try {
      const { data, error } = await supabase
        .from('recurring_goal_templates')
        .insert(template)
        .select()
        .single()

      if (error) {
        throw new Error(`Failed to create template: ${error.message}`)
      }

      if (!data) {
        throw new Error('Template was not returned after creation')
      }

      const createdTemplate = data as RecurringGoalTemplate

      set((state) => ({
        templates: [createdTemplate, ...state.templates],
        templatesById: { ...state.templatesById, [createdTemplate.id]: createdTemplate },
        isCreating: false,
        error: null
      }))

      return createdTemplate
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create template'
      set({
        isCreating: false,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Update Action
  // ============================================================================

  /**
   * Update an existing recurring goal template
   */
  updateTemplate: async (id: string, updates: RecurringGoalTemplateUpdate) => {
    set({ isUpdating: id, error: null })

    try {
      const { data, error } = await supabase
        .from('recurring_goal_templates')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) {
        throw new Error(`Failed to update template: ${error.message}`)
      }

      if (!data) {
        throw new Error('Template was not returned after update')
      }

      const updatedTemplate = data as RecurringGoalTemplate

      set((state) => ({
        templates: state.templates.map((t) => (t.id === id ? updatedTemplate : t)),
        templatesById: { ...state.templatesById, [id]: updatedTemplate },
        isUpdating: null,
        error: null
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update template'
      set({
        isUpdating: null,
        error: message
      })
      throw error
    }
  },

  /**
   * Update template breakdown status (and optionally template_goal_id)
   */
  updateTemplateBreakdownStatus: async (
    id: string,
    status: RecurringGoalTemplate['breakdown_status'],
    templateGoalId?: string
  ) => {
    const updates: RecurringGoalTemplateUpdate = { breakdown_status: status }
    if (templateGoalId !== undefined) {
      updates.template_goal_id = templateGoalId
    }

    try {
      const { data, error } = await supabase
        .from('recurring_goal_templates')
        .update(updates)
        .eq('id', id)
        .select()
        .single()

      if (error) {
        throw new Error(`Failed to update breakdown status: ${error.message}`)
      }

      if (data) {
        const updatedTemplate = data as RecurringGoalTemplate
        set((state) => ({
          templates: state.templates.map((t) => (t.id === id ? updatedTemplate : t)),
          templatesById: { ...state.templatesById, [id]: updatedTemplate }
        }))
      }
    } catch (error) {
      console.error('Failed to update template breakdown status:', error)
      throw error
    }
  },

  // ============================================================================
  // Delete Action
  // ============================================================================

  /**
   * Delete a recurring goal template
   */
  deleteTemplate: async (id: string) => {
    set({ isDeleting: id, error: null })

    try {
      // First, get the template to check if it has a template_goal_id
      const template = get().templatesById[id]

      // Delete the template goal if it exists (cascade will handle action plan)
      if (template?.template_goal_id) {
        await supabase.from('goals').delete().eq('id', template.template_goal_id)
      }

      // Delete the template
      const { error } = await supabase.from('recurring_goal_templates').delete().eq('id', id)

      if (error) {
        throw new Error(`Failed to delete template: ${error.message}`)
      }

      set((state) => {
        const { [id]: _, ...filteredById } = state.templatesById
        return {
          templates: state.templates.filter((t) => t.id !== id),
          templatesById: filteredById,
          isDeleting: null,
          error: null
        }
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete template'
      set({
        isDeleting: null,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Instance Generation
  // ============================================================================

  /**
   * Generate today's instances for all templates that are due
   *
   * This function:
   * 1. Checks which templates are due today
   * 2. For each due template, clones the goal + action plan + phases + tasks
   * 3. Updates last_instance_date on the template
   *
   * @returns Array of created goal instances
   */
  generateTodayInstances: async (userId: string) => {
    const state = get()

    // Get templates due today
    const dueTemplates = state.templates.filter(isTemplateDueToday)

    if (dueTemplates.length === 0) {
      return []
    }

    set({ isGeneratingInstances: true, error: null })

    const createdGoals: Goal[] = []
    const todayStr = getTodayDateString()

    try {
      for (const template of dueTemplates) {
        try {
          const goal = await generateInstanceFromTemplate(template, userId, todayStr)
          if (goal) {
            createdGoals.push(goal)

            // Update last_instance_date on the template
            await supabase
              .from('recurring_goal_templates')
              .update({ last_instance_date: todayStr })
              .eq('id', template.id)

            // Update local state
            set((s) => ({
              templates: s.templates.map((t) =>
                t.id === template.id ? { ...t, last_instance_date: todayStr } : t
              ),
              templatesById: {
                ...s.templatesById,
                [template.id]: { ...s.templatesById[template.id], last_instance_date: todayStr }
              }
            }))
          }
        } catch (err) {
          console.error(`Failed to generate instance for template ${template.id}:`, err)
          // Continue with other templates
        }
      }

      set({ isGeneratingInstances: false })
      return createdGoals
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate instances'
      set({
        isGeneratingInstances: false,
        error: message
      })
      return createdGoals
    }
  },

  // ============================================================================
  // Utility Actions
  // ============================================================================

  clearError: () => {
    set({ error: null })
  },

  reset: () => {
    set({
      templates: [],
      templatesById: {},
      isLoading: false,
      isCreating: false,
      isUpdating: null,
      isDeleting: null,
      isGeneratingInstances: false,
      error: null
    })
  },

  // ============================================================================
  // Computed Helpers
  // ============================================================================

  getTemplateById: (id: string) => {
    return get().templatesById[id]
  },

  getActiveTemplates: () => {
    return get().templates.filter((t) => t.is_active)
  },

  getTemplatesDueToday: () => {
    return get().templates.filter(isTemplateDueToday)
  }
}))

// ============================================================================
// Instance Generation Helper
// ============================================================================

/**
 * Generate a goal instance from a recurring template
 *
 * Clones the template goal, action plan, phases, and tasks.
 */
async function generateInstanceFromTemplate(
  template: RecurringGoalTemplate,
  userId: string,
  instanceDate: string
): Promise<Goal | null> {
  if (!template.template_goal_id) {
    console.error(`Template ${template.id} has no template_goal_id`)
    return null
  }

  // 1. Fetch the template goal
  const { data: templateGoal, error: goalError } = await supabase
    .from('goals')
    .select('*')
    .eq('id', template.template_goal_id)
    .single()

  if (goalError || !templateGoal) {
    console.error(`Failed to fetch template goal: ${goalError?.message}`)
    return null
  }

  // 2. Fetch the template action plan with phases and tasks
  const { data: templateActionPlan, error: planError } = await supabase
    .from('action_plans')
    .select('*')
    .eq('goal_id', template.template_goal_id)
    .single()

  if (planError || !templateActionPlan) {
    console.error(`Failed to fetch template action plan: ${planError?.message}`)
    return null
  }

  // 3. Fetch phases for the action plan
  const { data: templatePhases, error: phasesError } = await supabase
    .from('phases')
    .select('*')
    .eq('action_plan_id', templateActionPlan.id)
    .order('sort_order', { ascending: true })

  if (phasesError) {
    console.error(`Failed to fetch template phases: ${phasesError.message}`)
    return null
  }

  // 4. Fetch tasks for all phases
  const phaseIds = (templatePhases as Phase[]).map((p) => p.id)
  let templateTasks: Task[] = []

  if (phaseIds.length > 0) {
    const { data: tasksData, error: tasksError } = await supabase
      .from('tasks')
      .select('*')
      .in('phase_id', phaseIds)
      .order('sort_order', { ascending: true })

    if (tasksError) {
      console.error(`Failed to fetch template tasks: ${tasksError.message}`)
      return null
    }

    templateTasks = (tasksData as Task[]) || []
  }

  // 5. Create the goal instance
  const goalInsert: GoalInsert = {
    user_id: userId,
    parent_goal_id: null,
    title: (templateGoal as Goal).title,
    horizon: 'daily',
    deadline: instanceDate, // Set deadline to today
    confidence_level: null,
    context: template.context,
    status: 'active',
    breakdown_status: 'ready',
    is_ai_generated: true,
    recurring_template_id: template.id,
    instance_date: instanceDate
  }

  const { data: createdGoal, error: createGoalError } = await supabase
    .from('goals')
    .insert(goalInsert)
    .select()
    .single()

  if (createGoalError || !createdGoal) {
    console.error(`Failed to create goal instance: ${createGoalError?.message}`)
    return null
  }

  const goalInstance = createdGoal as Goal

  // 6. Create the action plan instance
  const actionPlanInsert: ActionPlanInsert = {
    goal_id: goalInstance.id,
    objective: (templateActionPlan as ActionPlan).objective,
    done_when: (templateActionPlan as ActionPlan).done_when,
    constraints: (templateActionPlan as ActionPlan).constraints,
    risks: (templateActionPlan as ActionPlan).risks,
    kanban_status: 'todo',
    kanban_color: (templateActionPlan as ActionPlan).kanban_color,
    ai_context: { recurring_template_id: template.id }
  }

  const { data: createdPlan, error: createPlanError } = await supabase
    .from('action_plans')
    .insert(actionPlanInsert)
    .select()
    .single()

  if (createPlanError || !createdPlan) {
    // Rollback: delete the goal
    await supabase.from('goals').delete().eq('id', goalInstance.id)
    console.error(`Failed to create action plan instance: ${createPlanError?.message}`)
    return null
  }

  const planInstance = createdPlan as ActionPlan

  // 7. Create phases
  const phaseInserts: PhaseInsert[] = (templatePhases as Phase[]).map((phase) => ({
    action_plan_id: planInstance.id,
    title: phase.title,
    sort_order: phase.sort_order,
    status: 'pending' as const
  }))

  if (phaseInserts.length > 0) {
    const { data: createdPhases, error: createPhasesError } = await supabase
      .from('phases')
      .insert(phaseInserts)
      .select()

    if (createPhasesError || !createdPhases) {
      // Rollback
      await supabase.from('goals').delete().eq('id', goalInstance.id)
      console.error(`Failed to create phases: ${createPhasesError?.message}`)
      return null
    }

    const phaseInstances = createdPhases as Phase[]

    // 8. Create tasks for each phase
    // Map old phase IDs to new phase IDs
    const phaseIdMap: Record<string, string> = {}
    ;(templatePhases as Phase[]).forEach((oldPhase, index) => {
      phaseIdMap[oldPhase.id] = phaseInstances[index].id
    })

    const taskInserts: TaskInsert[] = templateTasks.map((task) => ({
      phase_id: phaseIdMap[task.phase_id],
      title: task.title,
      estimated_minutes: task.estimated_minutes,
      energy_required: task.energy_required,
      status: 'pending' as const,
      kanban_status: 'todo' as const,
      sort_order: task.sort_order,
      due_date: instanceDate // Set due date to today
    }))

    if (taskInserts.length > 0) {
      const { error: createTasksError } = await supabase.from('tasks').insert(taskInserts)

      if (createTasksError) {
        // Rollback
        await supabase.from('goals').delete().eq('id', goalInstance.id)
        console.error(`Failed to create tasks: ${createTasksError.message}`)
        return null
      }
    }
  }

  // 9. Update the goals store and action plans store
  useGoalsStore.getState().addGoal(goalInstance)
  
  // Refresh action plans to include the new one
  const { fetchActionPlans } = useActionPlansStore.getState()
  fetchActionPlans(userId)

  return goalInstance
}

export default useRecurringGoalsStore
