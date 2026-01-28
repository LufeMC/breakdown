/**
 * Zustand Store for Daily State
 *
 * Manages the user's daily state including energy level.
 * Used for daily recommendations and energy-based task filtering.
 */

import { create } from 'zustand'
import { supabase } from '@renderer/lib/supabase'
import type { DailyState, DailyStateInsert, EnergyLevel } from '@renderer/types/database'

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get today's date in YYYY-MM-DD format (local timezone)
 */
function getTodayDate(): string {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// ============================================================================
// Types
// ============================================================================

/**
 * Daily state store state
 */
export interface DailyStateStoreState {
  // Data
  todayState: DailyState | null
  energyLevel: EnergyLevel | null

  // Loading states
  isLoading: boolean
  isSaving: boolean

  // Error state
  error: string | null

  // Actions
  fetchTodayState: (userId: string) => Promise<DailyState | null>
  setEnergyLevel: (userId: string, level: EnergyLevel) => Promise<void>
  clearError: () => void
  reset: () => void
}

// ============================================================================
// Store
// ============================================================================

/**
 * Zustand store for managing daily state
 *
 * @example
 * ```tsx
 * const { energyLevel, setEnergyLevel, fetchTodayState } = useDailyStateStore()
 *
 * // Fetch today's state on mount
 * useEffect(() => {
 *   fetchTodayState(userId)
 * }, [userId, fetchTodayState])
 *
 * // Set energy level
 * const handleSetEnergy = async (level: EnergyLevel) => {
 *   await setEnergyLevel(userId, level)
 * }
 * ```
 */
export const useDailyStateStore = create<DailyStateStoreState>((set, get) => ({
  // Initial state
  todayState: null,
  energyLevel: null,
  isLoading: false,
  isSaving: false,
  error: null,

  // ============================================================================
  // Fetch Actions
  // ============================================================================

  /**
   * Fetch today's daily state for the user
   * Returns the state if exists, null otherwise
   */
  fetchTodayState: async (userId: string) => {
    set({ isLoading: true, error: null })

    try {
      const today = getTodayDate()

      const { data, error } = await supabase
        .from('daily_states')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle()

      if (error) {
        throw new Error(`Failed to fetch today's state: ${error.message}`)
      }

      const dailyState = data as DailyState | null

      set({
        todayState: dailyState,
        energyLevel: dailyState?.energy_level || null,
        isLoading: false,
        error: null
      })

      return dailyState
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch daily state'
      set({
        isLoading: false,
        error: message
      })
      return null
    }
  },

  // ============================================================================
  // Update Actions
  // ============================================================================

  /**
   * Set the energy level for today
   * Creates a new record if none exists, otherwise updates existing
   */
  setEnergyLevel: async (userId: string, level: EnergyLevel) => {
    set({ isSaving: true, error: null })

    try {
      const today = getTodayDate()
      const currentState = get().todayState

      if (currentState) {
        // Update existing record
        const { data, error } = await supabase
          .from('daily_states')
          .update({ energy_level: level })
          .eq('id', currentState.id)
          .select()
          .single()

        if (error) {
          throw new Error(`Failed to update energy level: ${error.message}`)
        }

        const updatedState = data as DailyState

        set({
          todayState: updatedState,
          energyLevel: level,
          isSaving: false,
          error: null
        })
      } else {
        // Create new record
        const insert: DailyStateInsert = {
          user_id: userId,
          date: today,
          energy_level: level
        }

        const { data, error } = await supabase
          .from('daily_states')
          .insert(insert)
          .select()
          .single()

        if (error) {
          throw new Error(`Failed to save energy level: ${error.message}`)
        }

        const newState = data as DailyState

        set({
          todayState: newState,
          energyLevel: level,
          isSaving: false,
          error: null
        })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save energy level'
      set({
        isSaving: false,
        error: message
      })
      throw error
    }
  },

  // ============================================================================
  // Utility Actions
  // ============================================================================

  /**
   * Clear the error state
   */
  clearError: () => {
    set({ error: null })
  },

  /**
   * Reset the store to initial state
   */
  reset: () => {
    set({
      todayState: null,
      energyLevel: null,
      isLoading: false,
      isSaving: false,
      error: null
    })
  }
}))

export default useDailyStateStore
