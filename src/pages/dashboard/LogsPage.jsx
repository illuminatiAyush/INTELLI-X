import { useState } from 'react'
import { motion as Motion } from 'framer-motion'
import { FileText, Users, ClipboardCheck, BookOpen, Layers, Phone, Calendar, Activity, Megaphone, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAppQuery } from '../../hooks/useAppQuery'
import { CardSkeleton } from '../../components/ui/Skeletons'
import { FALLBACK_LOGS, mergeWithMock } from '../../demo/dashboardMockData'

const iconForType = (type = '') => {
  if (type.includes('call')) return Phone
  if (type.includes('material') || type.includes('resource')) return BookOpen
  if (type.includes('lecture') || type.includes('schedule')) return Calendar
  if (type.includes('notice')) return Megaphone
  if (type.includes('batch')) return Layers
  if (type.includes('student')) return Users
  if (type.includes('attendance')) return ClipboardCheck
  return FileText
}

const LogsPage = () => {
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')

  const { data: logsData, loading: logsLoading } = useAppQuery('activity-logs', async () => {
    try {
      const [studentsRes, attendanceRes, materialsRes, batchesRes, auditRes] = await Promise.all([
        supabase.from('students').select('id, name, created_at').order('created_at', { ascending: false }).limit(10),
        supabase.from('attendance').select('id, date, status, created_at, students(name)').order('created_at', { ascending: false }).limit(10),
        supabase.from('materials').select('id, title, created_at').order('created_at', { ascending: false }).limit(10),
        supabase.from('batches').select('id, name, created_at').order('created_at', { ascending: false }).limit(10),
        supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(20),
      ])

      const combined = []
      ;(auditRes.data || []).forEach(item => {
        combined.push({
          id: `audit-${item.id}`,
          type: item.action_type,
          icon: iconForType(item.action_type),
          color: item.action_type?.includes('call') ? 'fuchsia' : 'green',
          description: item.description,
          actor: item.actor_name,
          timestamp: item.created_at,
        })
      })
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
      const enrichedFallbacks = FALLBACK_LOGS.map((l) => ({ ...l, icon: iconForType(l.type) }))
      return mergeWithMock(combined, enrichedFallbacks, (x) => x.id || x.description, 14).slice(0, 35)
    } catch {
      return FALLBACK_LOGS.map((l) => ({ ...l, icon: iconForType(l.type) }))
    }
  })

  const loading = logsLoading && !logsData
  const logs = logsData || FALLBACK_LOGS.map((l) => ({ ...l, icon: iconForType(l.type) }))

  const filteredLogs = logs
    .filter((l) => {
      if (category === 'all') return true
      return String(l.type || '').toLowerCase().includes(category)
    })
    .filter((l) => {
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return l.description?.toLowerCase().includes(q) || l.actor?.toLowerCase().includes(q)
    })

  const colorMap = {
    neutral: 'bg-dashboard-border-light text-dashboard-text',
    green: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    red: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
    sky: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    amber: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    fuchsia: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-400',
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(8)].map((_, i) => <CardSkeleton key={i} />)}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400 border border-lime-500/25">
            <Activity className="w-5 h-5" />
          </span>
          <div>
            <Motion.h1
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
            >
              Activity Log
            </Motion.h1>
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-dashboard-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter audit trail..."
            className="dashboard-input pl-9 text-xs"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All Events (${logs.length})` },
          { id: 'attendance', label: 'Attendance' },
          { id: 'lecture', label: 'Schedule' },
          { id: 'material', label: 'Resources' },
          { id: 'call', label: 'Parent Calls' },
          { id: 'test', label: 'Tests' },
        ].map((pill) => (
          <button
            key={pill.id}
            onClick={() => setCategory(pill.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
              category === pill.id
                ? 'bg-dashboard-primary text-[var(--dashboard-primary-fg)] border-dashboard-primary'
                : 'bg-dashboard-card text-dashboard-text-secondary border-dashboard-border hover:border-[var(--dashboard-border-hover,#94a3b8)]'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="dashboard-card p-4 sm:p-6"
      >
        {filteredLogs.length === 0 ? (
          <p className="text-dashboard-text-secondary text-sm py-8 text-center">No activity recorded yet</p>
        ) : (
          <div className="space-y-1.5">
            {filteredLogs.map((log, i) => {
              const Icon = log.icon || iconForType(log.type) || FileText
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
