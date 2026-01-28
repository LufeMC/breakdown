/**
 * Confetti utilities for celebration animations
 * Uses canvas-confetti library with pastel design system colors
 */

import confetti from 'canvas-confetti'

// Pastel colors from the design system
const PASTEL_COLORS = [
  '#E6E6FA', // lavender
  '#98FF98', // mint
  '#FFCBA4', // peach
  '#87CEEB', // sky
  '#FF7F50' // coral
]

/**
 * Small confetti burst for task completion
 */
export function fireTaskConfetti(): void {
  confetti({
    particleCount: 30,
    spread: 50,
    origin: { y: 0.7 },
    colors: PASTEL_COLORS,
    scalar: 0.8,
    gravity: 1.2
  })
}

/**
 * Medium confetti burst for Action Plan completion
 */
export function fireActionPlanConfetti(): void {
  confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.6 },
    colors: PASTEL_COLORS,
    scalar: 1
  })
}

/**
 * Large celebration confetti for quarterly goal completion
 * Fires multiple bursts for extra celebration
 */
export function fireQuarterlyGoalConfetti(): void {
  const duration = 2000
  const animationEnd = Date.now() + duration

  const interval = setInterval(() => {
    const timeLeft = animationEnd - Date.now()

    if (timeLeft <= 0) {
      clearInterval(interval)
      return
    }

    // Fire from left
    confetti({
      particleCount: 50,
      angle: 60,
      spread: 55,
      origin: { x: 0, y: 0.65 },
      colors: PASTEL_COLORS
    })

    // Fire from right
    confetti({
      particleCount: 50,
      angle: 120,
      spread: 55,
      origin: { x: 1, y: 0.65 },
      colors: PASTEL_COLORS
    })
  }, 250)
}

/**
 * Fire appropriate confetti based on completed goals
 * @param completedGoalIds - Array of goal IDs that were completed in the cascade
 * @param goalsById - Map of goal IDs to Goal objects
 */
export function fireCascadeConfetti(
  completedGoalIds: string[],
  goalsById: Record<string, { horizon: string }>
): void {
  // Check if any quarterly goal was completed
  const hasQuarterlyCompletion = completedGoalIds.some(
    (id) => goalsById[id]?.horizon === 'quarterly'
  )

  if (hasQuarterlyCompletion) {
    // Extra celebration for quarterly completion
    fireQuarterlyGoalConfetti()
  } else if (completedGoalIds.length > 0) {
    // Standard action plan confetti
    fireActionPlanConfetti()
  }
}
