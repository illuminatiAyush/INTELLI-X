import { useState, useEffect } from 'react'
import { motion as Motion } from 'framer-motion'
import { Trophy, RefreshCw } from 'lucide-react'
import { Select } from '../../components/ui/FormField'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useAppQuery } from '../../hooks/useAppQuery'
import { CardSkeleton } from '../../components/ui/Skeletons'
import { FALLBACK_BATCHES, FALLBACK_TESTS, FALLBACK_LEADERBOARD, mergeWithMock } from '../../demo/dashboardMockData'
import { isValidUuid } from '../../utils/uuid'

const LeaderboardPage = ({ hideHeader = false }) => {
  const { user, role } = useAuth()
  const [currentStudentId, setCurrentStudentId] = useState(null)
  
  const { data: initialData, loading: initialLoading } = useAppQuery(`leaderboard-init-${role}-${user?.id}`, async () => {
    if (!user) return { batches: [] }
    
    if (role === 'student') {
      // Use user.id directly — batch_students.student_id FK points to students.profile_id
      setCurrentStudentId(user.id)
      
      const { data: batchStudents } = await supabase.from('batch_students').select('batch_id').eq('student_id', user.id)
      const batchIds = (batchStudents || []).map(bs => bs.batch_id)
      
      const { data: batchesData } = await supabase.from('batches').select('id, name').in('id', batchIds).order('name')
      return { batches: batchesData || [] }
    }

    let query = supabase.from('batches').select('id, name').order('name')
    if (role === 'teacher') query = query.eq('teacher_id', user.id)
    const { data } = await query
    return { batches: data || [] }
  }, { enabled: !!user })

  const fallbackBatches = FALLBACK_BATCHES.map(b => ({ id: b.id, name: b.name }))
  const batches = mergeWithMock(initialData?.batches, fallbackBatches, (b) => b.id || b.name, 8)
  const isInitialLoading = initialLoading && !initialData
  const [selectedBatch, setSelectedBatch] = useState('')
  const [tests, setTests] = useState([])
  const [selectedTest, setSelectedTest] = useState('')
  const [leaderboard, setLeaderboard] = useState(FALLBACK_LEADERBOARD)
  const [loading, setLoading] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (batches.length > 0 && !selectedBatch) {
      setSelectedBatch(batches[0].id)
    }
  }, [batches, selectedBatch])

  useEffect(() => {
    const fetchTests = async () => {
      if (!selectedBatch) return
      const fallbackTests = FALLBACK_TESTS.map(t => ({ id: t.id, title: t.title }))
      if (!isValidUuid(selectedBatch)) {
        const matched = FALLBACK_TESTS.filter(t => t.batch_id === selectedBatch)
        const list = (matched.length ? matched : FALLBACK_TESTS).map(t => ({ id: t.id, title: t.title }))
        setTests(list)
        if (list.length > 0) setSelectedTest(list[0].id)
        return
      }
      try {
        const { data } = await supabase
          .from('tests')
          .select('id, title')
          .eq('batch_id', selectedBatch)
          .eq('status', 'published')
          .order('date', { ascending: false })

        const effectiveTests = mergeWithMock(data, fallbackTests, (t) => t.id || t.title, 8)
        setTests(effectiveTests)
        if (effectiveTests?.length > 0) setSelectedTest(effectiveTests[0].id)
        else setSelectedTest('')
      } catch (err) {
        console.error('Error fetching tests:', err)
        setTests(fallbackTests)
        if (fallbackTests.length > 0) setSelectedTest(fallbackTests[0].id)
      }
    }
    fetchTests()
  }, [selectedBatch])

  const fetchLeaderboard = async () => {
    if (!isValidUuid(selectedTest)) {
      setLeaderboard(FALLBACK_LEADERBOARD)
      return
    }
    setRefreshing(true)
    try {
      // PART 1 & 2: CORRECT QUERY LOGIC - Fetch all results for selected_test_id
      const { data, error } = await supabase
        .from('results')
        .select(`
          student_id, 
          marks, 
          students!inner(name, email), 
          tests!inner(total_marks)
        `)
        .eq('test_id', selectedTest)
      
      if (error) throw error

      // PART 3: SORT LEADERBOARD by marks DESC
      const sorted = (data && data.length > 0)
        ? data
            .map((r, i) => {
              if (i === 0) console.log('Leaderboard Result Sample:', r);
              const studentName = r.students?.full_name || r.students?.name || 'Unknown';
              return {
                student_id: r.student_id,
                name: studentName,
                email: r.students?.email,
                totalMarks: r.marks,
                totalPossible: r.tests?.total_marks || 100,
                percentage: r.tests?.total_marks ? ((r.marks / r.tests.total_marks) * 100).toFixed(1) : 0
              }
            })
            .sort((a, b) => b.totalMarks - a.totalMarks)
            .map((s, i) => ({ ...s, rank: i + 1 }))
        : FALLBACK_LEADERBOARD

      setLeaderboard(sorted)
    } catch (err) {
      console.error(err)
      setLeaderboard(FALLBACK_LEADERBOARD)
    } finally {
      setRefreshing(false)
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!selectedTest) {
      setLeaderboard([])
      setLoading(false)
      return
    }
    setLoading(true)
    fetchLeaderboard()
  }, [selectedTest])

  // Realtime subscription for live updates
  useEffect(() => {
    if (!selectedBatch) return

    const channel = supabase
      .channel('leaderboard-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'results' },
        () => {
          fetchLeaderboard()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [selectedBatch])

  const getRankStyle = (rank, isCurrentUser) => {
    if (isCurrentUser) return 'bg-lime-500/10 border-lime-500/40 shadow-sm'
    if (rank === 1) return 'bg-dashboard-card border-amber-500/40'
    if (rank === 2) return 'bg-dashboard-card border-slate-400/40'
    if (rank === 3) return 'bg-dashboard-card border-orange-500/40'
    return 'bg-dashboard-card border-dashboard-border'
  }

  const getRankIcon = (rank) => {
    if (rank === 1) return <span className="text-3xl">🥇</span>
    if (rank === 2) return <span className="text-3xl">🥈</span>
    if (rank === 3) return <span className="text-3xl">🥉</span>
    return <span className="text-sm font-bold text-dashboard-text-muted">#{rank}</span>
  }

  const batchOptions = batches.map((b) => ({ value: b.id, label: b.name }))
  const testOptions = tests.map((t) => ({ value: t.id, label: t.title }))

  return (
    <div className="space-y-8">
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-500 border border-amber-500/25">
              <Trophy className="w-5 h-5" />
            </div>
            <Motion.h1 
              initial={{ opacity: 0, x: -10 }} 
              animate={{ opacity: 1, x: 0 }} 
              className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
            >
              Leaderboard
            </Motion.h1>
          </div>
          <button
            onClick={fetchLeaderboard}
            disabled={refreshing || !selectedTest}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-dashboard-card border border-dashboard-border text-dashboard-text-secondary hover:text-dashboard-text text-sm font-medium transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
        <div className="bg-dashboard-card p-4 rounded-2xl border border-dashboard-border">
          <Select label="Select Batch" options={batchOptions} value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} />
        </div>
        <div className="bg-dashboard-card p-4 rounded-2xl border border-dashboard-border">
          <Select 
            label="Select Test" 
            options={testOptions} 
            value={selectedTest} 
            onChange={(e) => setSelectedTest(e.target.value)} 
            disabled={!selectedBatch || tests.length === 0}
          />
        </div>
      </div>

      {!selectedBatch ? (
        <div className="text-center py-20 bg-dashboard-card/50 rounded-2xl border border-dashed border-dashboard-border">
          <p className="text-dashboard-text-secondary font-medium">Please select a batch to view leaderboard</p>
        </div>
      ) : tests.length === 0 ? (
        <div className="text-center py-20 bg-dashboard-card/50 rounded-2xl border border-dashed border-dashboard-border">
          <p className="text-dashboard-text-secondary font-medium">No published tests found for this batch</p>
        </div>
      ) : (isInitialLoading || loading) ? (
        <div className="space-y-4 max-w-4xl">
          {[...Array(6)].map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : leaderboard.length === 0 ? (
        <div className="text-center py-20 bg-dashboard-card rounded-2xl border border-dashed border-dashboard-border">
          <Trophy className="w-16 h-16 mx-auto mb-4 text-dashboard-text-muted opacity-30" />
          <p className="text-dashboard-text-secondary font-medium text-lg">No attempts yet for this test</p>
        </div>
      ) : (
        <div className="space-y-4 max-w-4xl">
          {leaderboard.map((entry, i) => {
            const isCurrentUser = role === 'student' && entry.student_id === currentStudentId
            return (
              <Motion.div
                key={entry.student_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-6 sm:py-5 rounded-2xl border transition-all hover:scale-[1.01] ${getRankStyle(entry.rank, isCurrentUser)}`}
              >
                <div className="flex items-center gap-3 sm:gap-6 min-w-0">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center shrink-0">
                    {getRankIcon(entry.rank)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm sm:text-base font-bold text-dashboard-text truncate">{entry.name}</p>
                      {isCurrentUser && (
                        <span className="px-2 py-0.5 rounded-md bg-dashboard-primary text-[10px] font-bold text-[var(--dashboard-primary-fg)] uppercase tracking-wider shrink-0">You</span>
                      )}
                    </div>
                    <p className="text-xs text-dashboard-text-secondary font-medium mt-0.5 truncate">
                      Scored {entry.totalMarks} out of {entry.totalPossible}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end sm:text-right border-t sm:border-t-0 pt-2 sm:pt-0 border-dashboard-border">
                  <span className="sm:hidden text-xs text-dashboard-text-secondary font-bold uppercase tracking-wider">Score</span>
                  <div>
                    <p className="text-xl sm:text-2xl font-black text-dashboard-text">{entry.percentage}%</p>
                    <p className="hidden sm:block text-[10px] uppercase tracking-widest font-bold text-dashboard-text-muted">score</p>
                  </div>
                </div>
              </Motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default LeaderboardPage

