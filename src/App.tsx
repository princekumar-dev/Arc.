import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AmbientThemeEngine } from './components/AmbientThemeEngine'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/Toast'
import { getAuthToken } from './lib/api'
import Landing from './pages/Landing'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Dashboard from './pages/app/Dashboard'
import Planner from './pages/app/Planner'
import AgentCenter from './pages/app/AgentCenter'
import Tutor from './pages/app/Tutor'
import Documents from './pages/app/Documents'
import Assessments from './pages/app/Assessments'
import Analytics from './pages/app/Analytics'
import Approvals from './pages/app/Approvals'
import Reports from './pages/app/Reports'
import Settings from './pages/app/Settings'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = getAuthToken()
  if (!token) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <ToastProvider>
      <AmbientThemeEngine />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="planner" element={<Planner />} />
            <Route path="agent" element={<AgentCenter />} />
            <Route path="tutor" element={<Tutor />} />
            <Route path="documents" element={<Documents />} />
            <Route path="assessments" element={<Assessments />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
