import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { apiRequest } from '../lib/api'

const AuthContext = createContext({})

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [role, setRole] = useState(() => localStorage.getItem('ix_user_role'))
  const [profile, setProfile] = useState(null)

  const [loading, setLoading] = useState(true)
  const [isInitialized, setIsInitialized] = useState(false)

  const applyApiUser = useCallback((apiUser) => {
    if (!apiUser) return
    const firstName = apiUser.full_name?.split(' ')[0] || 'User'
    const lastName = apiUser.full_name?.split(' ').slice(1).join(' ') || ''
    setUser({
      id: apiUser.id,
      email: apiUser.email,
      user_metadata: {
        role: apiUser.role,
        institute_id: apiUser.institute_id,
        full_name: apiUser.full_name,
      },
    })
    setRole(apiUser.role)
    setProfile({
      id: apiUser.id,
      email: apiUser.email,
      name: apiUser.full_name,
      full_name: apiUser.full_name,
      first_name: firstName,
      last_name: lastName,
      role: apiUser.role,
      institute_id: apiUser.institute_id,
      teacher_id: apiUser.teacher_id || null,
      student_id: apiUser.student_id || null,
    })
    localStorage.setItem('ix_user_role', apiUser.role)
    localStorage.setItem('ix_api_user', JSON.stringify(apiUser))
    setLoading(false)
    setIsInitialized(true)
  }, [])

  const establishApiSession = useCallback(
    (accessToken, apiUser) => {
      localStorage.setItem('ix_api_token', accessToken)
      applyApiUser(apiUser)
    },
    [applyApiUser]
  )

  const fetchProfile = useCallback(async (userId) => {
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
  }, [])

  useEffect(() => {
    let mounted = true

    const syncUser = async (u) => {
      if (!u) {
        // Hydrate from local FastAPI JWT if present
        const apiToken = localStorage.getItem('ix_api_token')
        if (apiToken) {
          try {
            const apiUser = await apiRequest('/auth/me')
            if (mounted && apiUser) {
              applyApiUser(apiUser)
              return
            }
          } catch {
            const cached = localStorage.getItem('ix_api_user')
            if (cached && mounted) {
              try {
                applyApiUser(JSON.parse(cached))
                return
              } catch {
                // Fall through to clear invalid session
              }
            }
            localStorage.removeItem('ix_api_token')
            localStorage.removeItem('ix_api_user')
          }
        }

        if (mounted) {
          setUser(null)
          setRole(null)
          setProfile(null)
          localStorage.removeItem('ix_user_role')
          setLoading(false)
          setIsInitialized(true)
        }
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

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return
      if (event === 'SIGNED_OUT') {
        if (!localStorage.getItem('ix_api_token')) {
          syncUser(null)
        }
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') {
        syncUser(session?.user)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [applyApiUser, fetchProfile])

  const logOut = async () => {
    localStorage.removeItem('ix_api_token')
    localStorage.removeItem('ix_api_user')
    localStorage.removeItem('ix_user_role')
    setUser(null)
    setRole(null)
    setProfile(null)
    await supabase.auth.signOut().catch(() => {})
  }

  const refreshProfile = async () => {
    if (localStorage.getItem('ix_api_token')) {
      try {
        const apiUser = await apiRequest('/auth/me')
        applyApiUser(apiUser)
        return
      } catch {
        // Fallback to Supabase
      }
    }
    if (user?.id) await fetchProfile(user.id)
  }

  useEffect(() => {
    if (!user?.id || localStorage.getItem('ix_api_token')) return

    const channel = supabase
      .channel('profile-realtime')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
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
    <AuthContext.Provider
      value={{
        user,
        role,
        profile,
        loading: !isInitialized && loading,
        logOut,
        refreshProfile,
        establishApiSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  return useContext(AuthContext)
}
