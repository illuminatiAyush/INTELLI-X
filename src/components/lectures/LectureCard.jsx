import { motion as Motion } from 'framer-motion'
import { Video, Clock, CheckCircle2, Play, AlertTriangle, Users, Calendar, Loader2 } from 'lucide-react'

const LectureCard = ({ lecture, role, onStatusChange, onOpenAttendance, onJoin, isJoining = false }) => {
  const isLive = lecture.status === 'live' || lecture.status === 'in_progress'
  const isScheduled = lecture.status === 'scheduled'
  const isCompleted = lecture.status === 'completed' || lecture.status === 'finished'
  const isCancelled = lecture.status === 'cancelled'
  const canManage = role === 'admin' || role === 'teacher'

  const statusBadge = () => {
    if (isLive) return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-500/10 text-red-400 text-[11px] font-bold rounded-full border border-red-500/20 animate-pulse">
        <span className="w-1.5 h-1.5 rounded-full bg-red-400" /> LIVE
      </span>
    )
    if (isScheduled) return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-500/10 text-amber-400 text-[11px] font-bold rounded-full border border-amber-500/20">
        <Clock className="w-3 h-3" /> Upcoming
      </span>
    )
    if (isCompleted) return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-500/10 text-green-400 text-[11px] font-bold rounded-full border border-green-500/20">
        <CheckCircle2 className="w-3 h-3" /> Done
      </span>
    )
    if (isCancelled) return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--border-subtle)] text-dashboard-text-secondary text-[11px] font-bold rounded-full border border-dashboard-border">
        <AlertTriangle className="w-3 h-3" /> Cancelled
      </span>
    )
  }

  const timeDisplay = () => {
    if (isScheduled && lecture.scheduled_at)
      return new Date(lecture.scheduled_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    if (isLive) return 'Live right now'
    if (isCompleted && lecture.end_time)
      return `Ended ${new Date(lecture.end_time).toLocaleDateString()}`
    if (isCancelled) return 'Cancelled'
    return '—'
  }

  return (
    <Motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex flex-col rounded-2xl border transition-all overflow-hidden ${
        isLive
          ? 'bg-emerald-500/5 border-emerald-500/35'
          : 'bg-dashboard-card border-dashboard-border hover:border-[var(--dashboard-border-hover,#94a3b8)] hover:shadow-md'
      }`}
      style={{ boxShadow: 'var(--dashboard-card-shadow, var(--shadow-card))' }}
    >
      {/* Card header */}
      <div className="p-5 flex-1">
        {/* Top row: icon + status badge */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
            isLive ? 'bg-emerald-500 text-zinc-950' : 'bg-lime-400/15 text-lime-600 dark:text-lime-400 border border-lime-400/25'
          }`}>
            <Video className="w-5 h-5" />
          </div>
          {statusBadge()}
        </div>

        {/* Title — truncated to 2 lines */}
        <h3
          className="text-sm font-bold text-dashboard-text leading-snug mb-1"
          style={{
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {lecture.title}
        </h3>

        {/* Batch */}
        <p className="text-xs text-dashboard-text-secondary mb-3">
          {lecture.batches?.name || lecture.batch_name || 'Unknown Batch'}
        </p>

        {/* Time */}
        <div className="flex items-center gap-1.5 text-xs text-dashboard-text-muted">
          <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{timeDisplay()}</span>
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-dashboard-border" />

      {/* Actions */}
      <div className="p-3 flex gap-2">
        {isScheduled && canManage && (
          <>
            <button
              onClick={() => onStatusChange(lecture.id, 'live')}
              className="flex-1 py-2 bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all active:scale-95"
            >
              <Play className="w-3.5 h-3.5" /> Start
            </button>
            <button
              onClick={() => onStatusChange(lecture.id, 'cancelled')}
              className="py-2 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold rounded-lg transition-all"
            >
              Cancel
            </button>
          </>
        )}

        {isLive && canManage && (
          <div className="flex flex-col gap-2 w-full">
            <div className="flex gap-2">
              <button
                onClick={() => onOpenAttendance()}
                className="flex-1 py-2 bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <Users className="w-3.5 h-3.5" /> Mark Attendance
              </button>
              <button
                onClick={() => onStatusChange(lecture.id, 'completed')}
                className="flex-1 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold rounded-lg transition-all active:scale-95"
              >
                Finish
              </button>
            </div>
          </div>
        )}

        {isLive && role === 'student' && (
          <button
            className="w-full py-2 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={() => onJoin && onJoin(lecture)}
            disabled={isJoining}
          >
            {isJoining ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Joining...
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                Join Live Class
              </>
            )}
          </button>
        )}

        {isScheduled && role === 'student' && (
          <div className="w-full py-2 bg-dashboard-border-light border border-dashboard-border text-dashboard-text-muted text-xs font-semibold rounded-lg flex items-center justify-center">
            Waiting to start…
          </div>
        )}

        {(isCompleted || isCancelled) && canManage && (
          <button
            onClick={() => onOpenAttendance()}
            className="w-full py-2 bg-lime-400/15 hover:bg-lime-400/25 text-lime-600 dark:text-lime-400 border border-lime-400/25 text-xs font-bold rounded-lg transition-all"
          >
            View / Edit Attendance
          </button>
        )}

        {(isCompleted || isCancelled) && role === 'student' && (
          <div className="w-full py-2 bg-dashboard-border-light border border-dashboard-border text-dashboard-text-muted text-xs font-semibold rounded-lg flex items-center justify-center">
            {isCompleted ? 'Class ended' : 'Cancelled'}
          </div>
        )}
      </div>
    </Motion.div>
  )
}

export default LectureCard
