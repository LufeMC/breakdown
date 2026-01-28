/**
 * Energy Selector Component
 *
 * A component for selecting and displaying the user's daily energy level.
 * Features three battery icons (low, medium, high) with animated fill effects.
 * Used in the header and as a modal prompt when the user first opens the app.
 */

import { useState } from 'react'
import type { EnergyLevel } from '@renderer/types/database'

// ============================================================================
// Types
// ============================================================================

export interface EnergySelectorProps {
  /** Currently selected energy level (null if not set) */
  value?: EnergyLevel | null
  /** Callback when energy level is selected */
  onSelect: (level: EnergyLevel) => void | Promise<void>
  /** Whether the selector is in a saving state */
  isSaving?: boolean
  /** Whether to show labels below the icons */
  showLabels?: boolean
  /** Size variant of the batteries */
  size?: 'sm' | 'md' | 'lg'
}

export interface EnergySelectorModalProps {
  /** Whether the modal is open */
  isOpen: boolean
  /** Callback when modal is closed */
  onClose: () => void
  /** Callback when energy level is selected */
  onSelect: (level: EnergyLevel) => void | Promise<void>
  /** Whether the selector is in a saving state */
  isSaving?: boolean
}

// ============================================================================
// Constants
// ============================================================================

interface EnergyOption {
  level: EnergyLevel
  label: string
  description: string
  bars: number
  colors: {
    fill: string
    border: string
    bg: string
    bgHover: string
    text: string
  }
}

const ENERGY_OPTIONS: EnergyOption[] = [
  {
    level: 'low',
    label: 'Low',
    description: 'Taking it easy today',
    bars: 1,
    colors: {
      fill: 'bg-coral-300',
      border: 'border-coral-300',
      bg: 'bg-coral-50',
      bgHover: 'hover:bg-coral-100',
      text: 'text-coral-400'
    }
  },
  {
    level: 'medium',
    label: 'Medium',
    description: 'Ready for some focus',
    bars: 2,
    colors: {
      fill: 'bg-peach-300',
      border: 'border-peach-300',
      bg: 'bg-peach-50',
      bgHover: 'hover:bg-peach-100',
      text: 'text-peach-400'
    }
  },
  {
    level: 'high',
    label: 'High',
    description: 'Full power mode!',
    bars: 3,
    colors: {
      fill: 'bg-mint-300',
      border: 'border-mint-300',
      bg: 'bg-mint-50',
      bgHover: 'hover:bg-mint-100',
      text: 'text-mint-400'
    }
  }
]

// ============================================================================
// Battery Icon Component
// ============================================================================

interface BatteryIconProps {
  bars: number
  maxBars?: number
  fillColor: string
  borderColor: string
  size?: 'sm' | 'md' | 'lg'
  animated?: boolean
}

function BatteryIcon({
  bars,
  maxBars = 3,
  fillColor,
  borderColor,
  size = 'md',
  animated = false
}: BatteryIconProps): React.JSX.Element {
  // Size configurations
  const sizes = {
    sm: { width: 'w-8', height: 'h-5', bar: 'w-1.5 h-2.5', gap: 'gap-0.5', cap: 'w-1 h-2.5' },
    md: { width: 'w-12', height: 'h-7', bar: 'w-2 h-4', gap: 'gap-1', cap: 'w-1.5 h-3.5' },
    lg: { width: 'w-16', height: 'h-9', bar: 'w-3 h-5', gap: 'gap-1', cap: 'w-2 h-4' }
  }

  const sizeConfig = sizes[size]

  return (
    <div className="flex items-center">
      {/* Battery body */}
      <div
        className={`
        flex items-center ${sizeConfig.gap}
        border-2 ${borderColor} rounded-md p-1
        ${sizeConfig.width} ${sizeConfig.height}
        justify-center
      `}
      >
        {Array.from({ length: maxBars }).map((_, index) => {
          const isFilled = index < bars
          return (
            <div
              key={index}
              className={`
                ${sizeConfig.bar} rounded-sm
                transition-all duration-300 ease-in-out
                ${isFilled ? fillColor : 'bg-lavender-100'}
                ${animated && isFilled ? 'animate-pulse' : ''}
              `}
              style={
                animated && isFilled
                  ? {
                      animationDelay: `${index * 150}ms`,
                      animationDuration: '1.5s'
                    }
                  : undefined
              }
            />
          )
        })}
      </div>
      {/* Battery cap */}
      <div className={`${sizeConfig.cap} ${fillColor} rounded-r-sm ml-0.5`} />
    </div>
  )
}

// ============================================================================
// Energy Selector Component
// ============================================================================

/**
 * EnergySelector - A row of three battery icons for selecting energy level
 *
 * @example
 * ```tsx
 * <EnergySelector
 *   value={energyLevel}
 *   onSelect={handleSelectEnergy}
 *   showLabels
 * />
 * ```
 */
export function EnergySelector({
  value,
  onSelect,
  isSaving = false,
  showLabels = false,
  size = 'md'
}: EnergySelectorProps): React.JSX.Element {
  const [pendingLevel, setPendingLevel] = useState<EnergyLevel | null>(null)

  const handleSelect = async (level: EnergyLevel) => {
    if (isSaving || pendingLevel) return

    setPendingLevel(level)
    try {
      await onSelect(level)
    } finally {
      setPendingLevel(null)
    }
  }

  return (
    <div className={`flex items-center ${size === 'lg' ? 'gap-6' : 'gap-4'}`}>
      {ENERGY_OPTIONS.map((option) => {
        const isSelected = value === option.level
        const isPending = pendingLevel === option.level
        const isDisabled = isSaving || (pendingLevel !== null && pendingLevel !== option.level)

        return (
          <button
            key={option.level}
            onClick={() => handleSelect(option.level)}
            disabled={isDisabled}
            className={`
              flex flex-col items-center gap-2 p-3 rounded-xl
              transition-all duration-200
              ${isSelected ? `${option.colors.bg} ring-2 ${option.colors.border} shadow-soft` : 'bg-white/50 hover:bg-white/80'}
              ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              ${isPending ? 'scale-95' : 'hover:scale-105'}
            `}
            aria-label={`${option.label} energy`}
            aria-pressed={isSelected}
          >
            <BatteryIcon
              bars={option.bars}
              fillColor={option.colors.fill}
              borderColor={option.colors.border}
              size={size}
              animated={isSelected || isPending}
            />
            {showLabels && (
              <span
                className={`
                text-sm font-medium
                ${isSelected ? option.colors.text : 'text-lavender-300'}
              `}
              >
                {option.label}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// ============================================================================
// Energy Selector Modal Component
// ============================================================================

/**
 * EnergySelectorModal - A modal for prompting the user to set their energy level
 *
 * @example
 * ```tsx
 * <EnergySelectorModal
 *   isOpen={showEnergyPrompt}
 *   onClose={() => setShowEnergyPrompt(false)}
 *   onSelect={handleSelectEnergy}
 * />
 * ```
 */
export function EnergySelectorModal({
  isOpen,
  onClose,
  onSelect,
  isSaving = false
}: EnergySelectorModalProps): React.JSX.Element | null {
  const [pendingLevel, setPendingLevel] = useState<EnergyLevel | null>(null)

  if (!isOpen) return null

  const handleSelect = async (level: EnergyLevel) => {
    if (isSaving || pendingLevel) return

    setPendingLevel(level)
    try {
      await onSelect(level)
      onClose()
    } catch (error) {
      console.error('Failed to set energy level:', error)
    } finally {
      setPendingLevel(null)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-lavender-400/30 backdrop-blur-sm"
        onClick={!isSaving ? onClose : undefined}
      />

      {/* Modal */}
      <div className="relative bg-white rounded-2xl shadow-soft-xl p-8 max-w-md w-full mx-4 animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-peach-100 to-coral-100 rounded-full flex items-center justify-center">
            <span className="text-3xl">⚡</span>
          </div>
          <h2 className="font-heading text-2xl font-bold text-lavender-400 mb-2">
            How's your energy today?
          </h2>
          <p className="text-lavender-300 text-sm">
            This helps us recommend tasks that match your capacity
          </p>
        </div>

        {/* Energy Options */}
        <div className="flex flex-col gap-3 mb-6">
          {ENERGY_OPTIONS.map((option) => {
            const isPending = pendingLevel === option.level
            const isDisabled = isSaving || (pendingLevel !== null && pendingLevel !== option.level)

            return (
              <button
                key={option.level}
                onClick={() => handleSelect(option.level)}
                disabled={isDisabled}
                className={`
                  flex items-center gap-4 p-4 rounded-xl
                  transition-all duration-200
                  ${option.colors.bg} ${option.colors.bgHover}
                  ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                  ${isPending ? 'ring-2 ' + option.colors.border + ' scale-[0.98]' : 'hover:scale-[1.02]'}
                  border-2 border-transparent hover:border-${option.level === 'low' ? 'coral' : option.level === 'medium' ? 'peach' : 'mint'}-200
                `}
                aria-label={`Select ${option.label} energy`}
              >
                <BatteryIcon
                  bars={option.bars}
                  fillColor={option.colors.fill}
                  borderColor={option.colors.border}
                  size="md"
                  animated={isPending}
                />
                <div className="flex-1 text-left">
                  <div className={`font-medium ${option.colors.text}`}>{option.label}</div>
                  <div className="text-sm text-lavender-300">{option.description}</div>
                </div>
                {isPending && (
                  <div className="w-5 h-5">
                    <svg
                      className="animate-spin text-lavender-300"
                      viewBox="0 0 24 24"
                      fill="none"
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
                  </div>
                )}
              </button>
            )
          })}
        </div>

        {/* Skip button */}
        <button
          onClick={onClose}
          disabled={isSaving}
          className={`
            w-full py-2 text-sm text-lavender-300
            hover:text-lavender-400 transition-colors
            ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          Skip for now
        </button>
      </div>
    </div>
  )
}

export default EnergySelector
