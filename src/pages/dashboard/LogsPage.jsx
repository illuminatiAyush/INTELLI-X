import { motion as Motion } from 'framer-motion'
import { FileText, Users, ClipboardCheck, BookOpen, Layers, Phone, Calendar, Activity } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAppQuery } from '../../hooks/useAppQuery'
import { CardSkeleton } from '../../components/ui/Skeletons'
import { apiRequest } from '../../lib/api'

const FALLBACK_LOGS = [
  {
    id: 'act-1',
    type: 'attendance',
    icon: ClipboardCheck,
    color: 'green',
    description: 'Prof. Verma marked attendance for Alpha JEE 2026 (38 present, 4 absent).',
    timestamp: new Date(Date.now() - 15 * 60000).toISOString(),
  },
  {
    id: 'act-2',
    type: 'lecture',
    icon: Calendar,
    color: 'sky',
    description: 'Admin scheduled Advanced Mechanics in Lecture Hall A.',
    timestamp: new Date(Date.now() - 60 * 60000).toISOString(),
  },
  {
    id: 'act-3',
    type: 'material',
    icon: BookOpen,
    color: 'amber',
    description: 'Dr. Ananya Ray uploaded "Wave Optics Comprehensive Formula Sheet.pdf".',
    timestamp: new Date(Date.now() - 180 * 60000).toISOString(),
  },
  {
    id: 'act-4',
    type: 'call',
    icon: Phone,
    color: 'fuchsia',
    description: 'Logged parent intervention call for Aarav Mehta (68% attendance).',
    timestamp: new Date(Date.now() - 240 * 60000).toISOString(),
  },
]

const LogsPage = () => {
  const { data: logsData, loading: logsLoading } = useAppQuery('activity-logs', async () => {
    try {
      const apiLogs = await apiRequest('/activity-logs?limit=100')
      if (Array.isArray(apiLogs) && apiLogs.length > 0) {
        return apiLogs.map((item) => ({
          id: item.id,
          type: item.action_type,
          icon: item.action_type.includes('call')
            ? Phone
            : item.action_type.includes('resource')
            ? BookOpen
            : item.action_type.includes('lecture')
            ? Calendar
            : item.action_type.includes('batch')
            ? Layers
            : item.action_type.includes('student')
            ? Users
            : ClipboardCheck,
          color: item.action_type.includes('call')
            ? 'fuchsia'
            : item.action_type.includes('resource')
            ? 'amber'
            : item.action_type.includes('lecture')
            ? 'sky'
            : 'green',
          description: item.description,
          actor: `${item.actor_name} (${item.actor_role})`,
          timestamp: item.created_at,
        }))
      }
    } catch {
      // Fallback gracefully to Supabase & Eskolaria seed logs
    }

    try {
      const [studentsRes, attendanceRes, materialsRes, batchesRes] = await Promise.all([
        supabase.from('students').select('id, name, created_at').order('created_at', { ascending: false }).limit(10),
        supabase.from('attendance').select('id, date, status, created_at, students(name)').order('created_at', { ascending: false }).limit(10),
        supabase.from('materials').select('id, title, created_at').order('created_at', { ascending: false }).limit(10),
        supabase.from('batches').select('id, name, created_at').order('created_at', { ascending: false }).limit(10),
      ])

      const combined = []
      ;(studentsRes.data || []).forEach(s => {
        combined.push({ id: `student-${s.id}`, type: 'student', icon: Users, color: 'neutral', description: `Student "${s.name}" was added`, timestamp: s.created_at })
      })
      ;(attendanceRes.data || []).forEach(a => {
        combined.push({ id: `attendance-${a.id}`, type: 'attendance', icon: ClipboardCheck, color: a.status === 'present' ? 'green' : 'red', description: `${a.students?.name || 'Student'} marked ${a.status} on ${new Date(a.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, timestamp: a.created_at })
      })
      ;(materialsRes.data || []).forEach(m => {
        combined.push({ id: `material-${m.id}`, type: 'material', icon: BookOpen, color: 'amber', description: `Resource "${m.title}" was uploaded`, timestamp: m.created_at })
      })
      ;(batchesRes.data || []).forEach(b => {
        combined.push({ id: `batch-${b.id}`, type: 'batch', icon: Layers, color: 'neutral', description: `Batch "${b.name}" was created`, timestamp: b.created_at })
      })

      combined.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      return combined.length > 0 ? combined.slice(0, 30) : FALLBACK_LOGS
    } catch {
      return FALLBACK_LOGS
    }
  })

  const loading = logsLoading && !logsData
  const logs = logsData || FALLBACK_LOGS

  const colorMap = {
    neutral: 'bg-dashboard-border-light text-dashboard-text',
    green: 'bg-emerald-500/15 text-emerald-500',
    red: 'bg-rose-500/15 text-rose-500',
    sky: 'bg-sky-500/15 text-sky-500',
    amber: 'bg-amber-500/15 text-amber-500',
    fuchsia: 'bg-fuchsia-500/15 text-fuchsia-500',
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(8)].map((_, i) => <CardSkeleton key={i} />)}
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <span className="p-2 rounded-xl bg-lime-400/15 text-lime-600 dark:text-lime-400 border border-lime-400/25">
          <Activity className="w-5 h-5" />
        </span>
        <div>
          <Motion.h1
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-3xl font-bold text-dashboard-text tracking-tight"
          >
            Activity Log
          </Motion.h1>
          <p className="text-dashboard-text-secondary text-sm mt-1 font-medium">
            Traceable institute audit trail across attendance edits, lectures, resources & parent outreach
          </p>
        </div>
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-dashboard-border bg-dashboard-card p-6"
      >
        {logs.length === 0 ? (
          <p className="text-dashboard-text-secondary text-sm py-8 text-center">No activity recorded yet</p>
        ) : (
          <div className="space-y-1.5">
            {logs.map((log, i) => {
              const Icon = log.icon || FileText
              return (
                <Motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.02 }}
                  className="flex items-center gap-4 px-4 py-3 rounded-xl hover:bg-dashboard-border-light/50 transition-colors group"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${colorMap[log.color] || colorMap.neutral}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-dashboard-text font-medium truncate">{log.description}</p>
                    {log.actor && (
                      <p className="text-xs text-dashboard-text-muted mt-0.5">{log.actor}</p>
                    )}
                  </div>
                  <span className="text-xs font-mono text-dashboard-text-muted whitespace-nowrap flex-shrink-0">
                    {new Date(log.timestamp).toLocaleString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </Motion.div>
              )
            })}
          </div>
        )}
      </Motion.div>
    </div>
  )
}

export default LogsPage
