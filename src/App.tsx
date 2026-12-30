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
            <Route path="command" element={<Tutor />} />
            <Route path="runs" element={<AgentCenter />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="files" element={<Reports />} />
            <Route path="scheduler" element={<Planner />} />
            <Route path="sources" element={<Documents />} />
            <Route path="metrics" element={<Analytics />} />
            <Route path="checks" element={<Assessments />} />
            <Route path="settings" element={<Settings />} />

            {/* Clean redirects from legacy URLs */}
            <Route path="tutor" element={<Navigate to="/app/command" replace />} />
            <Route path="agent" element={<Navigate to="/app/runs" replace />} />
            <Route path="reports" element={<Navigate to="/app/files" replace />} />
            <Route path="planner" element={<Navigate to="/app/scheduler" replace />} />
            <Route path="documents" element={<Navigate to="/app/sources" replace />} />
            <Route path="analytics" element={<Navigate to="/app/metrics" replace />} />
            <Route path="assessments" element={<Navigate to="/app/checks" replace />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
