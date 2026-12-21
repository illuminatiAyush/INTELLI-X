import { useState, useEffect, useRef, useCallback } from 'react'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { Bell, Info } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

const isNotificationRead = (n) => Boolean(n?.is_read ?? n?.read)

const NotificationsMenu = () => {
  const { user } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const menuRef = useRef(null)
  const shownNotificationsRef = useRef(new Set()) // Track notifications that have already been shown as toasts

  const userId = user?.id

  const fetchNotifications = useCallback(async () => {
    if (!userId) return
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)

    if (data) {
      setNotifications(data)
      setUnreadCount(data.filter(n => !isNotificationRead(n)).length)

      // Mark all existing notifications as "already shown" to prevent toast spam on initial load
      data.forEach(notification => {
        shownNotificationsRef.current.add(notification.id)
      })
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return

    const timer = setTimeout(() => {
      fetchNotifications()
    }, 0)

    const checkForNew = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20)

      if (!data) return

      const unreadRows = data.filter(n => !isNotificationRead(n))
      // Filter notifications that haven't been shown as toasts yet
      const newOnes = unreadRows.filter(n => !shownNotificationsRef.current.has(n.id))

      if (newOnes.length > 0) {
        // Update state
        setNotifications(data)
        setUnreadCount(unreadRows.length)

        // Show toast for truly new notifications and mark them as shown
        newOnes.forEach(n => {
          shownNotificationsRef.current.add(n.id) // Mark as shown
          
          toast.custom((t) => (
            <div
              className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-sm w-full border rounded-2xl pointer-events-auto flex`}
              style={{ 
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <div className="flex-1 p-4">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0"
                       style={{ background: 'var(--accent-muted)' }}>
                    <Bell className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{n.title}</p>
                    <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{n.message}</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => toast.dismiss(t.id)}
                className="px-4 border-l text-xs font-bold transition-colors"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                  ':hover': { color: 'var(--text-secondary)' }
                }}
              >
                ✕
              </button>
            </div>
          ), { duration: 5000 })
        })
      }
    }

    const poll = setInterval(checkForNew, 5000)

    const subscription = supabase
      .channel(`notifications-${userId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`
      }, payload => {
        const newNotification = payload.new
        
        // Update state
        setNotifications(prev => [newNotification, ...prev])
        setUnreadCount(prev => prev + 1)
        
        // Show toast only if not already shown
        if (!shownNotificationsRef.current.has(newNotification.id)) {
          shownNotificationsRef.current.add(newNotification.id)
          
          toast.custom((t) => (
            <div
              className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-sm w-full border rounded-2xl pointer-events-auto flex`}
              style={{ 
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <div className="flex-1 p-4">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-full flex items-center justify-center flex-shrink-0"
                       style={{ background: 'var(--accent-muted)' }}>
                    <Bell className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{newNotification.title}</p>
                    <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{newNotification.message}</p>
                  </div>
                </div>
              </div>
              <button
                onClick={() => toast.dismiss(t.id)}
                className="px-4 border-l text-xs font-bold transition-colors"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-muted)',
                  ':hover': { color: 'var(--text-secondary)' }
                }}
              >
                ✕
              </button>
            </div>
          ), { duration: 5000 })
        }
      })
      .subscribe()

    return () => {
      clearTimeout(timer)
      supabase.removeChannel(subscription)
      clearInterval(poll)
    }
  }, [userId, fetchNotifications])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const markAsRead = async (id) => {
    let { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    if (error) {
      ({ error } = await supabase.from('notifications').update({ read: true }).eq('id', id))
    }
    if (!error) {
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true, read: true } : n))
      setUnreadCount(prev => Math.max(0, prev - 1))
      shownNotificationsRef.current.delete(id)
    }
  }

  const markAllAsRead = async () => {
    if (unreadCount === 0) return
    let { error } = await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false)
    if (error) {
      ({ error } = await supabase.from('notifications').update({ read: true }).eq('user_id', user.id).eq('read', false))
    }
    if (!error) {
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true, read: true })))
      setUnreadCount(0)
      shownNotificationsRef.current.clear()
    }
  }

  return (
    <div className="relative" ref={menuRef}>
      {/* Bell button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-lg text-dashboard-text-secondary hover:text-dashboard-text hover:bg-dashboard-border-light transition-all cursor-pointer"
        aria-label="Notifications"
      >
        <div className="relative">
          <Bell className="w-[18px] h-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
          )}
        </div>
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <Motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 sm:w-96 bg-dashboard-card border border-dashboard-border rounded-2xl shadow-xl z-50 overflow-hidden flex flex-col max-h-[450px]"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-dashboard-border bg-dashboard-border-light/40 flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2 text-dashboard-text">
                Notifications
                {unreadCount > 0 && (
                  <span className="bg-dashboard-primary text-[var(--dashboard-primary-fg)] text-[10px] px-2 py-0.5 rounded-md font-bold">
                    {unreadCount}
                  </span>
                )}
              </h3>
              <button
                onClick={markAllAsRead}
                className="text-xs font-medium text-dashboard-text-muted hover:text-dashboard-text transition-colors cursor-pointer"
              >
                Mark all as read
              </button>
            </div>

            {/* Body */}
            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {notifications.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl bg-dashboard-border-light flex items-center justify-center mb-3">
                    <Bell className="w-5 h-5 text-dashboard-text-muted" />
                  </div>
                  <p className="text-sm text-dashboard-text-muted">You're all caught up!</p>
                </div>
              ) : (
                notifications.map(n => {
                  const read = isNotificationRead(n)
                  return (
                    <div
                      key={n.id}
                      onClick={() => !read && markAsRead(n.id)}
                      className={`p-3 rounded-xl transition-all cursor-pointer flex gap-3 relative ${
                        read
                          ? 'hover:bg-dashboard-border-light/40 opacity-70'
                          : 'bg-lime-500/10 border border-lime-500/25'
                      }`}
                    >
                      {!read && (
                        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-3/4 rounded-r-md bg-lime-500 dark:bg-lime-400" />
                      )}
                      <div className="w-8 h-8 rounded-lg bg-dashboard-border-light text-dashboard-text-secondary flex items-center justify-center flex-shrink-0">
                        <Info className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold mb-0.5 text-dashboard-text">{n.title}</h4>
                        <p className="text-xs leading-relaxed text-dashboard-text-secondary">{n.message}</p>
                        <span className="text-[10px] uppercase font-bold tracking-wider mt-1 inline-block text-dashboard-text-muted">
                          {new Date(n.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default NotificationsMenu

