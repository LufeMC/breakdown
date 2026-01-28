/**
 * Onboarding Component
 *
 * A 4-step carousel that introduces new users to the app's core features.
 * Shows after first login and uses localStorage to track completion.
 */

import { useState, useCallback } from 'react'

// ============================================================================
// Types
// ============================================================================

export interface OnboardingProps {
  /** Whether the onboarding modal is open */
  isOpen: boolean
  /** Callback when onboarding is completed or skipped */
  onComplete: () => void
}

interface OnboardingStep {
  title: string
  description: string
  icon: React.ReactNode
  color: {
    bg: string
    iconBg: string
    accent: string
  }
}

// ============================================================================
// Constants
// ============================================================================

const ONBOARDING_COMPLETED_KEY = 'breakdown-onboarding-completed'

/**
 * Check if onboarding has been completed
 */
export function hasCompletedOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_COMPLETED_KEY) === 'true'
  } catch {
    // localStorage might be unavailable
    return false
  }
}

/**
 * Mark onboarding as completed
 */
export function markOnboardingComplete(): void {
  try {
    localStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true')
  } catch {
    // localStorage might be unavailable
    console.warn('Could not save onboarding completion status to localStorage')
  }
}

// ============================================================================
// Step Icons
// ============================================================================

function GoalCaptureIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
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
      <line x1="12" y1="2" x2="12" y2="4" />
      <line x1="12" y1="20" x2="12" y2="22" />
      <line x1="2" y1="12" x2="4" y2="12" />
      <line x1="20" y1="12" x2="22" y2="12" />
    </svg>
  )
}

function BreakdownIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="6" y1="3" x2="6" y2="15" />
      <circle cx="18" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M18 9a9 9 0 0 1-9 9" />
    </svg>
  )
}

function KanbanBoardIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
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
      <rect x="4" y="5" width="4" height="3" rx="1" fill="currentColor" opacity="0.3" />
      <rect x="4" y="10" width="4" height="4" rx="1" fill="currentColor" opacity="0.3" />
      <rect x="10" y="5" width="4" height="5" rx="1" fill="currentColor" opacity="0.3" />
      <rect x="16" y="5" width="4" height="3" rx="1" fill="currentColor" opacity="0.3" />
    </svg>
  )
}

function EnergyMatchIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="48"
      height="48"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  )
}

// ============================================================================
// Onboarding Steps Configuration
// ============================================================================

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    title: 'Capture goals at any level',
    description:
      'Whether it\'s a quarterly ambition or a daily task, just tell us what you want to achieve. We\'ll help you organize it into a clear hierarchy.',
    icon: <GoalCaptureIcon />,
    color: {
      bg: 'from-lavender-50 to-lavender-100',
      iconBg: 'bg-lavender-200',
      accent: 'text-lavender-400'
    }
  },
  {
    title: 'Watch them break down into action plans',
    description:
      'Our AI assistant breaks your big goals into smaller, actionable steps. Each daily goal becomes a clear action plan with phases and tasks.',
    icon: <BreakdownIcon />,
    color: {
      bg: 'from-sky-50 to-sky-100',
      iconBg: 'bg-sky-200',
      accent: 'text-sky-400'
    }
  },
  {
    title: 'Track progress on your board',
    description:
      'See all your action plans on a visual Kanban board. Drag cards between columns as you make progress from to-do to complete.',
    icon: <KanbanBoardIcon />,
    color: {
      bg: 'from-mint-50 to-mint-100',
      iconBg: 'bg-mint-200',
      accent: 'text-mint-400'
    }
  },
  {
    title: 'Get daily recommendations that match your energy',
    description:
      'Tell us how you\'re feeling today, and we\'ll suggest the right tasks for your energy level. High energy days? Tackle the big stuff. Low energy? We\'ve got easier wins.',
    icon: <EnergyMatchIcon />,
    color: {
      bg: 'from-peach-50 to-peach-100',
      iconBg: 'bg-peach-200',
      accent: 'text-peach-400'
    }
  }
]

// ============================================================================
// Navigation Arrow Icons
// ============================================================================

function ChevronLeftIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}

function ChevronRightIcon(): React.JSX.Element {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

// ============================================================================
// Onboarding Component
// ============================================================================

/**
 * Onboarding - A 4-step carousel introducing the app's features
 *
 * @example
 * ```tsx
 * <Onboarding
 *   isOpen={showOnboarding}
 *   onComplete={() => setShowOnboarding(false)}
 * />
 * ```
 */
export function Onboarding({ isOpen, onComplete }: OnboardingProps): React.JSX.Element | null {
  const [currentStep, setCurrentStep] = useState(0)

  const handleNext = useCallback(() => {
    if (currentStep < ONBOARDING_STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1)
    }
  }, [currentStep])

  const handlePrev = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1)
    }
  }, [currentStep])

  const handleComplete = useCallback(() => {
    markOnboardingComplete()
    onComplete()
  }, [onComplete])

  const handleSkip = useCallback(() => {
    markOnboardingComplete()
    onComplete()
  }, [onComplete])

  const handleDotClick = useCallback((index: number) => {
    setCurrentStep(index)
  }, [])

  if (!isOpen) return null

  const step = ONBOARDING_STEPS[currentStep]
  const isLastStep = currentStep === ONBOARDING_STEPS.length - 1
  const isFirstStep = currentStep === 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-lavender-400/40 backdrop-blur-sm" />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-soft-xl max-w-lg w-full mx-4 overflow-hidden">
        {/* Step content with gradient background */}
        <div className={`bg-gradient-to-br ${step.color.bg} p-8 text-center`}>
          {/* Icon */}
          <div
            className={`
              w-24 h-24 mx-auto mb-6 ${step.color.iconBg} rounded-2xl
              flex items-center justify-center ${step.color.accent}
              shadow-soft
            `}
          >
            {step.icon}
          </div>

          {/* Title */}
          <h2 className="font-heading text-2xl font-bold text-lavender-400 mb-3">
            {step.title}
          </h2>

          {/* Description */}
          <p className="text-lavender-300 text-base leading-relaxed max-w-sm mx-auto">
            {step.description}
          </p>
        </div>

        {/* Navigation area */}
        <div className="px-8 py-6 bg-white">
          {/* Navigation dots */}
          <div className="flex justify-center gap-2 mb-6">
            {ONBOARDING_STEPS.map((_, index) => (
              <button
                key={index}
                onClick={() => handleDotClick(index)}
                className={`
                  w-3 h-3 rounded-full transition-all duration-300
                  ${
                    index === currentStep
                      ? 'bg-coral-300 w-8'
                      : 'bg-lavender-200 hover:bg-lavender-300'
                  }
                `}
                aria-label={`Go to step ${index + 1}`}
                aria-current={index === currentStep ? 'step' : undefined}
              />
            ))}
          </div>

          {/* Navigation buttons */}
          <div className="flex items-center justify-between">
            {/* Skip/Prev button */}
            {isFirstStep ? (
              <button
                onClick={handleSkip}
                className="px-4 py-2 text-lavender-300 hover:text-lavender-400 transition-colors text-sm font-medium"
              >
                Skip
              </button>
            ) : (
              <button
                onClick={handlePrev}
                className="flex items-center gap-1 px-4 py-2 text-lavender-300 hover:text-lavender-400 transition-colors text-sm font-medium"
              >
                <ChevronLeftIcon />
                Back
              </button>
            )}

            {/* Step indicator text */}
            <span className="text-sm text-lavender-300">
              {currentStep + 1} of {ONBOARDING_STEPS.length}
            </span>

            {/* Next/Done button */}
            {isLastStep ? (
              <button
                onClick={handleComplete}
                className="px-6 py-2 bg-coral-300 hover:bg-coral-400 text-white rounded-lg font-medium shadow-soft hover:shadow-soft-md transition-all"
              >
                Get Started
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="flex items-center gap-1 px-4 py-2 bg-coral-300 hover:bg-coral-400 text-white rounded-lg font-medium shadow-soft hover:shadow-soft-md transition-all"
              >
                Next
                <ChevronRightIcon />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Onboarding
