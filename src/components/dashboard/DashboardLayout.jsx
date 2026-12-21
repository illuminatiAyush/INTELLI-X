import { useState } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { motion as Motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import navConfig from '../../config/navConfig'
import { LogOut, Menu, Sun, Moon, ChevronRight, Settings } from 'lucide-react'
import NotificationsMenu from '../NotificationsMenu'
import AIChatbot from './AIChatbot'
import { DashboardSkeleton } from '../ui/Skeletons'

/* ── Sidebar (top-level to preserve state/scroll across renders) ── */
const SidebarContent = ({
  collapsed = false,
  isDesktop = false,
  isDark,
  navItems,
  currentPath,
  onNavigateItem,
  displayName,
  roleLabel,
  initials,
  onLogout,
}) => (
  <div className="dashboard-sidebar h-full flex flex-col">
    {/* Logo row */}
    <div className="flex items-center gap-2.5 px-4 py-4 border-b border-dashboard-border">
      {collapsed ? (
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden mx-auto">
          <img
            src={isDark ? "/intellix-icon-white.svg" : "/intellix-icon-black.svg"}
            alt="iX"
            className="w-7 h-7 object-contain"
          />
        </div>
      ) : (
        <img
          src={isDark ? "/intellix-wordmark-white.png" : "/intellix-wordmark-black.png"}
          alt="IntelliX"
          className="h-6 w-auto object-contain"
        />
      )}
    </div>

    {/* Nav */}
    <nav className="flex-1 py-4 overflow-y-auto overflow-x-hidden">
      <div className="space-y-1">
        {navItems.map((item) => {
          const isActive =
            item.path === '/dashboard'
              ? currentPath === '/dashboard'
              : currentPath.startsWith(item.path)
          const Icon = item.icon
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/dashboard'}
              onClick={onNavigateItem}
              title={collapsed && isDesktop ? item.label : ''}
            >
              <div className={`dashboard-nav-item ${isActive ? 'active' : ''} ${collapsed && isDesktop ? 'justify-center !mx-2 !px-2' : ''}`}>
                <Icon size={18} strokeWidth={2} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </div>
            </NavLink>
          )
        })}
      </div>
    </nav>

    {/* Pinned Settings Item */}
    <div className="p-2 border-t border-dashboard-border">
      <NavLink
        to="/dashboard/settings"
        onClick={onNavigateItem}
        title={collapsed && isDesktop ? 'Settings' : ''}
      >
        <div className={`dashboard-nav-item ${currentPath.startsWith('/dashboard/settings') ? 'active' : ''} ${collapsed && isDesktop ? 'justify-center !mx-2 !px-2' : ''}`}>
          <Settings size={18} strokeWidth={2} className="shrink-0" />
          {!collapsed && <span className="truncate">Settings</span>}
        </div>
      </NavLink>
    </div>

    {/* User footer */}
    <div className="p-3 border-t border-dashboard-border">
      {/* Avatar */}
      <div className="flex items-center gap-3 p-2">
        <div className="dashboard-avatar flex-shrink-0">
          {initials}
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-dashboard-text truncate">{displayName}</p>
            <p className="text-xs text-dashboard-text-secondary">{roleLabel}</p>
          </div>
        )}
      </div>

      {/* Logout */}
      {!collapsed && (
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 rounded-lg px-3 py-2 mt-2 text-dashboard-text-secondary hover:bg-dashboard-border-light transition-colors text-sm font-medium"
        >
          <LogOut size={16} strokeWidth={2} />
          <span>Logout</span>
        </button>
      )}
      {collapsed && (
        <button
          onClick={onLogout}
          title="Logout"
          className="w-full flex items-center justify-center rounded-lg px-3 py-2 mt-2 text-dashboard-text-secondary hover:bg-dashboard-border-light transition-colors"
        >
          <LogOut size={16} strokeWidth={2} />
        </button>
      )}
    </div>
  </div>
)

const DashboardLayout = () => {
  const { user, role, profile, logOut, loading } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()

  const [mobileOpen, setMobileOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false) // Start hidden
  const [sidebarHovered, setSidebarHovered] = useState(false)

  const navItems = role ? (navConfig[role] || []) : []
  const currentPath = location.pathname

  const handleLogout = async () => {
    await logOut()
    navigate('/')
  }

  const roleLabels = { admin: 'Admin', master_admin: 'Master', teacher: 'Teacher', student: 'Student' }
  const roleLabel = roleLabels[role] || 'User'

  let displayName =
    profile?.name ||
    (profile?.first_name ? `${profile.first_name} ${profile.last_name || ''}`.trim() : null) ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'User'
  if (role === 'master_admin' && ['admin', 'user'].includes(displayName.toLowerCase())) displayName = 'Master'

  const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

  /* ── Breadcrumb ── */
  const currentItem = navItems.find((item) =>
    item.path === '/dashboard'
      ? currentPath === '/dashboard'
      : currentPath.startsWith(item.path)
  )

  return (
    <div className={`min-h-screen bg-dashboard-bg text-dashboard-text flex dashboard-layout ${isDark ? 'dark' : 'light'}`}>

      {/* ── Desktop Sidebar ── */}
      <Motion.aside
        onMouseEnter={() => setSidebarHovered(true)}
        onMouseLeave={() => {
          setSidebarHovered(false)
          setSidebarOpen(false)
        }}
        initial={false}
        animate={{
          width: sidebarOpen || sidebarHovered ? 240 : 64,
        }}
        transition={{ 
          type: 'tween', 
          ease: [0.25, 1, 0.5, 1], 
          duration: 0.35 
        }}
        className="hidden lg:flex flex-col fixed left-0 top-0 bottom-0 z-40 bg-dashboard-card border-r border-dashboard-border overflow-hidden shadow-xs will-change-[width]"
      >
        <SidebarContent
          collapsed={!(sidebarOpen || sidebarHovered)}
          isDesktop={true}
          isDark={isDark}
          navItems={navItems}
          currentPath={currentPath}
          onNavigateItem={() => setMobileOpen(false)}
          displayName={displayName}
          roleLabel={roleLabel}
          initials={initials}
          onLogout={handleLogout}
        />
      </Motion.aside>

      {/* ── Mobile Sidebar ── */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="lg:hidden fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
            />
            <Motion.aside
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="lg:hidden fixed left-0 top-0 bottom-0 z-50 bg-dashboard-card border-r border-dashboard-border"
              style={{ width: 240 }}
            >
              <SidebarContent
                collapsed={false}
                isDesktop={false}
                isDark={isDark}
                navItems={navItems}
                currentPath={currentPath}
                onNavigateItem={() => setMobileOpen(false)}
                displayName={displayName}
                roleLabel={roleLabel}
                initials={initials}
                onLogout={handleLogout}
              />
            </Motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── Main Content Area ── */}
      <Motion.div
        animate={{
          marginLeft: sidebarOpen || sidebarHovered ? 240 : 64,
        }}
        transition={{ 
          type: 'tween', 
          ease: [0.25, 1, 0.5, 1], 
          duration: 0.35 
        }}
        className="flex-1 flex flex-col hidden lg:flex"
      >
        {/* Top Header */}
        <header className="dashboard-header">
          {/* Left: breadcrumb */}
          <div className="flex items-center gap-4">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-sm">
              <span className="text-dashboard-text-secondary">IntelliX</span>
              <ChevronRight size={16} className="text-dashboard-text-muted" />
              <span className="text-dashboard-text-secondary">Dashboard</span>
              {currentItem && currentItem.path !== '/dashboard' && (
                <>
                  <ChevronRight size={16} className="text-dashboard-text-muted" />
                  <span className="text-dashboard-text font-semibold">{currentItem.label}</span>
                </>
              )}
            </div>
          </div>

          {/* Right: notifications + theme + user */}
          <div className="flex items-center gap-2">
            <NotificationsMenu />
            <button
              onClick={toggleTheme}
              className="p-2 text-dashboard-text-secondary hover:text-dashboard-text rounded-lg hover:bg-dashboard-border-light transition-colors flex-shrink-0 cursor-pointer"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-slate-600" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3.5 sm:p-6 overflow-y-auto">
          <div className="max-w-[1400px] mx-auto">
            {loading ? <DashboardSkeleton /> : <Outlet />}
          </div>
        </main>
      </Motion.div>

      {/* ── Mobile Content Area ── */}
      <div className="flex-1 flex flex-col lg:hidden min-w-0">
        {/* Top Header */}
        <header className="dashboard-header px-3 sm:px-6">
          {/* Left: mobile hamburger + breadcrumb */}
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-dashboard-text-secondary hover:text-dashboard-text rounded-lg hover:bg-dashboard-border-light transition-colors shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>

            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm min-w-0 truncate">
              <span className="text-dashboard-text-secondary hidden sm:inline">IntelliX</span>
              <ChevronRight size={14} className="text-dashboard-text-muted hidden sm:inline shrink-0" />
              <span className="text-dashboard-text-secondary">Dashboard</span>
              {currentItem && currentItem.path !== '/dashboard' && (
                <>
                  <ChevronRight size={14} className="text-dashboard-text-muted shrink-0" />
                  <span className="text-dashboard-text font-semibold truncate">{currentItem.label}</span>
                </>
              )}
            </div>
          </div>

          {/* Right: notifications + theme + user */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <NotificationsMenu />
            <button
              onClick={toggleTheme}
              className="p-2 text-dashboard-text-secondary hover:text-dashboard-text rounded-lg hover:bg-dashboard-border-light transition-colors flex-shrink-0 cursor-pointer"
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-slate-600" />}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-3.5 sm:p-6 overflow-y-auto">
          <div className="max-w-[1400px] mx-auto">
            {loading ? <DashboardSkeleton /> : <Outlet />}
          </div>
        </main>
      </div>

      {/* Global AI Assistant */}
      <AIChatbot />
    </div>
  )
}

export default DashboardLayout
