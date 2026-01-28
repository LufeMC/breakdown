/**
 * Hook for integrating with Electron system tray
 *
 * This hook:
 * - Updates the tray badge count when action plans change
 * - Listens for navigation events from the tray context menu
 */

import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useActionPlansStore } from '@renderer/stores'

/**
 * Check if running in Electron environment with tray API available
 */
function isTrayAPIAvailable(): boolean {
  return typeof window !== 'undefined' && window.api && typeof window.api.updateTrayBadge === 'function'
}

/**
 * Hook to integrate with Electron tray
 *
 * @example
 * ```tsx
 * function App() {
 *   useTrayIntegration()
 *   return <RouterProvider router={router} />
 * }
 * ```
 */
export function useTrayIntegration(): void {
  const navigate = useNavigate()
  const actionPlans = useActionPlansStore((state) => state.actionPlans)

  // Update tray badge when in-progress count changes
  useEffect(() => {
    if (!isTrayAPIAvailable()) return

    // Count all "in progress" statuses (about_to_do, doing, almost_done)
    const inProgressCount = actionPlans.filter((plan) => 
      ['about_to_do', 'doing', 'almost_done'].includes(plan.kanban_status)
    ).length
    window.api.updateTrayBadge(inProgressCount)
  }, [actionPlans])

  // Listen for navigation events from tray menu
  useEffect(() => {
    if (!isTrayAPIAvailable() || typeof window.api.onNavigate !== 'function') return

    const cleanup = window.api.onNavigate((path: string) => {
      navigate(path)
    })

    return cleanup
  }, [navigate])
}

export default useTrayIntegration
