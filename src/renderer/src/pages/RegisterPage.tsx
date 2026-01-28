/**
 * RegisterPage Component
 * Registration form for new users with email and password validation.
 */

import { useState, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '@renderer/lib/supabase'

// ============================================================================
// Types
// ============================================================================

interface FormData {
  email: string
  password: string
  confirmPassword: string
}

interface FormErrors {
  email?: string
  password?: string
  confirmPassword?: string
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
  } else if (data.password.length < 8) {
    errors.password = 'Password must be at least 8 characters'
  }

  // Confirm password validation
  if (!data.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password'
  } else if (data.password !== data.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match'
  }

  return errors
}

// ============================================================================
// Component
// ============================================================================

export function RegisterPage(): React.JSX.Element {
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    confirmPassword: ''
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState<Record<keyof FormData, boolean>>({
    email: false,
    password: false,
    confirmPassword: false
  })
  const [isLoading, setIsLoading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState(false)

  // Validate on data change
  const validationErrors = useMemo(() => validateForm(formData), [formData])

  const handleChange = useCallback(
    (field: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setFormData((prev) => ({ ...prev, [field]: e.target.value }))
      setSubmitError(null)
    },
    []
  )

  const handleBlur = useCallback((field: keyof FormData) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    setErrors(validationErrors)
  }, [validationErrors])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()

      // Mark all fields as touched
      setTouched({ email: true, password: true, confirmPassword: true })

      // Validate
      const formErrors = validateForm(formData)
      setErrors(formErrors)

      if (Object.keys(formErrors).length > 0) {
        return
      }

      setIsLoading(true)
      setSubmitError(null)

      try {
        const { error } = await supabase.auth.signUp({
          email: formData.email,
          password: formData.password
        })

        if (error) {
          throw error
        }

        setSubmitSuccess(true)
      } catch (error) {
        // Handle specific Supabase auth errors with user-friendly messages
        let errorMessage = 'Registration failed. Please try again.'

        if (error instanceof Error) {
          const message = error.message.toLowerCase()

          if (message.includes('already registered') || message.includes('already exists')) {
            errorMessage = 'An account with this email already exists.'
          } else if (message.includes('invalid email')) {
            errorMessage = 'Please enter a valid email address.'
          } else if (message.includes('password')) {
            errorMessage = 'Password does not meet requirements. Please use at least 8 characters.'
          } else if (message.includes('rate limit') || message.includes('too many')) {
            errorMessage = 'Too many attempts. Please try again later.'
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
    [formData]
  )

  // Show success message after registration
  if (submitSuccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-lavender-50 px-4">
        <div className="bg-white rounded-2xl shadow-soft-lg p-8 max-w-md w-full text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-mint-100 flex items-center justify-center">
            <svg
              className="w-8 h-8 text-mint-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="font-heading text-2xl font-bold text-gray-800 mb-2">
            Check your email
          </h2>
          <p className="font-body text-gray-600 mb-6">
            We sent a verification link to{' '}
            <span className="font-medium text-coral-300">{formData.email}</span>. Please click the
            link to verify your account.
          </p>
          <Link
            to="/login"
            className="inline-block px-6 py-3 rounded-lg font-body font-medium text-white
              bg-coral-300 hover:bg-coral-400 shadow-soft hover:shadow-soft-md
              transition-all duration-200"
          >
            Back to Login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-lavender-50 px-4">
      <div className="bg-white rounded-2xl shadow-soft-lg p-8 max-w-md w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-heading text-3xl font-bold text-coral-300 mb-2">Breakdown</h1>
          <p className="font-body text-gray-600">Create your account</p>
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
              placeholder="At least 8 characters"
              autoComplete="new-password"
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

          {/* Confirm Password field */}
          <div className="space-y-1.5">
            <label
              htmlFor="confirmPassword"
              className="block font-body text-sm font-medium text-gray-700"
            >
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange('confirmPassword')}
              onBlur={handleBlur('confirmPassword')}
              disabled={isLoading}
              placeholder="Confirm your password"
              autoComplete="new-password"
              className={`w-full px-4 py-3 rounded-lg border-2 bg-white
                placeholder-gray-400 text-gray-700 font-body
                focus:outline-none focus:ring-2 focus:ring-coral-100
                disabled:opacity-50 disabled:cursor-not-allowed
                transition-all duration-200
                ${
                  touched.confirmPassword && errors.confirmPassword
                    ? 'border-red-300 focus:border-red-400'
                    : 'border-lavender-200 focus:border-coral-300'
                }
              `}
            />
            {touched.confirmPassword && errors.confirmPassword && (
              <p className="text-sm text-red-500 font-body">{errors.confirmPassword}</p>
            )}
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
                Creating account...
              </span>
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        {/* Login link */}
        <p className="mt-6 text-center font-body text-gray-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-coral-300 hover:text-coral-400 font-medium transition-colors duration-200"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}

export default RegisterPage
