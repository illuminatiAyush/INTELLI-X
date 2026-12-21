import React, { useState, useEffect, useRef } from 'react'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import {
  Eye,
  EyeOff,
  ArrowRight,
  Sun,
  Moon,
  Mail,
  Lock,
  CheckCircle2,
  ArrowLeft,
  KeyRound,
  ShieldCheck,
  Check,
  AlertCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import './LandingPage.css'

// ── Interactive ASCII Canvas Background (Matching Landing Page Aesthetic) ──
const ASCII_CHARS = " .·:-=+*#@"

function AsciiBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const mouse = { x: -9999, y: -9999, active: false }
    let width = 0
    let height = 0
    let animId = 0
    let lastTime = 0
    let isIntersecting = true
    let asciiRgb = '255 255 255'
    const colorCache = new Map()

    const updateColor = () => {
      const root = canvas.closest('.landing-page-root') || document.documentElement
      const isLight = root.classList.contains('light') || document.documentElement.classList.contains('light')
      const val = getComputedStyle(root).getPropertyValue('--ascii').trim()
      asciiRgb = val && val !== '' ? val : (isLight ? '35 35 40' : '255 255 255')
      colorCache.clear()
    }

    const getColor = (alpha) => {
      const key = Math.min(100, Math.max(0, Math.round(100 * alpha)))
      let col = colorCache.get(key)
      if (!col) {
        col = `rgb(${asciiRgb} / ${key / 100})`
        colorCache.set(key, col)
      }
      return col
    }

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height)
      ctx.font = '11px ui-monospace, "Geist Mono", monospace'
      ctx.textBaseline = 'top'

      for (let y = 0; y < height; y += 14) {
        const rowFade = Math.max(0, 1 - y / (0.95 * height))
        for (let x = 0; x < width; x += 12) {
          const wave = (
            Math.sin(0.045 * x + 0.00045 * time) +
            Math.sin(0.07 * y - 0.00035 * time) +
            Math.sin((x - y) * 0.03 + 0.0006 * time)
          ) / 3

          const distToMouse = Math.hypot(x - mouse.x, y - mouse.y)
          const mouseInfluence = distToMouse < 140
            ? Math.pow(1 - distToMouse / 140, 1.35) * 0.55
            : 0

          const intensity = ((wave + 1) / 2) * 0.55 * rowFade + 0.35 * mouseInfluence
          const charIndex = Math.min(ASCII_CHARS.length - 1, Math.floor(intensity * ASCII_CHARS.length))

          if (charIndex !== 0 || mouseInfluence > 0.04) {
            const finalCharIdx = Math.max(charIndex, mouseInfluence > 0.35 ? 4 : (mouseInfluence > 0.1 ? 2 : 1))
            const baseAlpha = 0.12 + (finalCharIdx / ASCII_CHARS.length) * 0.35
            const hoverAlpha = 0.25 * mouseInfluence
            const alpha = Math.min(0.9, baseAlpha + hoverAlpha)

            if (mouseInfluence > 0.06) {
              const root = canvas.closest('.landing-page-root') || document.documentElement
              const isLight = root.classList.contains('light')
              ctx.fillStyle = isLight ? `rgba(132, 204, 22, ${alpha})` : `rgba(190, 242, 100, ${alpha})`
            } else {
              ctx.fillStyle = getColor(alpha)
            }

            ctx.fillText(ASCII_CHARS[finalCharIdx], x, y)
          }
        }
      }
    }

    const loop = (time) => {
      animId = requestAnimationFrame(loop)
      if (!isIntersecting) return
      if (time - lastTime < 35) return
      lastTime = time
      draw(time)
    }

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      if (width < 1 || height < 1) return
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(performance.now())
    }

    const handlePointerMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      mouse.active = true
    }

    const handlePointerLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
      mouse.active = false
    }

    updateColor()

    const resizeObserver = new ResizeObserver(handleResize)
    resizeObserver.observe(canvas)

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isIntersecting = entry.isIntersecting
    })
    intersectionObserver.observe(canvas)

    handleResize()

    if (!prefersReducedMotion) {
      window.addEventListener('pointermove', handlePointerMove, { passive: true })
      window.addEventListener('pointerleave', handlePointerLeave, { passive: true })
      animId = requestAnimationFrame(loop)
    }

    return () => {
      cancelAnimationFrame(animId)
      resizeObserver.disconnect()
      intersectionObserver.disconnect()
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none opacity-40 dark:opacity-30"
    />
  )
}

/* ── Field Component ── */
const Field = ({ label, error, rightLabel, children }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between">
      {label && (
        <label className="text-[12.5px] font-medium text-[var(--wl-fg)] tracking-tight select-none">
          {label}
        </label>
      )}
      {rightLabel}
    </div>
    {children}
    {error && (
      <Motion.p
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-xs text-rose-500 font-medium flex items-center gap-1.5 pt-0.5"
      >
        <span className="w-1 h-1 rounded-full bg-rose-500 shrink-0" />
        {error}
      </Motion.p>
    )}
  </div>
)

const AuthPage = () => {
  const { isDark, toggleTheme } = useTheme()
  const { role, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // Extract query parameters for invite link / pre-filling
  const searchParams = new URLSearchParams(location.search)
  const initialCode = (searchParams.get('code') || searchParams.get('invite') || '').trim()
  const initialEmail = (searchParams.get('email') || '').trim()

  const [mode, setMode] = useState(
    location.pathname === '/register' || location.pathname === '/activate' || initialCode
      ? 'activate'
      : 'login'
  )

  /* ── Login state ── */
  const [loginForm, setLoginForm] = useState({ email: initialEmail, password: '' })
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginSubmitted, setLoginSubmitted] = useState(false)
  const [loginErrors, setLoginErrors] = useState({})

  /* ── Account Activation state ── */
  const [actForm, setActForm] = useState({
    inviteCode: initialCode,
    email: initialEmail,
    password: '',
    confirmPassword: '',
  })
  const [actLoading, setActLoading] = useState(false)
  const [actSubmitted, setActSubmitted] = useState(false)
  const [actSuccessMsg, setActSuccessMsg] = useState('')
  const [actErrors, setActErrors] = useState({})

  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [prevSearch, setPrevSearch] = useState(location.search)

  if (prevSearch !== location.search) {
    setPrevSearch(location.search)
    const params = new URLSearchParams(location.search)
    const code = params.get('code') || params.get('invite')
    const email = params.get('email')
    if (code || email) {
      setActForm((prev) => ({
        ...prev,
        inviteCode: code ? code.trim() : prev.inviteCode,
        email: email ? email.trim() : prev.email,
      }))
      if (code) {
        setMode('activate')
      }
    }
  }

  /* sync URL path */
  useEffect(() => {
    const currentPath = location.pathname
    if (mode === 'login' && currentPath !== '/login') {
      window.history.replaceState(null, '', '/login')
    } else if (mode === 'activate' && currentPath !== '/activate' && currentPath !== '/register') {
      window.history.replaceState(null, '', '/activate')
    }
  }, [mode, location.pathname])

  /* redirect after login or activation */
  useEffect(() => {
    if (loginSubmitted && role && user) {
      const code = sessionStorage.getItem('pendingJoinCode')
      if (code) {
        sessionStorage.removeItem('pendingJoinCode')
        navigate(`/dashboard/join/${code}`)
      } else {
        navigate('/dashboard')
      }
    }
  }, [loginSubmitted, role, user, navigate])

  const switchMode = (m) => {
    setShowPassword(false)
    setShowConfirmPassword(false)
    setLoginErrors({})
    setActErrors({})
    setMode(m)
  }

  /* ── Login handlers ── */
  const validateLogin = () => {
    const e = {}
    if (!loginForm.email.trim()) e.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginForm.email)) e.email = 'Enter a valid email address'
    if (!loginForm.password) e.password = 'Password is required'
    else if (loginForm.password.length < 6) e.password = 'Minimum 6 characters'
    return e
  }

  const handleLoginChange = (e) => {
    setLoginForm((p) => ({ ...p, [e.target.name]: e.target.value }))
    if (loginErrors[e.target.name]) setLoginErrors((p) => ({ ...p, [e.target.name]: '' }))
  }

  const handleLoginSubmit = async (e) => {
    e.preventDefault()
    const errs = validateLogin()
    if (Object.keys(errs).length) {
      setLoginErrors(errs)
      return
    }
    setLoginLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginForm.email.trim(),
        password: loginForm.password,
      })
      if (error) {
        setLoginErrors({ email: error.message })
        setLoginLoading(false)
        return
      }
      setLoginSubmitted(true)
      setTimeout(() => setLoginLoading(false), 10000)
    } catch {
      setLoginErrors({ email: 'An unexpected authentication error occurred.' })
      setLoginLoading(false)
    }
  }

  /* ── Activate handlers ── */
  const validateActivate = () => {
    const e = {}
    const code = actForm.inviteCode.trim()
    if (!code) {
      e.inviteCode = 'Invite code or link token is required'
    } else if (code.length < 4) {
      e.inviteCode = 'Invite code must be at least 4 characters'
    }

    if (!actForm.email.trim()) {
      e.email = 'Email address is required'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(actForm.email)) {
      e.email = 'Enter a valid email address'
    }

    if (!actForm.password) {
      e.password = 'Password is required'
    } else if (actForm.password.length < 6) {
      e.password = 'Minimum 6 characters required'
    }

    if (!actForm.confirmPassword) {
      e.confirmPassword = 'Confirm your password'
    } else if (actForm.password !== actForm.confirmPassword) {
      e.confirmPassword = 'Passwords do not match'
    }

    return e
  }

  const handleActChange = (e) => {
    const { name, value } = e.target
    setActForm((p) => ({ ...p, [name]: value }))
    if (actErrors[name]) setActErrors((p) => ({ ...p, [name]: '' }))
  }

  const handleActivateSubmit = async (e) => {
    e.preventDefault()
    const errs = validateActivate()
    if (Object.keys(errs).length) {
      setActErrors(errs)
      return
    }

    setActLoading(true)
    const cleanCode = actForm.inviteCode.trim().toUpperCase()
    const cleanEmail = actForm.email.trim().toLowerCase()

    try {
      let instituteId = null
      let batchId = null
      let assignedRole = 'student'

      // Check Supabase invite_codes table / RPC first
      const { data: inviteData } = await supabase
        .rpc('verify_invite_code', { p_code: cleanCode, p_email: cleanEmail })
        .maybeSingle()

      if (inviteData?.institute_id) {
        instituteId = inviteData.institute_id
        assignedRole = inviteData.role || 'student'
        batchId = inviteData.batch_id || null
      }

      if (!instituteId) {
        // Check institute join code RPC
        const { data: instData } = await supabase
          .rpc('get_institute_by_code', { code: cleanCode })
          .maybeSingle()

        if (instData?.id) {
          instituteId = instData.id
        } else {
          // Check batch join code
          const { data: batchData } = await supabase
            .from('batches')
            .select('id, name, institute_id')
            .eq('join_code', cleanCode)
            .maybeSingle()

          if (batchData?.id) {
            batchId = batchData.id
            instituteId = batchData.institute_id
          } else {
            // Check institutes table directly
            const { data: instDirect } = await supabase
              .from('institutes')
              .select('id, name')
              .eq('join_code', cleanCode)
              .maybeSingle()

            if (instDirect?.id) {
              instituteId = instDirect.id
            }
          }
        }
      }

      // Check pre-registered student/teacher rosters
      if (!instituteId) {
        const { data: existingStudent } = await supabase
          .from('students')
          .select('id, institute_id')
          .eq('email', cleanEmail)
          .maybeSingle()

        if (existingStudent?.institute_id) {
          instituteId = existingStudent.institute_id
          assignedRole = 'student'
        } else {
          const { data: existingTeacher } = await supabase
            .from('teachers')
            .select('id, institute_id')
            .eq('email', cleanEmail)
            .maybeSingle()

          if (existingTeacher?.institute_id) {
            instituteId = existingTeacher.institute_id
            assignedRole = 'teacher'
          }
        }
      }

      // If code verification failed
      if (!instituteId) {
        setActErrors({
          inviteCode: 'Invalid or unverified invite code. Please contact your institute administrator.',
        })
        setActLoading(false)
        return
      }

      // Perform user activation / sign up
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: actForm.password,
        options: {
          data: {
            role: assignedRole,
            institute_id: instituteId,
            invite_code: cleanCode,
            activated: true,
            activated_at: new Date().toISOString(),
          },
        },
      })

      if (authError) {
        if (
          authError.message.includes('already registered') ||
          authError.message.includes('User already registered')
        ) {
          // Check if user credentials authenticate
          const { error: signInErr } = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password: actForm.password,
          })
          if (!signInErr) {
            setActSuccessMsg('Account already activated! Establishing session…')
            setActSubmitted(true)
            setTimeout(() => {
              navigate('/dashboard')
            }, 1200)
            return
          } else {
            setActErrors({
              email:
                'This account is already registered. Please Sign In, or use password reset if forgotten.',
            })
            setActLoading(false)
            return
          }
        } else {
          setActErrors({ email: authError.message })
          setActLoading(false)
          return
        }
      }

      if (batchId) {
        sessionStorage.setItem('pendingJoinCode', cleanCode)
      }

      setActSuccessMsg('Account activated! Establishing workspace session…')
      setActSubmitted(true)

      // Auto sign-in if session was not automatically populated
      if (!authData.session) {
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: actForm.password,
        })
      }

      setTimeout(() => {
        const pendingCode = sessionStorage.getItem('pendingJoinCode')
        if (pendingCode) {
          sessionStorage.removeItem('pendingJoinCode')
          navigate(`/dashboard/join/${pendingCode}`)
        } else {
          navigate('/dashboard')
        }
      }, 1600)
    } catch {
      setActErrors({
        inviteCode: 'An unexpected error occurred during account activation.',
      })
      setActLoading(false)
    }
  }

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({ provider: 'google' })
  }

  const isPasswordMatch =
    actForm.confirmPassword.length > 0 &&
    actForm.password.length >= 6 &&
    actForm.password === actForm.confirmPassword

  const isPasswordMismatch =
    actForm.confirmPassword.length > 0 &&
    actForm.password !== actForm.confirmPassword

  return (
    <div className={`min-h-screen flex flex-col justify-between bg-dashboard-bg text-dashboard-text ${isDark ? 'dark' : 'light'} relative selection:bg-lime-500/20 overflow-x-hidden`}>

      {/* ── Background ASCII Canvas ── */}
      <AsciiBackground />

      {/* ── Navigation Header (Dashboard Aligned) ── */}
      <header className="relative z-20 border-b border-dashboard-border bg-dashboard-card/90 backdrop-blur-md px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <img
              src={isDark ? "/intellix-wordmark-white.png" : "/intellix-wordmark-black.png"}
              alt="IntelliX"
              className="h-6 sm:h-7 w-auto object-contain transition-opacity group-hover:opacity-80"
            />
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashboard-border bg-dashboard-card hover:bg-dashboard-border-light text-xs font-medium text-dashboard-text-secondary hover:text-dashboard-text transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Home</span>
            </Link>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-dashboard-border bg-dashboard-card hover:bg-dashboard-border-light text-dashboard-text-secondary hover:text-dashboard-text transition-colors cursor-pointer"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          </div>
        </div>
      </header>

      {/* ── Main Layout: Clean Editorial + Auth Card ── */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
        <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">

          {/* ══ LEFT: Minimal Brand Headline ══ */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-center pr-6">
            <h1 className="text-4xl sm:text-5xl font-normal text-dashboard-text tracking-tight leading-[1.12] font-heading">
              The <span className="font-editorial-italic text-lime-600 dark:text-lime-400">intelligent</span> command center for modern institutes.
            </h1>
          </div>

          {/* ══ RIGHT: Auth Card (Dashboard Surface) ══ */}
          <div className="w-full lg:col-span-6 max-w-md mx-auto">
            <Motion.div
              layout
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative rounded-2xl bg-dashboard-card border border-dashboard-border p-6 sm:p-8 shadow-xl overflow-hidden"
            >

              {/* Segmented Mode Selector */}
              <div className="relative p-1 rounded-xl bg-dashboard-bg border border-dashboard-border flex items-center mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`relative flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 z-10 flex items-center justify-center cursor-pointer select-none ${
                    mode === 'login'
                      ? 'text-dashboard-text'
                      : 'text-dashboard-text-secondary hover:text-dashboard-text'
                  }`}
                >
                  {mode === 'login' && (
                    <Motion.div
                      layoutId="activeAuthTab"
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      className="absolute inset-0 rounded-lg bg-dashboard-card border border-dashboard-border shadow-xs"
                    />
                  )}
                  <span className="relative z-10">Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('activate')}
                  className={`relative flex-1 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 z-10 flex items-center justify-center cursor-pointer select-none ${
                    mode === 'activate'
                      ? 'text-dashboard-text'
                      : 'text-dashboard-text-secondary hover:text-dashboard-text'
                  }`}
                >
                  {mode === 'activate' && (
                    <Motion.div
                      layoutId="activeAuthTab"
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      className="absolute inset-0 rounded-lg bg-dashboard-card border border-dashboard-border shadow-xs"
                    />
                  )}
                  <span className="relative z-10">Activate Account</span>
                </button>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                {mode === 'login' ? (
                  /* ─── LOGIN VIEW ─── */
                  <Motion.div
                    key="login"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="mb-5">
                      <h2 className="text-xl font-bold text-dashboard-text tracking-tight font-heading">
                        Sign In
                      </h2>
                    </div>

                    <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                      {/* Email Field */}
                      <Field label="Email Address" error={loginErrors.email}>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-dashboard-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            name="email"
                            type="email"
                            autoComplete="email"
                            value={loginForm.email}
                            onChange={handleLoginChange}
                            placeholder="name@institute.com"
                            className="dashboard-input pl-10"
                          />
                        </div>
                      </Field>

                      {/* Password Field */}
                      <Field
                        label="Password"
                        error={loginErrors.password}
                        rightLabel={
                          <span className="text-[11px] font-medium text-dashboard-text-secondary hover:text-lime-600 dark:hover:text-lime-400 cursor-pointer transition-colors">
                            Forgot?
                          </span>
                        }
                      >
                        <div className="relative">
                          <Lock className="w-4 h-4 text-dashboard-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={loginForm.password}
                            onChange={handleLoginChange}
                            placeholder="••••••••"
                            className="dashboard-input pl-10 pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-dashboard-text-muted hover:text-dashboard-text transition-colors"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </Field>

                      {/* Submit Button */}
                      <button
                        type="submit"
                        disabled={loginLoading}
                        className="w-full h-11 dashboard-btn-primary rounded-xl text-xs uppercase tracking-wider mt-2 group"
                      >
                        {loginLoading ? (
                          <>
                            <span className="w-4 h-4 rounded-full border-2 border-current/30 border-t-current animate-spin shrink-0" />
                            <span>Signing in…</span>
                          </>
                        ) : (
                          <>
                            <span>Sign In</span>
                            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                          </>
                        )}
                      </button>
                    </form>

                    {/* Divider */}
                    <div className="flex items-center gap-3 my-5">
                      <div className="flex-1 h-px bg-dashboard-border" />
                      <span className="text-[10px] font-mono uppercase tracking-widest text-dashboard-text-muted">
                        or
                      </span>
                      <div className="flex-1 h-px bg-dashboard-border" />
                    </div>

                    {/* Google OAuth Button */}
                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      className="w-full h-10 bg-dashboard-bg hover:bg-dashboard-border-light border border-dashboard-border text-dashboard-text text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-2.5"
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                      </svg>
                      <span>Continue with Google</span>
                    </button>

                    {/* Bottom Switch to Activate */}
                    <p className="mt-5 text-center text-xs text-dashboard-text-secondary">
                      Have an invite code?{' '}
                      <button
                        type="button"
                        onClick={() => switchMode('activate')}
                        className="font-semibold text-lime-600 dark:text-lime-400 hover:underline transition-colors"
                      >
                        Activate account
                      </button>
                    </p>
                  </Motion.div>
                ) : (
                  /* ─── ACTIVATE ACCOUNT VIEW ─── */
                  <Motion.div
                    key="activate"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.2 }}
                  >
                    {actSubmitted ? (
                      <div className="py-10 flex flex-col items-center text-center space-y-3.5">
                        <div className="w-12 h-12 rounded-xl bg-lime-500/15 border border-lime-500/30 text-lime-600 dark:text-lime-400 flex items-center justify-center">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <h3 className="text-xl font-bold text-dashboard-text font-heading">
                          Account Activated
                        </h3>
                        <p className="text-xs text-dashboard-text-secondary max-w-xs leading-relaxed">
                          {actSuccessMsg || 'Profile linked with your institute.'}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="mb-5">
                          <h2 className="text-xl font-bold text-dashboard-text tracking-tight font-heading">
                            Activate Account
                          </h2>
                        </div>

                        <form onSubmit={handleActivateSubmit} noValidate className="space-y-3.5">
                          {/* Invite Code */}
                          <Field label="Code" error={actErrors.inviteCode}>
                            <div className="relative">
                              <KeyRound className="w-4 h-4 text-dashboard-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                name="inviteCode"
                                type="text"
                                value={actForm.inviteCode}
                                onChange={handleActChange}
                                placeholder="INVITE-CODE"
                                className="dashboard-input pl-10 font-mono tracking-widest uppercase"
                              />
                            </div>
                          </Field>

                          {/* Email Address */}
                          <Field
                            label="Registered Email"
                            error={actErrors.email}
                            rightLabel={
                              initialEmail ? (
                                <span className="text-[11px] font-medium text-lime-600 dark:text-lime-400">
                                  Pre-filled
                                </span>
                              ) : null
                            }
                          >
                            <div className="relative">
                              <Mail className="w-4 h-4 text-dashboard-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                name="email"
                                type="email"
                                autoComplete="email"
                                value={actForm.email}
                                onChange={handleActChange}
                                placeholder="student@institute.com"
                                className="dashboard-input pl-10"
                              />
                            </div>
                          </Field>

                          {/* Create Password */}
                          <Field label="Create Password" error={actErrors.password}>
                            <div className="relative">
                              <Lock className="w-4 h-4 text-dashboard-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={actForm.password}
                                onChange={handleActChange}
                                placeholder="Min 6 characters"
                                className="dashboard-input pl-10 pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-dashboard-text-muted hover:text-dashboard-text transition-colors"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </Field>

                          {/* Confirm Password */}
                          <Field
                            label="Confirm Password"
                            error={actErrors.confirmPassword}
                            rightLabel={
                              isPasswordMatch ? (
                                <span className="text-[11px] font-medium text-lime-600 dark:text-lime-400 flex items-center gap-1">
                                  <Check className="w-3 h-3" /> Match
                                </span>
                              ) : isPasswordMismatch ? (
                                <span className="text-[11px] font-medium text-rose-500">
                                  Mismatch
                                </span>
                              ) : null
                            }
                          >
                            <div className="relative">
                              <ShieldCheck className="w-4 h-4 text-dashboard-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                name="confirmPassword"
                                type={showConfirmPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                value={actForm.confirmPassword}
                                onChange={handleActChange}
                                placeholder="Re-enter password"
                                className="dashboard-input pl-10 pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmPassword((v) => !v)}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-dashboard-text-muted hover:text-dashboard-text transition-colors"
                              >
                                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </Field>

                          {/* Submit Button */}
                          <button
                            type="submit"
                            disabled={actLoading}
                            className="w-full h-11 dashboard-btn-primary rounded-xl text-xs uppercase tracking-wider mt-3 group"
                          >
                            {actLoading ? (
                              <>
                                <span className="w-4 h-4 rounded-full border-2 border-current/30 border-t-current animate-spin shrink-0" />
                                <span>Activating…</span>
                              </>
                            ) : (
                              <>
                                <span>Activate Account</span>
                                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                              </>
                            )}
                          </button>
                        </form>

                        {/* Bottom Switch back to Login */}
                        <p className="mt-4 text-center text-xs text-dashboard-text-secondary">
                          Already activated?{' '}
                          <button
                            type="button"
                            onClick={() => switchMode('login')}
                            className="font-semibold text-lime-600 dark:text-lime-400 hover:underline transition-colors"
                          >
                            Sign in
                          </button>
                        </p>
                      </>
                    )}
                  </Motion.div>
                )}
              </AnimatePresence>

            </Motion.div>
          </div>

        </div>
      </main>

      {/* ── Minimal Footer ── */}
      <footer className="relative z-10 border-t border-dashboard-border py-4 px-4 sm:px-8 bg-dashboard-card/70 text-xs text-dashboard-text-muted font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 IntelliX</span>
          <div className="flex items-center gap-4">
            <Link to="/" className="hover:text-dashboard-text transition-colors">Overview</Link>
          </div>
        </div>
      </footer>

    </div>
  )
}

export default AuthPage