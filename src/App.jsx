import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { Agentation } from 'agentation'
import AuthPage from './pages/AuthPage'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import Toast from './components/ui/Toast'
import ErrorBoundary from './components/ErrorBoundary'
import LandingPage from './pages/LandingPage'

// Route-level code splitting for dashboard modules (keeps initial bundle minimal)
const DashboardLayout = lazy(() => import('./components/dashboard/DashboardLayout'))
const DashboardHome = lazy(() => import('./pages/dashboard/DashboardHome'))
const InstitutesPage = lazy(() => import('./pages/dashboard/InstitutesPage'))
const TeachersPage = lazy(() => import('./pages/dashboard/TeachersPage'))
const StudentsPage = lazy(() => import('./pages/dashboard/StudentsPage'))
const BatchesPage = lazy(() => import('./pages/dashboard/BatchesPage'))
const AttendancePage = lazy(() => import('./pages/dashboard/AttendancePage'))
const TestsPage = lazy(() => import('./pages/dashboard/TestsPage'))
const ResultsPage = lazy(() => import('./pages/dashboard/ResultsPage'))
const LeaderboardPage = lazy(() => import('./pages/dashboard/LeaderboardPage'))
const MaterialsPage = lazy(() => import('./pages/dashboard/MaterialsPage'))
const AnalyticsPage = lazy(() => import('./pages/dashboard/AnalyticsPage'))
const SubscriptionsPage = lazy(() => import('./pages/dashboard/SubscriptionsPage'))
const SettingsPage = lazy(() => import('./pages/dashboard/SettingsPage'))
const LogsPage = lazy(() => import('./pages/dashboard/LogsPage'))
const ProfilePage = lazy(() => import('./pages/dashboard/ProfilePage'))
const JoinBatch = lazy(() => import('./pages/dashboard/JoinBatch'))
const ActiveTestsPage = lazy(() => import('./pages/dashboard/ActiveTestsPage'))
const TestAttemptPage = lazy(() => import('./pages/dashboard/TestAttemptPage'))
const LecturesPage = lazy(() => import('./pages/dashboard/LecturesPage'))
const NoticesPage = lazy(() => import('./pages/dashboard/NoticesPage'))
const IntelliXDemo = lazy(() => import('./demo/IntelliXDemo'))

const RouteLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-8 h-8 border-2 border-neutral-300 border-t-black dark:border-neutral-700 dark:border-t-[#9FE870] rounded-full animate-spin" />
  </div>
)

const JoinRedirect = () => {
  const { code } = useParams()
  useEffect(() => {
    if (code) {
      sessionStorage.setItem('pendingJoinCode', code)
      window.location.href = '/dashboard'
    }
  }, [code])
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-dashboard-bg text-dashboard-text gap-4 px-6 text-center">
      <div className="w-10 h-10 border-4 border-dashboard-border border-t-dashboard-primary rounded-full animate-spin" />
      <p className="text-sm font-medium text-dashboard-text-secondary animate-pulse tracking-wide">
        Verifying your invitation code...
      </p>
    </div>
  )
}

const AppContent = () => {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/demo" element={<IntelliXDemo />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/register" element={<AuthPage />} />
        <Route path="/activate" element={<AuthPage />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardHome />} />

          {/* Protected Admin Routes */}
          <Route path="institutes" element={<ProtectedRoute allowedRoles={['master_admin']}><InstitutesPage /></ProtectedRoute>} />
          <Route path="teachers" element={<ProtectedRoute allowedRoles={['admin', 'master_admin']}><TeachersPage /></ProtectedRoute>} />
          <Route path="subscriptions" element={<ProtectedRoute allowedRoles={['admin', 'master_admin']}><SubscriptionsPage /></ProtectedRoute>} />
          <Route path="logs" element={<ProtectedRoute allowedRoles={['admin', 'master_admin']}><LogsPage /></ProtectedRoute>} />

          {/* Common Dashboard Routes */}
          <Route path="students" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'master_admin']}><StudentsPage /></ProtectedRoute>} />
          <Route path="batches" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><BatchesPage /></ProtectedRoute>} />
          <Route path="schedule" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><LecturesPage /></ProtectedRoute>} />
          <Route path="lectures" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><LecturesPage /></ProtectedRoute>} />
          <Route path="attendance" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><AttendancePage /></ProtectedRoute>} />
          <Route path="notices" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><NoticesPage /></ProtectedRoute>} />
          <Route path="resources" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><MaterialsPage /></ProtectedRoute>} />
          <Route path="materials" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><MaterialsPage /></ProtectedRoute>} />
          <Route path="analytics" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><AnalyticsPage /></ProtectedRoute>} />
          <Route path="tests" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student']}><TestsPage /></ProtectedRoute>} />
          <Route path="results" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><ResultsPage /></ProtectedRoute>} />
          <Route path="leaderboard" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><LeaderboardPage /></ProtectedRoute>} />
          <Route path="settings" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><SettingsPage /></ProtectedRoute>} />
          <Route path="profile" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'master_admin']}><ProfilePage /></ProtectedRoute>} />

          {/* Student Specific Routes */}
          <Route path="join" element={<ProtectedRoute allowedRoles={['student']}><JoinBatch /></ProtectedRoute>} />
          <Route path="join/:code" element={<ProtectedRoute allowedRoles={['student']}><JoinBatch /></ProtectedRoute>} />
          <Route path="active-tests" element={<ProtectedRoute allowedRoles={['student']}><ActiveTestsPage /></ProtectedRoute>} />
          <Route path="test-attempt/:testId" element={<ProtectedRoute allowedRoles={['student']}><TestAttemptPage /></ProtectedRoute>} />
        </Route>
        <Route path="/join/:code" element={<JoinRedirect />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  )
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <ThemeProvider>
            <Toast />
            <AppContent />
            {import.meta.env.DEV && <Agentation />}
          </ThemeProvider>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App
