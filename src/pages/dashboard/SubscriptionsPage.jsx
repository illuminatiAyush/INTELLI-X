import { motion as Motion } from 'framer-motion'
import { CreditCard, Building2, Users, Calendar } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import StatsCard from '../../components/ui/StatsCard'
import { useAppQuery } from '../../hooks/useAppQuery'
import { DashboardSkeleton } from '../../components/ui/Skeletons'

const SubscriptionsPage = () => {
  const { data: subscriptionsData, loading: subscriptionsLoading } = useAppQuery('admin-subscriptions', async () => {
    const { data: instList } = await supabase.from('institutes').select('id, name, owner_name, email, created_at').order('created_at', { ascending: false })
    // Fetch user counts per institute
    const enriched = await Promise.all(
      (instList || []).map(async inst => {
        const { count } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('institute_id', inst.id)
        return { ...inst, userCount: count || 0 }
      })
    )
    return enriched
  })

  const loading = subscriptionsLoading && !subscriptionsData
  const institutes = subscriptionsData || []

  if (loading) return <DashboardSkeleton />

  return (
    <div className="space-y-8">
      <div>
        <Motion.h1
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
        >
          Subscriptions
        </Motion.h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard title="Total Institutes" value={institutes.length} icon={Building2} color="purple" />
        <StatsCard title="Total Users" value={institutes.reduce((s, i) => s + i.userCount, 0)} icon={Users} color="blue" />
        <StatsCard title="Plan" value="Free Tier" icon={CreditCard} color="green" />
      </div>

      <Motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="dashboard-card p-6"
      >
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 rounded-lg bg-dashboard-border-light text-dashboard-text border border-dashboard-border">
            <Building2 className="w-5 h-5" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-dashboard-text">Registered Institutes</h2>
        </div>

        {institutes.length === 0 ? (
          <p className="text-dashboard-text-secondary text-sm py-4 text-center">No institutes registered yet</p>
        ) : (
          <div className="space-y-3">
            {institutes.map(inst => (
              <div
                key={inst.id}
                className="flex items-center justify-between px-5 py-4 rounded-xl border border-dashboard-border bg-dashboard-bg hover:border-dashboard-primary/40 transition-all group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-dashboard-border-light text-dashboard-text border border-dashboard-border flex items-center justify-center font-bold text-sm">
                    {inst.name?.charAt(0)?.toUpperCase() || 'I'}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-dashboard-text transition-colors">
                      {inst.name}
                    </p>
                    <p className="text-xs text-dashboard-text-secondary font-medium mt-0.5">
                      {inst.owner_name || 'No owner'} • {inst.email || 'No email'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1.5 text-sm">
                    <Users className="w-3.5 h-3.5 text-dashboard-text-muted" />
                    <span className="font-semibold text-dashboard-text">{inst.userCount}</span>
                    <span className="text-dashboard-text-secondary">users</span>
                  </div>
                  <p className="text-xs text-dashboard-text-muted mt-0.5 flex items-center gap-1 justify-end">
                    <Calendar className="w-3 h-3" />
                    Since {new Date(inst.created_at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Motion.div>
    </div>
  )
}

export default SubscriptionsPage

