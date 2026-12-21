import { useState } from 'react'
import { motion as Motion } from 'framer-motion'
import { Lock, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react'
import { changePassword } from '../../services/profileService'

const ChangePassword = () => {
  const [form, setForm] = useState({ current: '', newPwd: '', confirm: '' })
  const [showPwd, setShowPwd] = useState({ current: false, newPwd: false, confirm: false })
  const [status, setStatus] = useState({ type: '', message: '' }) // 'success' | 'error'
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setStatus({ type: '', message: '' })
  }

  const toggleShow = (field) => {
    setShowPwd((prev) => ({ ...prev, [field]: !prev[field] }))
  }

  const validate = () => {
    if (!form.current || !form.newPwd || !form.confirm) {
      return 'All fields are required.'
    }
    if (form.newPwd.length < 6) {
      return 'New password must be at least 6 characters.'
    }
    if (form.newPwd === form.current) {
      return 'New password must differ from current password.'
    }
    if (form.newPwd !== form.confirm) {
      return 'Passwords do not match.'
    }
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const err = validate()
    if (err) {
      setStatus({ type: 'error', message: err })
      return
    }

    setSubmitting(true)
    try {
      await changePassword(form.newPwd)
      setStatus({ type: 'success', message: 'Password updated successfully!' })
      setForm({ current: '', newPwd: '', confirm: '' })
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Failed to update password.' })
    } finally {
      setSubmitting(false)
    }
  }

  const fields = [
    { key: 'current', label: 'Current Password', placeholder: 'Enter current password' },
    { key: 'newPwd', label: 'New Password', placeholder: 'Min 6 characters' },
    { key: 'confirm', label: 'Confirm Password', placeholder: 'Re-enter new password' },
  ]

  return (
    <Motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3 }}
      className="dashboard-card"
    >
      <div className="flex items-center gap-2 mb-5">
        <div className="p-2 rounded-lg bg-rose-500/15 text-rose-500">
          <Lock className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-bold text-dashboard-text">Change Password</h3>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-dashboard-text-secondary">
              {f.label}
            </label>
            <div className="relative">
              <input
                type={showPwd[f.key] ? 'text' : 'password'}
                value={form[f.key]}
                onChange={(e) => handleChange(f.key, e.target.value)}
                placeholder={f.placeholder}
                className="dashboard-input pr-11"
              />
              <button
                type="button"
                onClick={() => toggleShow(f.key)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-dashboard-text-muted hover:text-dashboard-text transition-colors"
              >
                {showPwd[f.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        ))}

        {/* Status message */}
        {status.message && (
          <Motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium ${ status.type === 'success'
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25'
                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            )}
            {status.message}
          </Motion.div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="dashboard-btn-primary text-sm"
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              Updating…
            </span>
          ) : (
            'Update Password'
          )}
        </button>
      </form>
    </Motion.div>
  )
}

export default ChangePassword
