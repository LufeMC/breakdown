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
import { AuthProvider, BreakdownProvider } from '@renderer/contexts'
import { Layout, ProtectedRoute } from '@renderer/components'
import { useTrayIntegration } from '@renderer/hooks'

/**
 * Protected routes wrapped with Layout.
 * Only accessible when authenticated.
 */
function ProtectedApp(): React.JSX.Element {
  // Integrate with Electron system tray for badge updates and navigation
  useTrayIntegration()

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
