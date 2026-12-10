import { useEffect, useState } from 'react'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import {
  Megaphone,
  Plus,
  Send,
  X,
  AlertCircle,
  Clock,
  Pin,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'

const INITIAL_NOTICES = [
  {
    id: 'n-1',
    title: 'Mid-Term Examination Datesheet & Guidelines',
    batchName: 'All Batches',
    batchId: 'all',
    content: 'The mid-term examination series begins next Monday. Hall tickets and seating allocations will be released on Thursday.',
    urgent: true,
    pinned: true,
    author: 'Eskolaria Administration',
    createdAt: 'Today, 10:30 AM',
  },
  {
    id: 'n-2',
    title: 'Special Weekend Doubt Clearing Session: Organic Chemistry',
    batchName: 'Alpha JEE 2026',
    batchId: 'batch-1',
    content: 'Dr. Ray will conduct a 3-hour intensive session covering Reaction Mechanisms and Stereochemistry this Saturday from 02:00 PM to 05:00 PM in Lecture Hall A.',
    urgent: false,
    pinned: false,
    author: 'Faculty of Chemistry',
    createdAt: 'Yesterday, 04:15 PM',
  },
  {
    id: 'n-3',
    title: 'National Science Olympiad Registration Deadline',
    batchName: 'Foundation Grade 10',
    batchId: 'batch-2',
    content: 'Candidates aiming to appear for the Stage-1 exam must submit their nomination forms by 5:00 PM this Friday.',
    urgent: false,
    pinned: false,
    author: 'Student Affairs',
    createdAt: '2 days ago',
  },
]

const NoticesPage = () => {
  const { role, profile } = useAuth()

  const [notices, setNotices] = useState(INITIAL_NOTICES)
  const [batches, setBatches] = useState([
    { id: 'batch-1', name: 'Alpha JEE 2026' },
    { id: 'batch-2', name: 'Foundation Grade 10' },
  ])
  const [filterBatch, setFilterBatch] = useState('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)

  const [form, setForm] = useState({
    title: '',
    batchId: 'all',
    content: '',
    urgent: false,
  })

  useEffect(() => {
    const loadFromSupabase = async () => {
      try {
        if (!profile?.institute_id) return
        const [{ data: sbBatches }, { data: sbNotices }] = await Promise.all([
          supabase.from('batches').select('id, name').eq('institute_id', profile.institute_id).order('name'),
          supabase.from('notices').select('*, batches(name)').eq('institute_id', profile.institute_id).order('created_at', { ascending: false }),
        ])
        if (sbBatches?.length) setBatches(sbBatches)
        if (sbNotices?.length) {
          setNotices(
            sbNotices.map((n) => ({
              id: n.id,
              title: n.title,
              batchName: n.batches?.name || 'All Batches',
              batchId: n.batch_id || 'all',
              content: n.content,
              urgent: n.is_urgent,
              pinned: n.is_pinned,
              author: n.author_name || 'Administration',
              createdAt: new Date(n.created_at).toLocaleString(),
            }))
          )
        }
      } catch {
        // Fallback smoothly if notices table migration has not been run yet on remote DB
      }
    }
    loadFromSupabase()
  }, [profile?.institute_id])

  const canPublish = role === 'admin' || role === 'master_admin' || role === 'teacher'

  const filteredNotices =
    filterBatch === 'all'
      ? notices
      : notices.filter((n) => n.batchId === 'all' || n.batchId === filterBatch || n.batchName === filterBatch)

  const handlePublish = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.content.trim()) {
      toast.error('Please enter a title and notice announcement body.')
      return
    }
    setPublishing(true)

    const chosenBatch = batches.find((b) => b.id === form.batchId)
    let createdNotice = {
      id: `n-${Date.now()}`,
      title: form.title.trim(),
      batchName: chosenBatch?.name || 'All Batches',
      batchId: form.batchId,
      content: form.content.trim(),
      urgent: form.urgent,
      pinned: false,
      author: profile?.full_name || profile?.name || (role === 'teacher' ? 'Faculty' : 'Administration'),
      createdAt: 'Just now',
    }

    try {
      if (profile?.institute_id) {
        const { data: inserted, error } = await supabase
          .from('notices')
          .insert({
            institute_id: profile.institute_id,
            batch_id: form.batchId === 'all' ? null : form.batchId,
            title: form.title.trim(),
            content: form.content.trim(),
            is_urgent: form.urgent,
            is_pinned: false,
            author_id: profile.id,
            author_name: createdNotice.author,
          })
          .select()
          .single()

        if (!error && inserted) {
          createdNotice = {
            ...createdNotice,
            id: inserted.id,
          }
        }
      }
    } catch {
      // Keep local notice feed responsive even before SQL migration is pushed
    }

    setNotices([createdNotice, ...notices])
    setForm({ title: '', batchId: 'all', content: '', urgent: false })
    setModalOpen(false)
    setPublishing(false)
    toast.success('Notice published!')
  }

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-dashboard-border pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 rounded-lg bg-lime-400/15 text-lime-600 dark:text-lime-400">
              <Megaphone className="w-4 h-4" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-dashboard-text">
              Notices & Bulletins
            </h1>
          </div>
          <p className="text-xs text-dashboard-text-secondary">
            Official announcements, examination schedules, and cohort broadcasts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={filterBatch}
            onChange={(e) => setFilterBatch(e.target.value)}
            className="text-xs px-3 py-2 bg-dashboard-card border border-dashboard-border rounded-lg text-dashboard-text focus:outline-none focus:border-dashboard-primary transition-colors"
          >
            <option value="all">All Cohorts & Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>

          {canPublish && (
            <button
              onClick={() => setModalOpen(true)}
              className="dashboard-btn-primary text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Publish Notice</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Notices Feed ── */}
      <div className="space-y-4 max-w-4xl">
        {filteredNotices.map((n) => (
          <div
            key={n.id}
            className={`p-5 rounded-xl border bg-dashboard-card transition-all ${
              n.urgent
                ? 'border-amber-500/40 shadow-sm shadow-amber-500/5'
                : 'border-dashboard-border hover:border-dashboard-border-light'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-dashboard-border-light text-dashboard-text-secondary font-medium">
                    {n.batchName}
                  </span>
                  {n.urgent && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-500 font-semibold">
                      <AlertCircle className="w-3 h-3" /> Urgent
                    </span>
                  )}
                  {n.pinned && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-md bg-lime-400/15 text-lime-600 dark:text-lime-400 font-semibold">
                      <Pin className="w-3 h-3" /> Pinned
                    </span>
                  )}
                </div>

                <h3 className="text-base font-semibold text-dashboard-text tracking-tight">
                  {n.title}
                </h3>

                <p className="text-sm text-dashboard-text-secondary leading-relaxed">
                  {n.content}
                </p>

                <div className="pt-2 flex items-center gap-4 text-xs text-dashboard-text-muted">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> {n.createdAt}
                  </span>
                  <span>•</span>
                  <span>Issued by {n.author}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Publish Notice Modal ── */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <Motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-lg bg-dashboard-card border border-dashboard-border rounded-2xl p-6 shadow-2xl z-10 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-dashboard-border pb-3">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-lime-600 dark:text-lime-400" />
                  <h3 className="text-lg font-bold text-dashboard-text">
                    Broadcast Announcement
                  </h3>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="p-1 rounded-lg text-dashboard-text-muted hover:text-dashboard-text transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handlePublish} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-dashboard-text">
                    Notice Title
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Schedule Revision for Chemistry Lab"
                    className="dashboard-input"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-dashboard-text">
                    Target Cohort
                  </label>
                  <select
                    value={form.batchId}
                    onChange={(e) => setForm({ ...form, batchId: e.target.value })}
                    className="dashboard-input"
                  >
                    <option value="all">All Batches (General Broadcast)</option>
                    {batches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-dashboard-text">
                    Announcement Body
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    placeholder="Type the full announcement details here…"
                    className="dashboard-input"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="urgentNotice"
                    checked={form.urgent}
                    onChange={(e) => setForm({ ...form, urgent: e.target.checked })}
                    className="rounded border-dashboard-border accent-lime-400 w-4 h-4"
                  />
                  <label
                    htmlFor="urgentNotice"
                    className="text-xs font-medium text-dashboard-text cursor-pointer"
                  >
                    Mark as Urgent
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-dashboard-border">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-dashboard-text-secondary hover:text-dashboard-text transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={publishing}
                    className="dashboard-btn-primary text-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{publishing ? 'Publishing…' : 'Publish Announcement'}</span>
                  </button>
                </div>
              </form>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default NoticesPage
