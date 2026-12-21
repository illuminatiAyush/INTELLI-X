import { motion as Motion } from 'framer-motion'
import { ArrowUp, ArrowDown } from 'lucide-react'

const SubjectCard = ({ label, subject, isStrength }) => {
  const accent = isStrength
    ? {
        text: 'text-lime-700 dark:text-lime-400',
        bg: 'bg-lime-600 dark:bg-lime-400',
        barBg: 'bg-dashboard-border-light',
        iconBg: 'bg-lime-500/15 border border-lime-500/25',
      }
    : {
        text: 'text-amber-600 dark:text-amber-400',
        bg: 'bg-amber-500',
        barBg: 'bg-dashboard-border-light',
        iconBg: 'bg-amber-500/15 border border-amber-500/25',
      }
  const Icon = isStrength ? ArrowUp : ArrowDown

  return (
    <div className="dashboard-card transition-all">
      <div className="flex items-center gap-2 mb-4">
        <div className={`p-2 rounded-lg ${accent.iconBg} ${accent.text}`}>
          <Icon className="w-4 h-4" />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider text-dashboard-text-secondary">{label}</span>
      </div>

      <p className="text-xl font-bold text-dashboard-text mb-1">{subject.name}</p>
      <p className={`text-sm font-semibold ${accent.text} mb-3`}>{subject.avg}%</p>

      {/* Progress bar */}
      <div className={`w-full h-2 rounded-full ${accent.barBg}`}>
        <Motion.div
          initial={{ width: 0 }}
          animate={{ width: `${subject.avg}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className={`h-full rounded-full ${accent.bg}`}
        />
      </div>
    </div>
  )
}

const Skeleton = () => (
  <div className="rounded-2xl border border-gray-200/60 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900 p-6 animate-pulse">
    <div className="h-4 w-28 rounded bg-[var(--border-subtle)] mb-4" />
    <div className="h-6 w-20 rounded bg-[var(--border-subtle)] mb-2" />
    <div className="h-3 w-12 rounded bg-[var(--border-subtle)] mb-3" />
    <div className="h-2 w-full rounded-full bg-[var(--border-subtle)]" />
  </div>
)

const StrengthWeak = ({ subjects, loading }) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Skeleton />
        <Skeleton />
      </div>
    )
  }

  if (!subjects || (!subjects.strong && !subjects.weak)) {
    return (
      <div className="dashboard-card p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-lime-500/15 text-lime-600 dark:text-lime-400 flex items-center justify-center mx-auto mb-4 border border-lime-500/25">
          <ArrowUp className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-dashboard-text mb-1">No Subject Insights Yet</h3>
        <p className="text-dashboard-text-secondary text-xs font-medium max-w-[220px] mx-auto leading-relaxed">
          Complete your first few tests to see which subjects are your strengths and which need more focus.
        </p>
      </div>
    )
  }

  return (
    <Motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="grid grid-cols-1 sm:grid-cols-2 gap-4"
    >
      {subjects.strong ? (
        <SubjectCard label="Strongest Subject" subject={subjects.strong} isStrength />
      ) : (
        <div className="dashboard-card opacity-60">
          <p className="text-xs font-semibold text-dashboard-text-secondary uppercase">Strongest Subject</p>
          <p className="text-sm font-medium text-dashboard-text mt-2">Insufficient data</p>
        </div>
      )}
      
      {subjects.weak ? (
        <SubjectCard label="Weakest Subject" subject={subjects.weak} isStrength={false} />
      ) : (
        <div className="dashboard-card opacity-60">
          <p className="text-xs font-semibold text-dashboard-text-secondary uppercase">Weakest Subject</p>
          <p className="text-sm font-medium text-dashboard-text mt-2">Insufficient data</p>
        </div>
      )}
    </Motion.div>
  )
}

export default StrengthWeak

