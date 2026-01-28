/**
 * useActionPlansRealtime Hook
 *
 * Sets up Supabase real-time subscriptions to listen for changes to
 * action plans, phases, and tasks. When changes are detected, it
 * triggers a refetch to update the UI live.
 *
 * Usage:
 * ```tsx
 * const { user } = useAuth()
 * useActionPlansRealtime(user?.id)
 * ```
 */

import { useEffect, useRef, useCallback } from 'react'
import { supabase } from '@renderer/lib/supabase'
import { useActionPlansStore } from '@renderer/stores'
import type { RealtimeChannel } from '@supabase/supabase-js'

// Debounce time in milliseconds to batch rapid changes
const DEBOUNCE_MS = 500

/**
 * Hook to enable real-time updates for action plans.
 * Subscribes to changes in action_plans, phases, and tasks tables.
 *
 * @param userId - The user ID to subscribe for. If null/undefined, no subscription is created.
 */
export function useActionPlansRealtime(userId: string | null | undefined): void {
  const { fetchActionPlans } = useActionPlansStore()
  const channelRef = useRef<RealtimeChannel | null>(null)
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Debounced refetch to avoid hammering the API on rapid changes
  const debouncedRefetch = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }

    debounceTimerRef.current = setTimeout(() => {
      if (userId) {
        fetchActionPlans(userId)
      }
    }, DEBOUNCE_MS)
  }, [userId, fetchActionPlans])

  useEffect(() => {
    if (!userId) {
      return
    }

    // Create a unique channel name for this user's subscriptions
    const channelName = `action-plans-realtime:${userId}`

    // Set up the real-time channel with subscriptions to all relevant tables
    const channel = supabase
      .channel(channelName)
      // Listen to action_plans changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'action_plans'
        },
        (payload) => {
          console.debug('[Realtime] action_plans change:', payload.eventType)
          debouncedRefetch()
        }
      )
      // Listen to phases changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'phases'
        },
        (payload) => {
          console.debug('[Realtime] phases change:', payload.eventType)
          debouncedRefetch()
        }
      )
      // Listen to tasks changes
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tasks'
        },
        (payload) => {
          console.debug('[Realtime] tasks change:', payload.eventType)
          debouncedRefetch()
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.debug('[Realtime] Subscribed to action plans channel')
        } else if (status === 'CHANNEL_ERROR') {
          console.error('[Realtime] Failed to subscribe to action plans channel')
        }
      })

    channelRef.current = channel

    // Cleanup function
    return () => {
      // Clear any pending debounce timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current)
        debounceTimerRef.current = null
      }

      // Unsubscribe from the channel
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current)
        channelRef.current = null
        console.debug('[Realtime] Unsubscribed from action plans channel')
      }
    }
  }, [userId, debouncedRefetch])
}

export default useActionPlansRealtime
