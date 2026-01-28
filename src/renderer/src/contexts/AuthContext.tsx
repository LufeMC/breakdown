/**
 * AuthContext
 *
 * Provides authentication state and functions to the entire app.
 * Listens to Supabase auth state changes and provides a hook for accessing auth state.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode
} from 'react'
import type { User, Session, AuthError } from '@supabase/supabase-js'
import { supabase } from '@renderer/lib/supabase'

// ============================================================================
// Types
// ============================================================================

export interface AuthState {
  /** The currently authenticated user, or null if not authenticated */
  user: User | null
  /** The current session, or null if not authenticated */
  session: Session | null
  /** Whether the auth state is still being loaded */
  isLoading: boolean
  /** Whether the user is authenticated */
  isAuthenticated: boolean
}

export interface AuthContextValue extends AuthState {
  /** Sign out the current user */
  signOut: () => Promise<{ error: AuthError | null }>
}

export interface AuthProviderProps {
  children: ReactNode
}

// ============================================================================
// Context
// ============================================================================

const AuthContext = createContext<AuthContextValue | null>(null)

// ============================================================================
// Provider
// ============================================================================

/**
 * Provider component that wraps the app and provides auth state.
 *
 * Listens to Supabase auth state changes and updates the context accordingly.
 *
 * @example
 * ```tsx
 * // In your app root:
 * function App() {
 *   return (
 *     <AuthProvider>
 *       <YourAppContent />
 *     </AuthProvider>
 *   )
 * }
 *
 * // In any child component:
 * function Dashboard() {
 *   const { user, isAuthenticated, isLoading } = useAuth()
 *
 *   if (isLoading) return <Loading />
 *   if (!isAuthenticated) return <Redirect to="/login" />
 *
 *   return <div>Welcome, {user?.email}!</div>
 * }
 * ```
 */
export function AuthProvider({ children }: AuthProviderProps): React.JSX.Element {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    // Listen for auth state changes
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      setIsLoading(false)
    })

    // Cleanup subscription on unmount
    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    return supabase.auth.signOut()
  }

  const value: AuthContextValue = {
    user,
    session,
    isLoading,
    isAuthenticated: !!user,
    signOut
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Hook to access the auth context.
 *
 * Must be used within an AuthProvider.
 *
 * @returns The auth context value
 * @throws Error if used outside of AuthProvider
 *
 * @example
 * ```tsx
 * const { user, isAuthenticated, isLoading, signOut } = useAuth()
 *
 * if (isLoading) {
 *   return <LoadingSpinner />
 * }
 *
 * if (!isAuthenticated) {
 *   return <Navigate to="/login" />
 * }
 *
 * return (
 *   <div>
 *     <p>Welcome, {user?.email}!</p>
 *     <button onClick={() => signOut()}>Sign Out</button>
 *   </div>
 * )
 * ```
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}

// ============================================================================
// Exports
// ============================================================================

export default AuthProvider
