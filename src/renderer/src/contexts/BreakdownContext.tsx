/**
 * BreakdownContext
 *
 * Provides the breakdown flow functionality to the entire app.
 * Includes the ClarifyingQuestionsModal that automatically appears
 * when clarification is needed during the breakdown process.
 */

import { createContext, useContext, type ReactNode } from 'react'
import { useBreakdownFlow, type UseBreakdownFlowReturn } from '@renderer/hooks/useBreakdownFlow'
import { ClarifyingQuestionsModal } from '@renderer/components/ClarifyingQuestionsModal'

// ============================================================================
// Context
// ============================================================================

const BreakdownContext = createContext<UseBreakdownFlowReturn | null>(null)

// ============================================================================
// Provider
// ============================================================================

export interface BreakdownProviderProps {
  children: ReactNode
}

/**
 * Provider component that wraps the app and provides breakdown flow functionality.
 *
 * Includes the ClarifyingQuestionsModal that automatically appears when
 * the AI agent needs more information to break down a goal.
 *
 * @example
 * ```tsx
 * // In your app root:
 * function App() {
 *   return (
 *     <BreakdownProvider>
 *       <YourAppContent />
 *     </BreakdownProvider>
 *   )
 * }
 *
 * // In any child component:
 * function GoalCard({ goal }) {
 *   const { startBreakdown, state } = useBreakdownContext()
 *
 *   const handleBreakdown = () => {
 *     startBreakdown(goal, { userId: currentUser.id })
 *   }
 *
 *   return (
 *     <button onClick={handleBreakdown}>
 *       Break Down Goal
 *     </button>
 *   )
 * }
 * ```
 */
export function BreakdownProvider({ children }: BreakdownProviderProps): React.JSX.Element {
  const breakdownFlow = useBreakdownFlow()
  const { state, submitAnswers, cancel, showClarificationModal } = breakdownFlow

  return (
    <BreakdownContext.Provider value={breakdownFlow}>
      {children}

      {/* Clarifying Questions Modal - renders automatically when needed */}
      {showClarificationModal && state.questions && (
        <ClarifyingQuestionsModal
          questions={state.questions}
          onSubmit={submitAnswers}
          onCancel={cancel}
          isLoading={state.status === 'processing_answers'}
          goalTitle={state.goal?.title}
        />
      )}
    </BreakdownContext.Provider>
  )
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Hook to access the breakdown flow context.
 *
 * Must be used within a BreakdownProvider.
 *
 * @returns The breakdown flow context value
 * @throws Error if used outside of BreakdownProvider
 *
 * @example
 * ```tsx
 * const { startBreakdown, state, cancel, reset } = useBreakdownContext()
 *
 * // Start a breakdown
 * await startBreakdown(goal, {
 *   userId: user.id,
 *   ancestors: [parentGoal, grandparentGoal],
 *   onComplete: (result) => {
 *     if (result.success) {
 *       toast.success('Goal broken down!')
 *     }
 *   }
 * })
 *
 * // Check status
 * if (state.status === 'breaking_down') {
 *   // Show loading indicator
 * }
 * ```
 */
export function useBreakdownContext(): UseBreakdownFlowReturn {
  const context = useContext(BreakdownContext)

  if (!context) {
    throw new Error('useBreakdownContext must be used within a BreakdownProvider')
  }

  return context
}

// ============================================================================
// Exports
// ============================================================================

export default BreakdownProvider
