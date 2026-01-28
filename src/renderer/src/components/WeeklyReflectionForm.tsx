/**
 * Weekly Reflection Form Component
 *
 * A form for saving weekly reflections with:
 * - Free-text 'My Reflection' textarea
 * - Optional fields: Biggest win, Biggest blocker, Next week's focus
 * - Save button with loading state
 * - Loads existing reflection if already saved for the week
 */

import { useState, useEffect, useCallback } from 'react'
import { supabase } from '@renderer/lib/supabase'
import type { Reflection, ReflectionInsert, ReflectionUpdate } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface WeeklyReflectionFormProps {
  /** User ID for the reflection */
  userId: string
  /** The Monday date of the week (YYYY-MM-DD format) */
  weekStart: string
  /** Callback when reflection is saved successfully */
  onSave?: (reflection: Reflection) => void
}

interface ReflectionFormData {
  summary: string
  biggest_win: string
  biggest_blocker: string
  next_week_focus: string
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Format a date string for display
 */
function formatWeekDisplay(weekStart: string): string {
  const date = new Date(weekStart + 'T00:00:00')
  const endDate = new Date(date)
  endDate.setDate(endDate.getDate() + 6)

  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  const startStr = date.toLocaleDateString('en-US', options)
  const endStr = endDate.toLocaleDateString('en-US', options)

  return `${startStr} - ${endStr}`
}

// ============================================================================
// Component
// ============================================================================

export function WeeklyReflectionForm({
  userId,
  weekStart,
  onSave
}: WeeklyReflectionFormProps): React.JSX.Element {
  // State
  const [existingReflection, setExistingReflection] = useState<Reflection | null>(null)
  const [formData, setFormData] = useState<ReflectionFormData>({
    summary: '',
    biggest_win: '',
    biggest_blocker: '',
    next_week_focus: ''
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Load existing reflection for this week
  useEffect(() => {
    async function loadReflection(): Promise<void> {
      setIsLoading(true)
      setError(null)

      try {
        const { data, error: fetchError } = await supabase
          .from('reflections')
          .select('*')
          .eq('user_id', userId)
          .eq('week_start', weekStart)
          .maybeSingle()

        if (fetchError) {
          throw fetchError
        }

        if (data) {
          setExistingReflection(data as Reflection)
          setFormData({
            summary: data.summary || '',
            biggest_win: data.biggest_win || '',
            biggest_blocker: data.biggest_blocker || '',
            next_week_focus: data.next_week_focus || ''
          })
        } else {
          // Reset form for new week
          setExistingReflection(null)
          setFormData({
            summary: '',
            biggest_win: '',
            biggest_blocker: '',
            next_week_focus: ''
          })
        }
      } catch (err) {
        console.error('Failed to load reflection:', err)
        setError('Failed to load existing reflection')
      } finally {
        setIsLoading(false)
      }
    }

    loadReflection()
  }, [userId, weekStart])

  // Handle form field changes
  const handleChange = useCallback(
    (field: keyof ReflectionFormData) =>
      (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
        setFormData((prev) => ({
          ...prev,
          [field]: e.target.value
        }))
        // Clear messages on edit
        setError(null)
        setSuccessMessage(null)
      },
    []
  )

  // Handle save
  const handleSave = useCallback(async (): Promise<void> => {
    setIsSaving(true)
    setError(null)
    setSuccessMessage(null)

    try {
      if (existingReflection) {
        // Update existing reflection
        const updateData: ReflectionUpdate = {
          summary: formData.summary || null,
          biggest_win: formData.biggest_win || null,
          biggest_blocker: formData.biggest_blocker || null,
          next_week_focus: formData.next_week_focus || null,
          updated_at: new Date().toISOString()
        }

        const { data, error: updateError } = await supabase
          .from('reflections')
          .update(updateData)
          .eq('id', existingReflection.id)
          .select()
          .single()

        if (updateError) {
          throw updateError
        }

        setExistingReflection(data as Reflection)
        setSuccessMessage('Reflection updated!')
        onSave?.(data as Reflection)
      } else {
        // Insert new reflection
        const insertData: ReflectionInsert = {
          user_id: userId,
          week_start: weekStart,
          summary: formData.summary || null,
          biggest_win: formData.biggest_win || null,
          biggest_blocker: formData.biggest_blocker || null,
          next_week_focus: formData.next_week_focus || null,
          ai_insights: null
        }

        const { data, error: insertError } = await supabase
          .from('reflections')
          .insert(insertData)
          .select()
          .single()

        if (insertError) {
          throw insertError
        }

        setExistingReflection(data as Reflection)
        setSuccessMessage('Reflection saved!')
        onSave?.(data as Reflection)
      }
    } catch (err) {
      console.error('Failed to save reflection:', err)
      setError('Failed to save reflection. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }, [existingReflection, formData, userId, weekStart, onSave])

  // Check if form has any content
  const hasContent =
    formData.summary.trim() ||
    formData.biggest_win.trim() ||
    formData.biggest_blocker.trim() ||
    formData.next_week_focus.trim()

  // Check if there are unsaved changes
  const hasChanges =
    existingReflection === null
      ? hasContent
      : formData.summary !== (existingReflection.summary || '') ||
        formData.biggest_win !== (existingReflection.biggest_win || '') ||
        formData.biggest_blocker !== (existingReflection.biggest_blocker || '') ||
        formData.next_week_focus !== (existingReflection.next_week_focus || '')

  // Loading state
  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-soft p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-lavender-100 rounded-lg w-1/3 mb-4" />
          <div className="space-y-4">
            <div className="h-24 bg-lavender-50 rounded-lg" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="h-20 bg-lavender-50 rounded-lg" />
              <div className="h-20 bg-lavender-50 rounded-lg" />
              <div className="h-20 bg-lavender-50 rounded-lg" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl shadow-soft p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading text-lg font-bold text-lavender-400 flex items-center gap-2">
          <span className="text-xl">📝</span>
          My Reflection
        </h3>
        <span className="text-sm text-lavender-300">
          Week of {formatWeekDisplay(weekStart)}
        </span>
      </div>

      {/* Main reflection textarea */}
      <div className="mb-4">
        <label htmlFor="reflection-summary" className="sr-only">
          My Reflection
        </label>
        <textarea
          id="reflection-summary"
          value={formData.summary}
          onChange={handleChange('summary')}
          placeholder="How did this week go? What are you proud of? What did you learn?"
          rows={4}
          className="w-full px-4 py-3 rounded-lg border-2 border-lavender-100 focus:border-lavender-200 focus:outline-none focus:ring-2 focus:ring-lavender-100 transition-colors resize-none font-body text-lavender-400 placeholder:text-lavender-200"
        />
      </div>

      {/* Optional fields */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
        {/* Biggest Win */}
        <div>
          <label
            htmlFor="reflection-win"
            className="block text-sm font-medium text-lavender-400 mb-1"
          >
            <span className="mr-1">🏆</span>
            Biggest Win
          </label>
          <textarea
            id="reflection-win"
            value={formData.biggest_win}
            onChange={handleChange('biggest_win')}
            placeholder="What was your highlight?"
            rows={3}
            className="w-full px-3 py-2 rounded-lg border-2 border-mint-100 focus:border-mint-200 focus:outline-none focus:ring-2 focus:ring-mint-100 transition-colors resize-none font-body text-sm text-lavender-400 placeholder:text-lavender-200"
          />
        </div>

        {/* Biggest Blocker */}
        <div>
          <label
            htmlFor="reflection-blocker"
            className="block text-sm font-medium text-lavender-400 mb-1"
          >
            <span className="mr-1">🚧</span>
            Biggest Blocker
          </label>
          <textarea
            id="reflection-blocker"
            value={formData.biggest_blocker}
            onChange={handleChange('biggest_blocker')}
            placeholder="What held you back?"
            rows={3}
            className="w-full px-3 py-2 rounded-lg border-2 border-peach-100 focus:border-peach-200 focus:outline-none focus:ring-2 focus:ring-peach-100 transition-colors resize-none font-body text-sm text-lavender-400 placeholder:text-lavender-200"
          />
        </div>

        {/* Next Week's Focus */}
        <div>
          <label
            htmlFor="reflection-focus"
            className="block text-sm font-medium text-lavender-400 mb-1"
          >
            <span className="mr-1">🎯</span>
            Next Week&apos;s Focus
          </label>
          <textarea
            id="reflection-focus"
            value={formData.next_week_focus}
            onChange={handleChange('next_week_focus')}
            placeholder="What's your priority?"
            rows={3}
            className="w-full px-3 py-2 rounded-lg border-2 border-sky-100 focus:border-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-100 transition-colors resize-none font-body text-sm text-lavender-400 placeholder:text-lavender-200"
          />
        </div>
      </div>

      {/* Footer with status and save button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* Error message */}
          {error && (
            <p className="text-sm text-coral-300 flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              {error}
            </p>
          )}

          {/* Success message */}
          {successMessage && (
            <p className="text-sm text-mint-300 flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              {successMessage}
            </p>
          )}

          {/* Unsaved changes indicator */}
          {hasChanges && !successMessage && !error && (
            <p className="text-sm text-lavender-300 italic">Unsaved changes</p>
          )}
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving || !hasChanges}
          className={`px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 ${
            isSaving || !hasChanges
              ? 'bg-lavender-100 text-lavender-300 cursor-not-allowed'
              : 'bg-coral-200 text-white hover:bg-coral-300 shadow-soft hover:shadow-soft-md'
          }`}
        >
          {isSaving ? (
            <>
              <svg
                className="w-4 h-4 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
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
              Saving...
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              {existingReflection ? 'Update' : 'Save'}
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default WeeklyReflectionForm
