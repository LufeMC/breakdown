import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { RegisterPage, LoginPage } from '@renderer/pages'

function HomePage(): React.JSX.Element {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-lavender-50">
      <div className="bg-white rounded-lg shadow-soft-lg p-8 text-center">
        <h1 className="font-heading text-3xl font-bold text-coral-300 mb-2">Breakdown</h1>
        <p className="font-body text-sky-400">Personal Goal Management</p>
      </div>
    </div>
  )
}

function App(): React.JSX.Element {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
