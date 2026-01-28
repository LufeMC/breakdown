/**
 * LoadingSpinner Component
 *
 * A delightful loading indicator with bouncing dots animation.
 * Uses the cute pastel design system colors.
 * Supports multiple sizes for different contexts.
 */

// ============================================================================
// Types
// ============================================================================

export type SpinnerSize = 'sm' | 'md' | 'lg'

export interface LoadingSpinnerProps {
  /** Size of the spinner */
  size?: SpinnerSize
  /** Optional label text shown below the spinner */
  label?: string
  /** Whether to use full height centering */
  fullHeight?: boolean
  /** Custom CSS class name */
  className?: string
}

// ============================================================================
// Size Configuration
// ============================================================================

const SIZE_CONFIG: Record<SpinnerSize, { dot: string; gap: string; text: string }> = {
  sm: {
    dot: 'w-2 h-2',
    gap: 'gap-1',
    text: 'text-xs'
  },
  md: {
    dot: 'w-3 h-3',
    gap: 'gap-1.5',
    text: 'text-sm'
  },
  lg: {
    dot: 'w-4 h-4',
    gap: 'gap-2',
    text: 'text-base'
  }
}

// ============================================================================
// Dot Colors - Use pastel colors from design system
// ============================================================================

const DOT_COLORS = [
  'bg-lavender-200',
  'bg-mint-200',
  'bg-peach-200',
  'bg-sky-200',
  'bg-coral-200'
]

// ============================================================================
// Component
// ============================================================================

/**
 * Bouncing dots loading spinner
 */
export function LoadingSpinner({
  size = 'md',
  label,
  fullHeight = false,
  className = ''
}: LoadingSpinnerProps): React.JSX.Element {
  const sizeConfig = SIZE_CONFIG[size]

  return (
    <div
      className={`
        flex flex-col items-center justify-center
        ${fullHeight ? 'min-h-[200px]' : ''}
        ${className}
      `}
      role="status"
      aria-label={label || 'Loading'}
    >
      {/* Bouncing dots */}
      <div className={`flex items-center ${sizeConfig.gap}`}>
        {DOT_COLORS.slice(0, 3).map((color, index) => (
          <div
            key={index}
            className={`
              ${sizeConfig.dot} ${color} rounded-full
              animate-bounce
            `}
            style={{
              animationDelay: `${index * 0.15}s`,
              animationDuration: '0.6s'
            }}
          />
        ))}
      </div>

      {/* Optional label */}
      {label && (
        <p className={`mt-3 font-body ${sizeConfig.text} text-lavender-300`}>
          {label}
        </p>
      )}
    </div>
  )
}

// ============================================================================
// Inline Spinner - For buttons and small inline contexts
// ============================================================================

export interface InlineSpinnerProps {
  /** Size of the spinner (defaults to sm) */
  size?: 'xs' | 'sm'
  /** Custom CSS class name */
  className?: string
}

/**
 * Small inline spinner for buttons and form elements
 * Uses a circular spinning animation instead of bouncing dots
 */
export function InlineSpinner({
  size = 'sm',
  className = ''
}: InlineSpinnerProps): React.JSX.Element {
  const sizeClass = size === 'xs' ? 'w-3 h-3' : 'w-4 h-4'

  return (
    <svg
      className={`animate-spin ${sizeClass} ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      role="status"
      aria-label="Loading"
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
  )
}

// ============================================================================
// Page Loading Spinner - Full page loading overlay
// ============================================================================

export interface PageLoadingSpinnerProps {
  /** Optional message to display */
  message?: string
}

/**
 * Full page loading overlay with spinner
 * Used for initial page loads or major operations
 */
export function PageLoadingSpinner({
  message = 'Loading...'
}: PageLoadingSpinnerProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="text-center">
        <LoadingSpinner size="lg" />
        <p className="mt-4 font-body text-sm text-lavender-300">{message}</p>
      </div>
    </div>
  )
}

export default LoadingSpinner
