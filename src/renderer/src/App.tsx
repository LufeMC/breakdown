import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { RegisterPage, LoginPage } from '@renderer/pages'
import { AuthProvider, BreakdownProvider } from '@renderer/contexts'
import { Layout, ProtectedRoute } from '@renderer/components'

/**
 * Placeholder pages for routes that will be implemented in future stories.
 * These show a simple message indicating the page is coming soon.
 */
function KanbanPage(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="bg-white rounded-2xl shadow-soft-lg p-8 text-center max-w-md">
        <h1 className="font-heading text-2xl font-bold text-coral-300 mb-2">Kanban Board</h1>
        <p className="font-body text-lavender-400">
          Your Action Plans will appear here. Coming soon!
        </p>
      </div>
    </div>
  )
}

function GoalsPage(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="bg-white rounded-2xl shadow-soft-lg p-8 text-center max-w-md">
        <h1 className="font-heading text-2xl font-bold text-sky-300 mb-2">Goals</h1>
        <p className="font-body text-lavender-400">
          Your goal hierarchy will appear here. Coming soon!
        </p>
      </div>
    </div>
  )
}

function MyDayPage(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="bg-white rounded-2xl shadow-soft-lg p-8 text-center max-w-md">
        <h1 className="font-heading text-2xl font-bold text-peach-300 mb-2">My Day</h1>
        <p className="font-body text-lavender-400">
          Your daily recommendations will appear here. Coming soon!
        </p>
      </div>
    </div>
  )
}

function WeeklyReviewPage(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <div className="bg-white rounded-2xl shadow-soft-lg p-8 text-center max-w-md">
        <h1 className="font-heading text-2xl font-bold text-mint-300 mb-2">Weekly Review</h1>
        <p className="font-body text-lavender-400">
          Your weekly summary and insights will appear here. Coming soon!
        </p>
      </div>
    </div>
  )
}

/**
 * Protected routes wrapped with Layout.
 * Only accessible when authenticated.
 */
function ProtectedApp(): React.JSX.Element {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<KanbanPage />} />
        <Route path="/goals" element={<GoalsPage />} />
        <Route path="/my-day" element={<MyDayPage />} />
        <Route path="/weekly-review" element={<WeeklyReviewPage />} />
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
