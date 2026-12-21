import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext({})

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [role, setRole] = useState(() => localStorage.getItem('ix_user_role'))
  const [profile, setProfile] = useState(null)

  const [loading, setLoading] = useState(true)
  const [isInitialized, setIsInitialized] = useState(false)

  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) {
        console.error('Fetch profile database error:', error)
        throw error
      }

      if (data) {
        setProfile(data)
        setRole(data.role)
        localStorage.setItem('ix_user_role', data.role)
      }
    } catch (err) {
      console.error('Profile fetch failed:', err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true

    const syncUser = async (u) => {
      if (!u) {
        setUser(null)
        setRole(null)
        setProfile(null)
        localStorage.removeItem('ix_user_role')
        setLoading(false)
        setIsInitialized(true)
        return
      }

      setUser(u)
      const meta = u.user_metadata

      if (meta?.role) {
        setRole(meta.role)
        localStorage.setItem('ix_user_role', meta.role)
        setLoading(false)
        setIsInitialized(true)
        fetchProfile(u.id)
      } else {
        await fetchProfile(u.id)
        setIsInitialized(true)
      }
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) syncUser(session?.user)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return
      if (event === 'SIGNED_OUT') {
        syncUser(null)
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') {
        syncUser(session?.user)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const logOut = async () => {
    await supabase.auth.signOut()
    localStorage.removeItem('ix_user_role')
  }

  const refreshProfile = async () => {
    if (user?.id) await fetchProfile(user.id)
  }

  useEffect(() => {
    const userId = user?.id
    if (!userId) return

    const channel = supabase
      .channel(`profile-realtime-${userId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` },
        (payload) => {
          if (payload.new) {
            setProfile(payload.new)
            if (payload.new.role) {
              setRole(payload.new.role)
              localStorage.setItem('ix_user_role', payload.new.role)
            }
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  return (
    <AuthContext.Provider value={{ user, role, profile, loading: !isInitialized && loading, logOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  return useContext(AuthContext)
}
