/**
 * EmptyState Component
 *
 * Reusable empty state component with cute illustrations and friendly messaging.
 * Provides pre-configured variants for different pages in the app.
 */

import React from 'react'

// ============================================================================
// Types
// ============================================================================

export type EmptyStateVariant = 'kanban' | 'goals' | 'my-day' | 'weekly-review' | 'generic'

export interface EmptyStateProps {
  /**
   * Pre-configured variant for specific pages
   */
  variant?: EmptyStateVariant
  /**
   * Custom title (overrides variant default)
   */
  title?: string
  /**
   * Custom message (overrides variant default)
   */
  message?: string
  /**
   * Custom icon (overrides variant default). Can be an emoji or React element.
   */
  icon?: React.ReactNode
  /**
   * Optional action button
   */
  action?: {
    label: string
    onClick: () => void
  }
  /**
   * Primary color theme for the illustration background
   */
  colorTheme?: 'lavender' | 'mint' | 'peach' | 'sky' | 'coral'
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Pre-configured content for each variant
 */
const VARIANT_CONFIG: Record<
  EmptyStateVariant,
  {
    title: string
    message: string
    icon: React.ReactNode
    colorTheme: EmptyStateProps['colorTheme']
  }
> = {
  kanban: {
    title: 'No action plans yet',
    message: 'Create a goal to get started! Your action plans will appear here once your goals are broken down.',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-lavender-300"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        <line x1="9" y1="3" x2="9" y2="21" />
        <line x1="15" y1="3" x2="15" y2="21" />
      </svg>
    ),
    colorTheme: 'lavender'
  },
  goals: {
    title: 'What do you want to accomplish?',
    message: 'Create your first goal and watch it break down into actionable steps.',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-mint-300"
      >
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
    colorTheme: 'mint'
  },
  'my-day': {
    title: 'Nothing planned for today',
    message: 'Enjoy the break! When you have active action plans, we\'ll recommend what to work on.',
    icon: <span className="text-5xl">☀️</span>,
    colorTheme: 'peach'
  },
  'weekly-review': {
    title: 'No activity this week yet',
    message: 'Complete some action plans and they\'ll appear here in your weekly review.',
    icon: <span className="text-5xl">📅</span>,
    colorTheme: 'lavender'
  },
  generic: {
    title: 'Nothing here yet',
    message: 'Check back later or try a different action.',
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-lavender-300"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
        <line x1="9" y1="9" x2="9.01" y2="9" />
        <line x1="15" y1="9" x2="15.01" y2="9" />
      </svg>
    ),
    colorTheme: 'lavender'
  }
}

/**
 * Color theme configuration for backgrounds
 */
const COLOR_THEME_CONFIG: Record<
  NonNullable<EmptyStateProps['colorTheme']>,
  {
    bgCircle: string
    decorator1: string
    decorator2: string
    decorator3: string
  }
> = {
  lavender: {
    bgCircle: 'bg-lavender-100',
    decorator1: 'bg-peach-200',
    decorator2: 'bg-mint-200',
    decorator3: 'bg-sky-200'
  },
  mint: {
    bgCircle: 'bg-mint-100',
    decorator1: 'bg-lavender-200',
    decorator2: 'bg-peach-200',
    decorator3: 'bg-sky-200'
  },
  peach: {
    bgCircle: 'bg-peach-100',
    decorator1: 'bg-mint-100',
    decorator2: 'bg-lavender-100',
    decorator3: 'bg-sky-100'
  },
  sky: {
    bgCircle: 'bg-sky-100',
    decorator1: 'bg-peach-200',
    decorator2: 'bg-lavender-200',
    decorator3: 'bg-mint-200'
  },
  coral: {
    bgCircle: 'bg-coral-100',
    decorator1: 'bg-mint-200',
    decorator2: 'bg-lavender-200',
    decorator3: 'bg-sky-200'
  }
}

// ============================================================================
// Component
// ============================================================================

/**
 * EmptyState component for displaying friendly empty states
 * with cute illustrations and pastel colors.
 */
export function EmptyState({
  variant = 'generic',
  title: customTitle,
  message: customMessage,
  icon: customIcon,
  action,
  colorTheme: customColorTheme
}: EmptyStateProps): React.JSX.Element {
  // Get variant config
  const variantConfig = VARIANT_CONFIG[variant]

  // Use custom values or variant defaults
  const title = customTitle || variantConfig.title
  const message = customMessage || variantConfig.message
  const icon = customIcon || variantConfig.icon
  const colorTheme = customColorTheme || variantConfig.colorTheme || 'lavender'

  // Get color config
  const colors = COLOR_THEME_CONFIG[colorTheme]

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4">
      {/* Illustration area with decorative elements */}
      <div className="relative w-32 h-32 mb-6">
        {/* Background circle */}
        <div className={`absolute inset-0 rounded-full ${colors.bgCircle} opacity-50`} />

        {/* Animated decorative dots */}
        <div
          className={`absolute top-2 left-4 w-3 h-3 ${colors.decorator1} rounded-full animate-pulse`}
        />
        <div
          className={`absolute top-6 right-6 w-2 h-2 ${colors.decorator2} rounded-full animate-pulse`}
          style={{ animationDelay: '0.15s' }}
        />
        <div
          className={`absolute bottom-8 left-6 w-2 h-2 ${colors.decorator3} rounded-full animate-pulse`}
          style={{ animationDelay: '0.3s' }}
        />

        {/* Center icon */}
        <div className="absolute inset-0 flex items-center justify-center">
          {icon}
        </div>
      </div>

      {/* Title */}
      <h3 className="font-heading text-xl font-bold text-gray-700 mb-2 text-center">
        {title}
      </h3>

      {/* Message */}
      <p className="font-body text-gray-500 text-center max-w-sm mb-4">
        {message}
      </p>

      {/* Optional action button */}
      {action && (
        <button
          onClick={action.onClick}
          className="px-4 py-2 bg-coral-200 hover:bg-coral-300 text-white font-medium rounded-xl transition-colors shadow-soft hover:shadow-soft-md"
        >
          {action.label}
        </button>
      )}
    </div>
  )
}

export default EmptyState
