/**
 * Layout Component
 *
 * Main app layout with header navigation, user menu, and content area.
 * Uses the cute pastel design system with rounded corners and soft shadows.
 */

import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth, useBreakdownContext } from '@renderer/contexts'
import { useGoalsStore, useDailyStateStore } from '@renderer/stores'
import { GoalCreationModal } from './GoalCreationModal'
import { BreakdownToast } from './Toast'
import { EnergySelectorModal } from './EnergySelector'
import { Onboarding, hasCompletedOnboarding } from './Onboarding'
import type { GoalFormData } from './GoalCreationModal'
import type { GoalInsert, EnergyLevel } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface LayoutProps {
  children: React.ReactNode
}

interface NavItem {
  label: string
  path: string
  icon: React.ReactNode
}

// ============================================================================
// Icons (inline SVG for simplicity)
// ============================================================================

function KanbanIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
    </svg>
  )
}

function GoalsIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  )
}

function MyDayIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  )
}

function WeeklyReviewIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

function UserIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

function LogoutIcon(): React.JSX.Element {
  return (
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
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  )
}

function ChevronDownIcon(): React.JSX.Element {
  return (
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
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function PlusIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}

// ============================================================================
// Energy Level Indicator Component
// ============================================================================

interface EnergyIndicatorProps {
  level?: 'low' | 'medium' | 'high' | null
  onClick?: () => void
}

function EnergyIndicator({ level, onClick }: EnergyIndicatorProps): React.JSX.Element {
  const getEnergyColor = () => {
    switch (level) {
      case 'high':
        return 'text-mint-300'
      case 'medium':
        return 'text-peach-300'
      case 'low':
        return 'text-coral-300'
      default:
        return 'text-lavender-300'
    }
  }

  const getEnergyLabel = () => {
    switch (level) {
      case 'high':
        return 'High Energy'
      case 'medium':
        return 'Medium Energy'
      case 'low':
        return 'Low Energy'
      default:
        return 'Set Energy'
    }
  }

  const getBatteryBars = () => {
    switch (level) {
      case 'high':
        return 3
      case 'medium':
        return 2
      case 'low':
        return 1
      default:
        return 0
    }
  }

  const bars = getBatteryBars()

  return (
    <button
      onClick={onClick}
      className={`
        flex items-center gap-2 px-3 py-1.5 rounded-lg
        bg-white/50 hover:bg-white/80 transition-colors
        ${getEnergyColor()}
      `}
      title={getEnergyLabel()}
    >
      {/* Battery icon */}
      <div className="flex items-center gap-0.5">
        <div className="flex gap-0.5 border-2 border-current rounded-sm p-0.5">
          {[1, 2, 3].map((bar) => (
            <div
              key={bar}
              className={`
                w-1.5 h-3 rounded-sm transition-colors
                ${bar <= bars ? 'bg-current' : 'bg-current/20'}
              `}
            />
          ))}
        </div>
        <div className="w-1 h-2 bg-current rounded-r-sm" />
      </div>
      <span className="text-sm font-medium hidden sm:inline">{getEnergyLabel()}</span>
    </button>
  )
}

// ============================================================================
// Navigation Items
// ============================================================================

const NAV_ITEMS: NavItem[] = [
  { label: 'Kanban', path: '/', icon: <KanbanIcon /> },
  { label: 'Goals', path: '/goals', icon: <GoalsIcon /> },
  { label: 'My Day', path: '/my-day', icon: <MyDayIcon /> },
  { label: 'Weekly Review', path: '/weekly-review', icon: <WeeklyReviewIcon /> }
]

// ============================================================================
// Layout Component
// ============================================================================

export function Layout({ children }: LayoutProps): React.JSX.Element {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const { startBreakdown, state: breakdownState, reset: resetBreakdown } = useBreakdownContext()
  const { createGoal, addGoals } = useGoalsStore()
  const {
    energyLevel,
    isLoading,
    isSaving: isSavingEnergy,
    fetchTodayState,
    setEnergyLevel
  } = useDailyStateStore()

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false)
  const [isCreatingGoal, setIsCreatingGoal] = useState(false)
  const [isEnergySelectorOpen, setIsEnergySelectorOpen] = useState(false)

  // Toast state for breakdown progress
  const [toastVisible, setToastVisible] = useState(false)
  const [toastMessage, setToastMessage] = useState('')

  // Track if we've done the initial energy check to auto-prompt
  const [hasCheckedEnergy, setHasCheckedEnergy] = useState(false)

  // Onboarding state - show after first login if not completed
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [hasCheckedOnboarding, setHasCheckedOnboarding] = useState(false)

  // Check if onboarding needs to be shown after first login
  useEffect(() => {
    if (user && !hasCheckedOnboarding) {
      setHasCheckedOnboarding(true)
      if (!hasCompletedOnboarding()) {
        setShowOnboarding(true)
      }
    }
  }, [user, hasCheckedOnboarding])

  // Fetch today's energy state on mount and auto-prompt if not set
  useEffect(() => {
    if (user) {
      fetchTodayState(user.id).then(() => {
        setHasCheckedEnergy(true)
      })
    }
  }, [user, fetchTodayState])

  // Automatically show energy selector modal if energy not set for today
  // Only show after onboarding is complete to avoid modal overlap
  useEffect(() => {
    if (hasCheckedEnergy && !isLoading && energyLevel === null && !showOnboarding) {
      setIsEnergySelectorOpen(true)
    }
  }, [hasCheckedEnergy, isLoading, energyLevel, showOnboarding])

  // Determine toast states from breakdown status
  const isBreakdownLoading = ['breaking_down', 'processing_answers', 'saving'].includes(breakdownState.status)
  const isBreakdownSuccess = breakdownState.status === 'completed'
  const isBreakdownError = breakdownState.status === 'failed'

  // Show toast when breakdown starts or status changes
  useEffect(() => {
    if (breakdownState.status === 'breaking_down') {
      setToastMessage('Breaking down your goal...')
      setToastVisible(true)
    } else if (breakdownState.status === 'processing_answers') {
      setToastMessage('Processing your answers...')
      setToastVisible(true)
    } else if (breakdownState.status === 'saving') {
      setToastMessage('Saving your breakdown...')
      setToastVisible(true)
    } else if (breakdownState.status === 'completed') {
      setToastMessage(breakdownState.message || 'Goal breakdown complete!')
      setToastVisible(true)
    } else if (breakdownState.status === 'failed') {
      setToastMessage(breakdownState.error || 'Breakdown failed')
      setToastVisible(true)
    } else if (breakdownState.status === 'awaiting_clarification') {
      // Hide the toast when modal appears for clarification
      setToastVisible(false)
    }
  }, [breakdownState.status, breakdownState.message, breakdownState.error])

  const handleDismissToast = useCallback(() => {
    setToastVisible(false)
    // Reset breakdown state after toast is dismissed on success/error
    if (breakdownState.status === 'completed' || breakdownState.status === 'failed') {
      resetBreakdown()
    }
  }, [breakdownState.status, resetBreakdown])

  const handleLogout = async () => {
    await signOut()
    setIsUserMenuOpen(false)
  }

  const handleEnergyClick = () => {
    setIsEnergySelectorOpen(true)
  }

  const handleEnergySelect = async (level: EnergyLevel) => {
    if (!user) return
    await setEnergyLevel(user.id, level)
  }

  const handleEnergySelectorClose = () => {
    setIsEnergySelectorOpen(false)
  }

  const handleOnboardingComplete = () => {
    setShowOnboarding(false)
  }

  const handleOpenGoalModal = () => {
    setIsGoalModalOpen(true)
  }

  const handleCloseGoalModal = () => {
    if (!isCreatingGoal) {
      setIsGoalModalOpen(false)
    }
  }

  const handleSaveGoal = async (goalData: GoalFormData) => {
    if (!user) return

    setIsCreatingGoal(true)
    try {
      // Create the goal insert data
      const goalInsert: GoalInsert = {
        user_id: user.id,
        parent_goal_id: null, // User-created goals have no parent
        title: goalData.title,
        horizon: goalData.horizon,
        deadline: goalData.deadline,
        confidence_level: goalData.confidence,
        context: goalData.context,
        status: 'active',
        breakdown_status: 'pending', // Will be set to 'breaking_down' by the breakdown flow
        is_ai_generated: false
      }

      // Create the goal in the database
      const createdGoal = await createGoal(goalInsert)

      // Close the modal immediately - user sees the toast
      setIsGoalModalOpen(false)

      // Start the breakdown cascade asynchronously
      // This will trigger the breakdown flow which handles:
      // - Setting status to 'breaking_down'
      // - Calling the AI agents
      // - Showing clarifying questions modal if needed
      // - Saving sub-goals or action plans
      startBreakdown(createdGoal, {
        userId: user.id,
        onComplete: (result) => {
          if (result.success && result.savedGoals) {
            // Add the created sub-goals to the store
            addGoals(result.savedGoals)
          }
        }
      })
    } catch (error) {
      // Show error toast
      setToastMessage(error instanceof Error ? error.message : 'Failed to create goal')
      setToastVisible(true)
    } finally {
      setIsCreatingGoal(false)
    }
  }

  return (
    <div className="min-h-screen bg-lavender-50">
      {/* Header */}
      <header className="bg-white shadow-soft sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center">
              <Link to="/" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-coral-200 to-coral-300 rounded-lg flex items-center justify-center">
                  <span className="text-white font-bold text-lg">B</span>
                </div>
                <span className="font-heading text-xl font-bold text-coral-300">Breakdown</span>
              </Link>
            </div>

            {/* Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              {NAV_ITEMS.map((item) => {
                const isActive = location.pathname === item.path
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`
                      flex items-center gap-2 px-4 py-2 rounded-lg
                      font-body text-sm font-medium transition-colors
                      ${
                        isActive
                          ? 'bg-coral-50 text-coral-300'
                          : 'text-lavender-400 hover:bg-lavender-100 hover:text-lavender-400'
                      }
                    `}
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                )
              })}
            </nav>

            {/* Right side: Add Goal + Energy + User menu */}
            <div className="flex items-center gap-3">
              {/* Add Goal Button */}
              <button
                onClick={handleOpenGoalModal}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg
                  bg-coral-300 hover:bg-coral-400 text-white
                  font-body text-sm font-medium shadow-soft hover:shadow-soft-md
                  transition-all duration-200"
                aria-label="Create new goal"
              >
                <PlusIcon />
                <span className="hidden sm:inline">New Goal</span>
              </button>

              {/* Energy Level Indicator */}
              <EnergyIndicator level={energyLevel} onClick={handleEnergyClick} />

              {/* User Menu */}
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className={`
                    flex items-center gap-2 px-3 py-2 rounded-lg
                    bg-lavender-100 hover:bg-lavender-200 transition-colors
                    text-lavender-400
                  `}
                >
                  <UserIcon />
                  <span className="hidden sm:inline text-sm font-medium truncate max-w-[120px]">
                    {user?.email?.split('@')[0] || 'User'}
                  </span>
                  <ChevronDownIcon />
                </button>

                {/* Dropdown menu */}
                {isUserMenuOpen && (
                  <>
                    {/* Backdrop to close menu */}
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsUserMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-soft-lg z-20 py-1">
                      <div className="px-4 py-2 border-b border-lavender-100">
                        <p className="text-sm font-medium text-lavender-400 truncate">
                          {user?.email || 'User'}
                        </p>
                      </div>
                      <button
                        onClick={handleLogout}
                        className="
                          w-full flex items-center gap-2 px-4 py-2
                          text-sm text-coral-400 hover:bg-coral-50
                          transition-colors
                        "
                      >
                        <LogoutIcon />
                        Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Mobile navigation */}
        <nav className="md:hidden border-t border-lavender-100">
          <div className="flex justify-around py-2">
            {NAV_ITEMS.map((item) => {
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`
                    flex flex-col items-center gap-1 px-3 py-1
                    text-xs font-medium transition-colors
                    ${
                      isActive
                        ? 'text-coral-300'
                        : 'text-lavender-300 hover:text-lavender-400'
                    }
                  `}
                >
                  {item.icon}
                  {item.label}
                </Link>
              )
            })}
          </div>
        </nav>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</main>

      {/* Goal Creation Modal */}
      <GoalCreationModal
        isOpen={isGoalModalOpen}
        onClose={handleCloseGoalModal}
        onSave={handleSaveGoal}
        isLoading={isCreatingGoal}
      />

      {/* Breakdown Status Toast */}
      <BreakdownToast
        isVisible={toastVisible}
        message={toastMessage}
        isLoading={isBreakdownLoading}
        isSuccess={isBreakdownSuccess}
        isError={isBreakdownError}
        onDismiss={handleDismissToast}
      />

      {/* Energy Selector Modal */}
      <EnergySelectorModal
        isOpen={isEnergySelectorOpen}
        onClose={handleEnergySelectorClose}
        onSelect={handleEnergySelect}
        isSaving={isSavingEnergy}
      />

      {/* Onboarding Modal */}
      <Onboarding isOpen={showOnboarding} onComplete={handleOnboardingComplete} />
    </div>
  )
}

export default Layout
