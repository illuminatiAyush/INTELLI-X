import { useState } from 'react'
import { motion as Motion } from 'framer-motion'
import { BarChart3, Lock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useAppQuery } from '../../hooks/useAppQuery'

// ── Teacher profile imports ──────────────────────────────────────────
import {
  fetchTeacherRecord,
  fetchTeacherBatches,
} from '../../services/teacherProfileService'
import ProfileCard from '../../components/teacher/profile/ProfileCard'
import EditProfileModal from '../../components/teacher/profile/EditProfileModal'
import BatchesList from '../../components/teacher/profile/BatchesList'

// ── Shared ───────────────────────────────────────────────────────────
import ChangePassword from '../../components/profile/ChangePassword'

// ═══════════════════════════════════════════════════════════════════════
// Student Profile View
// ═══════════════════════════════════════════════════════════════════════
const StudentProfileView = ({ user, profile, role }) => {
  const displayName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : user?.email?.split('@')[0] || 'Student'

  return (
    <>
      {/* User Card */}
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="dashboard-card"
      >
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold flex-shrink-0 bg-dashboard-border-light text-dashboard-text border border-dashboard-border">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-dashboard-text truncate">{displayName}</h2>
            <div className="flex items-center gap-2.5 mt-1.5">
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-md bg-dashboard-border-light text-dashboard-text-secondary border border-dashboard-border capitalize">
                {role || 'Student'}
              </span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                Active
              </span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-dashboard-border">
          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-bold text-dashboard-text-muted">First Name</span>
            <p className="text-sm font-semibold text-dashboard-text">{profile?.first_name || 'Not set'}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-bold text-dashboard-text-muted">Last Name</span>
            <p className="text-sm font-semibold text-dashboard-text">{profile?.last_name || 'Not set'}</p>
          </div>
          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-widest font-bold text-dashboard-text-muted">Email</span>
            <p className="text-sm font-semibold text-dashboard-text truncate">{user?.email || 'Not set'}</p>
          </div>
        </div>
      </Motion.div>

      {/* Password Change Section */}
      <div className="dashboard-card">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-dashboard-border-light text-dashboard-text border border-dashboard-border">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-semibold text-dashboard-text">Change Password</h2>
        </div>
        <ChangePassword />
      </div>

      {/* Quick Stats Note */}
      <Motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="dashboard-card flex items-center gap-3"
      >
        <div className="p-2 rounded-lg bg-lime-500/15 text-lime-600 dark:text-lime-400">
          <BarChart3 className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-bold text-dashboard-text">Performance Analytics</h3>
      </Motion.div>
    </>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// Teacher Profile View
// ═══════════════════════════════════════════════════════════════════════
const TeacherProfileView = ({ user, profile, role }) => {
  const { data: teacherData, loading: tLoading, refetch } = useAppQuery(`teacher-profile-data-${user?.id}`, async () => {
    if (!user) return null
    const [teacher, batches] = await Promise.all([
      fetchTeacherRecord(user.id),
      fetchTeacherBatches(user.id),
    ])
    return { teacher, batches }
  }, { enabled: !!user })

  const loading = tLoading && !teacherData
  const teacher = teacherData?.teacher || null
  const batches = teacherData?.batches || []
  const [editOpen, setEditOpen] = useState(false)

  const handleSaved = () => {
    refetch()
  }


  return (
    <>
      <ProfileCard
        profile={profile}
        user={user}
        teacher={teacher}
        role={role}
        loading={loading}
        onEdit={() => setEditOpen(true)}
      />

      <BatchesList batches={batches} loading={loading} />

      <ChangePassword />

      <EditProfileModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        teacher={teacher}
        profile={profile}
        onSaved={handleSaved}
      />
    </>
  )
}

// ═══════════════════════════════════════════════════════════════════════
// Profile Page (Role-Aware Router)
// ═══════════════════════════════════════════════════════════════════════
const ProfilePage = () => {
  const { user, profile, role } = useAuth()

  const isTeacher = role === 'teacher'

  return (
    <div className="space-y-8">
      <div>
        <Motion.h1
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
        >
          My Profile
        </Motion.h1>
      </div>

      {isTeacher ? (
        <TeacherProfileView user={user} profile={profile} role={role} />
      ) : (
        <StudentProfileView user={user} profile={profile} role={role} />
      )}
    </div>
  )
}

export default ProfilePage

