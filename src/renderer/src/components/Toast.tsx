/**
 * Toast Component
 *
 * Simple toast notifications for displaying status messages.
 * Supports info, success, and error variants with the cute pastel design system.
 */

import { useEffect, useState } from 'react'

// ============================================================================
// Types
// ============================================================================

export type ToastType = 'info' | 'success' | 'error'

export interface ToastProps {
  /** The message to display */
  message: string
  /** The type/variant of toast */
  type?: ToastType
  /** Duration in ms before auto-dismiss (0 = no auto-dismiss) */
  duration?: number
  /** Callback when toast is dismissed */
  onDismiss?: () => void
  /** Whether the toast is visible */
  isVisible: boolean
}

// ============================================================================
// Icons
// ============================================================================

function InfoIcon(): React.JSX.Element {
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
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  )
}

function SuccessIcon(): React.JSX.Element {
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
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  )
}

function ErrorIcon(): React.JSX.Element {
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
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  )
}

function CloseIcon(): React.JSX.Element {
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
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

function SpinnerIcon(): React.JSX.Element {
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
      className="animate-spin"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )
}

// ============================================================================
// Component
// ============================================================================

export function Toast({
  message,
  type = 'info',
  duration = 5000,
  onDismiss,
  isVisible
}: ToastProps): React.JSX.Element | null {
  const [isShowing, setIsShowing] = useState(false)

  // Handle visibility animation
  useEffect(() => {
    if (isVisible) {
      // Small delay for mount animation
      const timer = setTimeout(() => setIsShowing(true), 10)
      return () => clearTimeout(timer)
    } else {
      setIsShowing(false)
    }
  }, [isVisible])

  // Handle auto-dismiss
  useEffect(() => {
    if (isVisible && duration > 0) {
      const timer = setTimeout(() => {
        onDismiss?.()
      }, duration)
      return () => clearTimeout(timer)
    }
  }, [isVisible, duration, onDismiss])

  if (!isVisible) return null

  const getTypeStyles = () => {
    switch (type) {
      case 'success':
        return 'bg-mint-50 border-mint-200 text-mint-400'
      case 'error':
        return 'bg-coral-50 border-coral-200 text-coral-400'
      case 'info':
      default:
        return 'bg-sky-50 border-sky-200 text-sky-400'
    }
  }

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <SuccessIcon />
      case 'error':
        return <ErrorIcon />
      case 'info':
      default:
        return <InfoIcon />
    }
  }

  return (
    <div
      className={`
        fixed bottom-6 right-6 z-50
        flex items-center gap-3 px-4 py-3
        bg-white rounded-xl border-2 shadow-soft-lg
        transform transition-all duration-300 ease-out
        ${getTypeStyles()}
        ${isShowing ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}
      `}
      role="alert"
    >
      <span className="flex-shrink-0">{getIcon()}</span>
      <p className="font-body text-sm font-medium">{message}</p>
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="flex-shrink-0 p-1 rounded hover:bg-white/50 transition-colors"
          aria-label="Dismiss"
        >
          <CloseIcon />
        </button>
      )}
    </div>
  )
}

// ============================================================================
// Breakdown Toast - Special variant for breakdown status
// ============================================================================

export interface BreakdownToastProps {
  /** Whether the toast is visible */
  isVisible: boolean
  /** Current breakdown status message */
  message: string
  /** Whether breakdown is in progress (shows spinner) */
  isLoading?: boolean
  /** Whether breakdown succeeded */
  isSuccess?: boolean
  /** Whether breakdown failed */
  isError?: boolean
  /** Callback when toast is dismissed */
  onDismiss?: () => void
}

/**
 * Specialized toast for showing breakdown progress and status.
 * Shows a spinner when loading, success icon when complete, error icon on failure.
 */
export function BreakdownToast({
  isVisible,
  message,
  isLoading = false,
  isSuccess = false,
  isError = false,
  onDismiss
}: BreakdownToastProps): React.JSX.Element | null {
  const [isShowing, setIsShowing] = useState(false)

  // Handle visibility animation
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => setIsShowing(true), 10)
      return () => clearTimeout(timer)
    } else {
      setIsShowing(false)
    }
  }, [isVisible])

  // Auto-dismiss after success/error
  useEffect(() => {
    if (isVisible && (isSuccess || isError)) {
      const timer = setTimeout(() => {
        onDismiss?.()
      }, 4000)
      return () => clearTimeout(timer)
    }
  }, [isVisible, isSuccess, isError, onDismiss])

  if (!isVisible) return null

  const getStyles = () => {
    if (isError) return 'bg-coral-50 border-coral-200 text-coral-400'
    if (isSuccess) return 'bg-mint-50 border-mint-200 text-mint-400'
    return 'bg-lavender-50 border-lavender-200 text-lavender-400'
  }

  const getIcon = () => {
    if (isError) return <ErrorIcon />
    if (isSuccess) return <SuccessIcon />
    if (isLoading) return <SpinnerIcon />
    return <InfoIcon />
  }

  return (
    <div
      className={`
        fixed bottom-6 right-6 z-50
        flex items-center gap-3 px-4 py-3
        bg-white rounded-xl border-2 shadow-soft-lg
        transform transition-all duration-300 ease-out
        ${getStyles()}
        ${isShowing ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}
      `}
      role="status"
      aria-live="polite"
    >
      <span className="flex-shrink-0">{getIcon()}</span>
      <p className="font-body text-sm font-medium">{message}</p>
      {(isSuccess || isError) && onDismiss && (
        <button
          onClick={onDismiss}
          className="flex-shrink-0 p-1 rounded hover:bg-white/50 transition-colors"
          aria-label="Dismiss"
        >
          <CloseIcon />
        </button>
      )}
    </div>
  )
}

export default Toast
