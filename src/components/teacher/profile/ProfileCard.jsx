import { motion as Motion } from 'framer-motion'
import { BookOpen, Briefcase, Phone, Mail, Pencil } from 'lucide-react'

const InfoItem = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-dashboard-border bg-dashboard-bg">
    <div className="p-2 rounded-lg bg-dashboard-card border border-dashboard-border text-dashboard-text-secondary flex-shrink-0 mt-0.5">
      <Icon className="w-4 h-4" />
    </div>
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-widest font-bold text-dashboard-text-muted mb-0.5">{label}</p>
      <p className="text-sm font-semibold text-dashboard-text truncate">{value || 'Not set'}</p>
    </div>
  </div>
)

const Skeleton = () => (
  <div className="dashboard-card animate-pulse space-y-4">
    <div className="flex items-center gap-5">
      <div className="w-16 h-16 rounded-2xl bg-dashboard-border-light" />
      <div className="space-y-2 flex-1">
        <div className="h-5 w-40 rounded bg-dashboard-border-light" />
        <div className="h-4 w-24 rounded bg-dashboard-border-light" />
      </div>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-dashboard-border">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-16 rounded-xl bg-dashboard-border-light" />
      ))}
    </div>
  </div>
)

const ProfileCard = ({ profile, user, teacher, role, loading, onEdit }) => {
  if (loading) return <Skeleton />

  const displayName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : teacher?.name || user?.email?.split('@')[0] || 'Teacher'

  return (
    <Motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="dashboard-card"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-2xl bg-dashboard-border-light border border-dashboard-border flex items-center justify-center text-dashboard-text text-2xl font-bold flex-shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-dashboard-text truncate">{displayName}</h2>
            <div className="flex items-center gap-2.5 mt-1.5">
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-md bg-dashboard-border-light text-dashboard-text-secondary border border-dashboard-border capitalize">
                {role || 'Teacher'}
              </span>
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                Active
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={onEdit}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-dashboard-card text-dashboard-text border border-dashboard-border hover:bg-dashboard-border-light text-sm font-semibold transition-all active:scale-[0.97]"
        >
          <Pencil className="w-4 h-4" />
          <span className="hidden sm:inline">Edit Profile</span>
        </button>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-6 border-t border-dashboard-border">
        <InfoItem icon={BookOpen} label="Subject" value={teacher?.subject} />
        <InfoItem icon={Briefcase} label="Experience" value={teacher?.experience ? `${teacher.experience} years` : null} />
        <InfoItem icon={Phone} label="Phone" value={teacher?.phone} />
        <InfoItem icon={Mail} label="Email" value={user?.email} />
      </div>
    </Motion.div>
  )
}

export default ProfileCard
