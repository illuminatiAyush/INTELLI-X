import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion as Motion } from 'framer-motion'
import { CheckCircle, AlertCircle, ArrowRight, BookOpen } from 'lucide-react'
import { joinBatch } from '../../services/batchService'
import { useAuth } from '../../context/AuthContext'

const JoinBatch = ({ hideHeader = false }) => {
  const { code } = useParams()
  const navigate = useNavigate()
  const { profile, role } = useAuth()
  
  const [joinCode, setJoinCode] = useState(code || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [batchName, setBatchName] = useState('')

  useEffect(() => {
    // Only students can join batches this way
    if (role !== 'student') {
      navigate('/dashboard')
    }
  }, [role, navigate])

  const handleJoin = async (e) => {
    e?.preventDefault()
    if (!joinCode.trim()) {
      setError('Please enter a valid join code')
      return
    }
    
    setLoading(true)
    setError('')
    
    try {
      // Use profile.id directly — batch_students.student_id FK points to students.profile_id
      const batch = await joinBatch(joinCode.trim().toUpperCase(), profile.id, profile.institute_id)
      setBatchName(batch.name)
      setSuccess(true)
      
      // Auto redirect to dashboard after a delay
      setTimeout(() => {
        navigate('/dashboard')
      }, 3000)
    } catch (err) {
      console.error(err)
      setError(err.message || 'Failed to join batch. Please check the code and try again.')
    } finally {
      setLoading(false)
    }
  }

  // If there's a code in the URL, optionally auto-submit
  useEffect(() => {
    if (code && profile) {
      handleJoin()
    }
    // eslint-disable-next-line
  }, [code, profile])

  if (role !== 'student') return null

  return (
    <div className={hideHeader ? "w-full" : "max-w-md mx-auto mt-12"}>
      <Motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-dashboard-card border border-dashboard-border rounded-2xl p-8 relative overflow-hidden"
      >
        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-lime-500/15 text-lime-600 dark:text-lime-400 rounded-xl flex items-center justify-center mx-auto mb-4 border border-lime-500/25">
            <BookOpen className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-dashboard-text">Join a Subject</h1>
        </div>

        {success ? (
          <Motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center space-y-4"
          >
            <div className="w-14 h-14 bg-emerald-500/15 text-emerald-500 flex items-center justify-center rounded-xl mx-auto">
              <CheckCircle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-dashboard-text">Successfully Joined</h3>
              <p className="text-dashboard-text-secondary text-sm mt-1">
                Enrolled in <span className="font-semibold text-dashboard-text">{batchName}</span>
              </p>
            </div>
          </Motion.div>
        ) : (
          <form onSubmit={handleJoin} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-dashboard-text-secondary mb-2 uppercase tracking-wider">
                Join Code
              </label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value)
                  if (error) setError('')
                }}
                placeholder="ABC123"
                className="w-full text-center text-3xl tracking-[0.2em] font-mono px-4 py-4 rounded-xl bg-dashboard-bg border border-dashboard-border focus:border-dashboard-primary text-dashboard-text uppercase outline-none transition-colors"
                maxLength={8}
                autoFocus
              />
              {error && (
                <Motion.p
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center justify-center gap-1.5 text-rose-500 text-sm mt-3 font-medium"
                >
                  <AlertCircle className="w-4 h-4" />
                  {error}
                </Motion.p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !joinCode}
              className="w-full h-11 dashboard-btn-primary rounded-xl"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : (
                <>
                  Join Subject
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </Motion.div>
    </div>
  )
}

export default JoinBatch

