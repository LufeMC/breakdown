/**
 * LoginPage Component
 * Login form for returning users with email and password authentication.
 */

import { useState, useCallback, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@renderer/lib/supabase'

// ============================================================================
// Types
// ============================================================================

interface FormData {
  email: string
  password: string
  rememberMe: boolean
}

interface FormErrors {
  email?: string
  password?: string
}

// ============================================================================
// Validation Helpers
// ============================================================================

function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

function validateForm(data: FormData): FormErrors {
  const errors: FormErrors = {}

  // Email validation
  if (!data.email.trim()) {
    errors.email = 'Email is required'
  } else if (!isValidEmail(data.email)) {
    errors.email = 'Please enter a valid email address'
  }

  // Password validation
  if (!data.password) {
    errors.password = 'Password is required'
  }

  return errors
}

// ============================================================================
// Component
// ============================================================================

export function LoginPage(): React.JSX.Element {
  const navigate = useNavigate()
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    rememberMe: false
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState<Record<'email' | 'password', boolean>>({
    email: false,
    password: false
  })
  const [isLoading, setIsLoading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Validate on data change
  const validationErrors = useMemo(() => validateForm(formData), [formData])

  const handleChange = useCallback(
    (field: 'email' | 'password') => (e: React.ChangeEvent<HTMLInputElement>) => {
      setFormData((prev) => ({ ...prev, [field]: e.target.value }))
      setSubmitError(null)
    },
    []
  )

  const handleCheckboxChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, rememberMe: e.target.checked }))
  }, [])

  const handleBlur = useCallback(
    (field: 'email' | 'password') => () => {
      setTouched((prev) => ({ ...prev, [field]: true }))
      setErrors(validationErrors)
    },
    [validationErrors]
  )

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()

      // Mark all fields as touched
      setTouched({ email: true, password: true })

      // Validate
      const formErrors = validateForm(formData)
      setErrors(formErrors)

      if (Object.keys(formErrors).length > 0) {
        return
      }

      setIsLoading(true)
      setSubmitError(null)

      try {
        // Store remember me preference for session persistence
        if (formData.rememberMe) {
          localStorage.setItem('breakdown-remember-me', 'true')
        } else {
          localStorage.removeItem('breakdown-remember-me')
        }

        // Authenticate with Supabase
        const { error } = await supabase.auth.signInWithPassword({
          email: formData.email.trim(),
          password: formData.password
        })

        if (error) {
          throw error
        }

        // Success - redirect to Kanban board (home page)
        navigate('/')
      } catch (error) {
        let errorMessage = 'Login failed. Please try again.'

        if (error instanceof Error) {
          const message = error.message.toLowerCase()

          if (message.includes('invalid login credentials') || message.includes('invalid')) {
            errorMessage = 'Invalid email or password. Please try again.'
          } else if (message.includes('email not confirmed')) {
            errorMessage = 'Please verify your email address before logging in.'
          } else if (message.includes('rate limit') || message.includes('too many requests')) {
            errorMessage = 'Too many login attempts. Please wait a moment and try again.'
          } else if (message.includes('network') || message.includes('fetch')) {
            errorMessage = 'Network error. Please check your connection and try again.'
          } else {
            errorMessage = error.message
          }
        }

        setSubmitError(errorMessage)
      } finally {
        setIsLoading(false)
      }
    },
    [formData, navigate]
  )

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-lavender-50 px-4">
      <div className="bg-white rounded-2xl shadow-soft-lg p-8 max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-heading text-3xl font-bold text-coral-300 mb-2">Breakdown</h1>
          <p className="font-body text-gray-600">Welcome back!</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email field */}
          <div className="space-y-1.5">
            <label htmlFor="email" className="block font-body text-sm font-medium text-gray-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={formData.email}
              onChange={handleChange('email')}
              onBlur={handleBlur('email')}
              disabled={isLoading}
              placeholder="you@example.com"
              autoComplete="email"
              className={`w-full px-4 py-3 rounded-lg border-2 bg-white
                placeholder-gray-400 text-gray-700 font-body
                focus:outline-none focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200
                ${
                  touched.email && errors.email
                    ? 'border-red-300 focus:border-red-400'
                    : 'border-lavender-200 focus:border-coral-300'
                }
              `}
            />
            {touched.email && errors.email && (
              <p className="text-sm text-red-500 font-body">{errors.email}</p>
            )}
          </div>

          {/* Password field */}
          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block font-body text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={formData.password}
              onChange={handleChange('password')}
              onBlur={handleBlur('password')}
              disabled={isLoading}
              placeholder="Enter your password"
              autoComplete="current-password"
              className={`w-full px-4 py-3 rounded-lg border-2 bg-white
                placeholder-gray-400 text-gray-700 font-body
                focus:outline-none focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200
                ${
                  touched.password && errors.password
                    ? 'border-red-300 focus:border-red-400'
                    : 'border-lavender-200 focus:border-coral-300'
                }
              `}
            />
            {touched.password && errors.password && (
              <p className="text-sm text-red-500 font-body">{errors.password}</p>
            )}
          </div>

          {/* Remember me and Forgot password row */}
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.rememberMe}
                onChange={handleCheckboxChange}
                disabled={isLoading}
                className="w-4 h-4 rounded border-2 border-lavender-200
                  text-coral-300 focus:ring-2 focus:ring-coral-100 focus:ring-offset-0
                  disabled:opacity-50 disabled:cursor-not-allowed
                  transition-all duration-200"
              />
              <span className="font-body text-sm text-gray-600">Remember me</span>
            </label>
            <Link
              to="/forgot-password"
              className="font-body text-sm text-coral-300 hover:text-coral-400
                font-medium transition-colors duration-200"
            >
              Forgot password?
            </Link>
          </div>

          {/* Submit error */}
          {submitError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200">
              <p className="text-sm text-red-600 font-body">{submitError}</p>
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={isLoading}
            className={`w-full py-3 rounded-lg font-body font-medium text-white
              transition-all duration-200
              ${
                isLoading
                  ? 'bg-gray-300 cursor-not-allowed'
                  : 'bg-coral-300 hover:bg-coral-400 shadow-soft hover:shadow-soft-md'
              }
            `}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Signing in...
              </span>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        {/* Register link */}
        <p className="mt-6 text-center font-body text-gray-600">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="text-coral-300 hover:text-coral-400 font-medium transition-colors duration-200"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  )
}

export default LoginPage
