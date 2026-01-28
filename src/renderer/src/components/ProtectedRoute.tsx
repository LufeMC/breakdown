/**
 * ProtectedRoute
 *
 * A wrapper component that protects routes from unauthenticated access.
 * Redirects to /login if the user is not authenticated.
 */

import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@renderer/contexts/AuthContext'

// ============================================================================
// Types
// ============================================================================

export interface ProtectedRouteProps {
  /** The component to render if authenticated */
  children: React.ReactNode
  /** Optional path to redirect to if not authenticated. Defaults to /login */
  redirectTo?: string
}

// ============================================================================
// Component
// ============================================================================

/**
 * Protects a route by requiring authentication.
 *
 * While loading auth state, shows nothing (prevents flash of content).
 * If not authenticated, redirects to /login (or custom redirectTo path).
 * If authenticated, renders the children.
 *
 * @example
 * ```tsx
 * // In your routes:
 * <Route
 *   path="/dashboard"
 *   element={
 *     <ProtectedRoute>
 *       <DashboardPage />
 *     </ProtectedRoute>
 *   }
 * />
 *
 * // With custom redirect:
 * <Route
 *   path="/admin"
 *   element={
 *     <ProtectedRoute redirectTo="/admin/login">
 *       <AdminPanel />
 *     </ProtectedRoute>
 *   }
 * />
 * ```
 */
export function ProtectedRoute({
  children,
  redirectTo = '/login'
}: ProtectedRouteProps): React.JSX.Element | null {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  // Show nothing while loading to prevent flash of protected content
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-lavender-50">
        <div className="flex flex-col items-center gap-4">
          <div className="flex gap-1">
            <span className="w-3 h-3 bg-coral-200 rounded-full animate-bounce [animation-delay:-0.3s]" />
            <span className="w-3 h-3 bg-mint-200 rounded-full animate-bounce [animation-delay:-0.15s]" />
            <span className="w-3 h-3 bg-sky-200 rounded-full animate-bounce" />
          </div>
          <p className="font-body text-sm text-lavender-300">Loading...</p>
        </div>
      </div>
    )
  }

  // Redirect to login if not authenticated
  // Pass the current location so we can redirect back after login
  if (!isAuthenticated) {
    return <Navigate to={redirectTo} state={{ from: location }} replace />
  }

  // Render the protected content
  return <>{children}</>
}

// ============================================================================
// Exports
// ============================================================================

export default ProtectedRoute
