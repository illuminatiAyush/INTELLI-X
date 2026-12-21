import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { Plus, Search, Edit2, Trash2, Building2, UserPlus, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { createPortal } from 'react-dom'
import { useAppQuery } from '../../hooks/useAppQuery'
import { TableSkeleton } from '../../components/ui/Skeletons'

const InstitutesPage = () => {
  const { data: institutesData, loading: institutesLoading, refetch: refetchInstitutes } = useAppQuery('institutes-list', async () => {
    const { data, error } = await supabase
      .from('institutes')
      .select('id, name, owner_name, email, join_code, created_at')
      .order('created_at', { ascending: false })

    if (error) throw error
    return data || []
  })

  const institutes = institutesData || []
  const loading = institutesLoading && !institutesData

  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', owner_name: '', admin_email: '', admin_password: '' })
  const [toast, setToast] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const fetchInstitutes = () => refetchInstitutes()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      // Edge Function handles the entire atomic operation:
      // 1. Create auth user → 2. Create institute → 3. Create/update profile → 4. Set owner_id
      const { data, error: invokeError } = await supabase.functions.invoke('create-institute-admin', {
        body: {
          admin_email: formData.admin_email,
          admin_password: formData.admin_password,
          institute_name: formData.name,
          email: formData.email,
          phone: formData.phone,
          owner_name: formData.owner_name,
        }
      })

      if (invokeError) {
        throw new Error(invokeError.message || 'Failed to create institute')
      }
      if (data?.error) {
        throw new Error(data.error)
      }

      setToast({ type: 'success', message: `"${formData.name}" created with admin account!` })
      setShowModal(false)
      setFormData({ name: '', email: '', phone: '', owner_name: '', admin_email: '', admin_password: '' })
      fetchInstitutes()
    } catch (error) {
      console.error('Error creating institute:', error)
      setToast({ type: 'error', message: error.message || 'Error creating institute' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this institute?')) return
    try {
      const { error } = await supabase.from('institutes').delete().eq('id', id)
      if (error) throw error
      setToast({ type: 'success', message: 'Institute deleted' })
      fetchInstitutes()
    } catch (error) {
      setToast({ type: 'error', message: error.message || 'Delete failed' })
    }
  }

  const filteredInstitutes = institutes.filter(inst =>
    inst.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inst.email?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-24 bg-dashboard-card rounded-2xl border border-dashboard-border animate-pulse" />
        <TableSkeleton rows={10} cols={5} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <Motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed bottom-6 right-6 z-[60] flex items-center gap-3 px-5 py-3 rounded-xl border text-sm font-medium ${toast.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : toast.type === 'warning'
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-600 dark:text-rose-400'
              }`}
          >
            {toast.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {toast.message}
          </Motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex justify-between items-center bg-dashboard-card p-6 rounded-2xl border border-dashboard-border">
        <Motion.h1
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
        >
          Registered Institutes
        </Motion.h1>
        <button
          onClick={() => setShowModal(true)}
          className="dashboard-btn-primary text-sm"
        >
          <Plus className="w-4 h-4" />
          Add Institute
        </button>
      </div>

      {/* Table */}
      <div className="bg-dashboard-card border border-dashboard-border rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-dashboard-border flex justify-between items-center bg-dashboard-bg/60">
          <div className="relative w-80">
            <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-dashboard-text-muted w-4 h-4" />
            <input
              type="text"
              placeholder="Search institutes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="dashboard-input pl-10"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-dashboard-bg/60 text-dashboard-text-secondary text-xs uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 font-bold">Institute Name</th>
                <th className="px-6 py-4 font-bold">Owner</th>
                <th className="px-6 py-4 font-bold">Email</th>
                <th className="px-6 py-4 font-bold">Join Code</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashboard-border">
              {filteredInstitutes.map((inst) => (
                <tr key={inst.id} className="hover:bg-dashboard-border-light/40 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center">
                      <div className="p-2.5 bg-dashboard-border-light border border-dashboard-border text-dashboard-text rounded-xl mr-3 flex items-center justify-center">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <span className="font-semibold text-dashboard-text">{inst.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-dashboard-text-secondary">{inst.owner_name || '-'}</td>
                  <td className="px-6 py-4 text-dashboard-text-secondary">{inst.email || '-'}</td>
                  <td className="px-6 py-4">
                    <div className="px-3 py-1 rounded-md text-xs font-mono font-bold tracking-widest inline-block uppercase border bg-dashboard-border-light text-dashboard-text border-dashboard-border">
                      {inst.join_code || 'N/A'}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right space-x-3">
                    <button className="text-dashboard-text-secondary hover:text-dashboard-text transition"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(inst.id)} className="text-rose-500 hover:text-rose-400 transition"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
              {filteredInstitutes.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-dashboard-text-secondary">
                    No institutes found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Institute Modal */}
      {showModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 w-screen h-screen bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <Motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-dashboard-card border border-dashboard-border text-dashboard-text p-6 rounded-2xl w-full max-w-lg relative z-50 shadow-2xl"
          >
            <h2 className="text-xl font-bold mb-4">Add New Institute</h2>

            <form onSubmit={handleSubmit} className="space-y-4 max-h-[85vh] overflow-y-auto pr-2">
              {/* Institute Details Section */}
              <div className="text-xs font-bold uppercase tracking-wider text-dashboard-text-muted flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5" /> Institute Details
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-dashboard-text-secondary mb-1">Institute Name *</label>
                  <input
                    required
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Sunrise Coaching Center"
                    className="dashboard-input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-dashboard-text-secondary mb-1">Owner Name</label>
                  <input
                    type="text"
                    value={formData.owner_name}
                    onChange={(e) => setFormData({ ...formData, owner_name: e.target.value })}
                    className="dashboard-input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-dashboard-text-secondary mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="dashboard-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-dashboard-text-secondary mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="dashboard-input"
                />
              </div>

              {/* Admin Account Section */}
              <div className="text-xs font-bold uppercase tracking-wider text-dashboard-text-muted flex items-center gap-2 pt-2 border-t border-dashboard-border">
                <UserPlus className="w-3.5 h-3.5" /> Admin Login Credentials
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-dashboard-text-secondary mb-1">Admin Email *</label>
                  <input
                    required
                    type="email"
                    value={formData.admin_email}
                    onChange={(e) => setFormData({ ...formData, admin_email: e.target.value })}
                    placeholder="admin@institute.com"
                    className="dashboard-input"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-dashboard-text-secondary mb-1">Admin Password *</label>
                  <div className="relative">
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      value={formData.admin_password}
                      onChange={(e) => setFormData({ ...formData, admin_password: e.target.value })}
                      placeholder="Min 6 characters"
                      minLength={6}
                      className="dashboard-input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dashboard-text-muted hover:text-dashboard-text transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-dashboard-border">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setFormData({ name: '', email: '', phone: '', owner_name: '', admin_email: '', admin_password: '' }) }}
                  disabled={submitting}
                  className="px-4 py-2 text-dashboard-text-secondary hover:text-dashboard-text font-medium transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="dashboard-btn-primary text-sm"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Create Institute
                    </>
                  )}
                </button>
              </div>
            </form>
          </Motion.div>
        </div>,
        document.body
      )}
    </div>
  )
}

export default InstitutesPage

