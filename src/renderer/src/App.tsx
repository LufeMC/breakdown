import { useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import {
  RegisterPage,
  LoginPage,
  GoalsPage,
  KanbanPage,
  MyDayPage,
  ActionPlanDetailPage,
  WeeklyReviewPage
} from '@renderer/pages'
import { AuthProvider, BreakdownProvider, useAuth } from '@renderer/contexts'
import { Layout, ProtectedRoute } from '@renderer/components'
import { useTrayIntegration } from '@renderer/hooks'
import { useRecurringGoalsStore, useActionPlansStore } from '@renderer/stores'

/**
 * Protected routes wrapped with Layout.
 * Only accessible when authenticated.
 */
function ProtectedApp(): React.JSX.Element {
  const { user } = useAuth()
  const { fetchTemplates, generateTodayInstances } = useRecurringGoalsStore()
  const { fetchActionPlans } = useActionPlansStore()
  const hasGeneratedInstances = useRef(false)

  // Integrate with Electron system tray for badge updates and navigation
  useTrayIntegration()

  // Generate recurring goal instances on app startup
  useEffect(() => {
    async function generateRecurringInstances() {
      if (!user?.id || hasGeneratedInstances.current) return

      hasGeneratedInstances.current = true

      // Fetch templates first
      await fetchTemplates(user.id)

      // Generate any due instances for today
      const newGoals = await generateTodayInstances(user.id)
      
      if (newGoals.length > 0) {
        // Refresh action plans to include the new ones
        await fetchActionPlans(user.id)
        console.log(`Generated ${newGoals.length} recurring goal instances for today`)
      }
    }

    generateRecurringInstances()
  }, [user?.id, fetchTemplates, generateTodayInstances, fetchActionPlans])

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<KanbanPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/my-day" element={<MyDayPage />} />
        <Route path="/weekly-review" element={<WeeklyReviewPage />} />
        <Route path="/action-plan/:id" element={<ActionPlanDetailPage />} />
      </Routes>
    </Layout>
  )
}

function App(): React.JSX.Element {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BreakdownProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />

            {/* Protected routes with layout */}
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <ProtectedApp />
                </ProtectedRoute>
              }
            />
          </Routes>
        </BreakdownProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
