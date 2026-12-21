import { motion as Motion } from 'framer-motion'
import { BarChart3, Users, ClipboardCheck, TrendingUp, AlertTriangle, Trophy } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import StatsCard from '../../components/ui/StatsCard'
import { useAppQuery } from '../../hooks/useAppQuery'
import { DashboardSkeleton } from '../../components/ui/Skeletons'
import { FALLBACK_ANALYTICS, mergeWithMock } from '../../demo/dashboardMockData'

// Import student analytics components
import {
  fetchStudentStats,
  fetchTestScores,
  fetchSubjectPerformance,
} from '../../services/profileService'
import PerformanceChart from '../../components/profile/PerformanceChart'
import StrengthWeak from '../../components/profile/StrengthWeak'
import Achievements from '../../components/profile/Achievements'
import Notifications from '../../components/profile/Notifications'
import Goals from '../../components/profile/Goals'

const AnalyticsPage = () => {
  const { role, profile } = useAuth()
  const { data: analyticsData, loading: analyticsLoading } = useAppQuery('analytics-metrics' + (role === 'student' ? '-student' : ''), async () => {
    if (!profile) return null
    
    // Use profile.id directly — all FKs (batch_students, results, attendance) reference students.profile_id
    const resolvedStudentId = profile.id;

    // DIFFERENT LOGIC FOR STUDENT - Enhanced with detailed analytics
    if (role === 'student') {
      // 1. Fetch enhanced data for detailed analytics
      const [
        { data: myAttendance },
        { data: myResults },
        { data: allResults },
        { data: myBatches },
        stats,
        testScores,
        subjects
      ] = await Promise.all([
        supabase.from('attendance').select('status, batch_id').eq('student_id', resolvedStudentId).limit(500),
        supabase.from('results').select('marks, tests!inner(total_marks, batch_id, title)').eq('student_id', resolvedStudentId).limit(200),
        supabase.from('results').select('student_id, marks, tests!inner(total_marks)').limit(500),
        supabase.from('batch_students').select('batches(id, name, subject)').eq('student_id', resolvedStudentId).limit(50),
        fetchStudentStats(resolvedStudentId),
        fetchTestScores(resolvedStudentId),
        fetchSubjectPerformance(resolvedStudentId)
      ])

      // 2. Process Attendance
      const attTotal = myAttendance?.length || 0
      const attPresent = myAttendance?.filter(a => a.status === 'present').length || 0
      const attRate = attTotal ? ((attPresent / attTotal) * 100).toFixed(1) : 0

      // 3. Process Results
      const resultsList = myResults || []
      const totalMarks = resultsList.reduce((s, r) => s + (r.marks || 0), 0)
      const totalPossible = resultsList.reduce((s, r) => s + (r.tests?.total_marks || 100), 0)
      const avgScore = totalPossible ? ((totalMarks / totalPossible) * 100).toFixed(1) : 0

      // 4. Calculate Rank (Simple global rank by avg %)
      const studentAvgScores = {}
      allResults?.forEach(r => {
        if (!studentAvgScores[r.student_id]) studentAvgScores[r.student_id] = { m: 0, p: 0 }
        studentAvgScores[r.student_id].m += (r.marks || 0)
        studentAvgScores[r.student_id].p += (r.tests?.total_marks || 100)
      })
      const rankings = Object.entries(studentAvgScores)
        .map(([id, s]) => ({ id, avg: s.p ? (s.m / s.p) : 0 }))
        .sort((a, b) => b.avg - a.avg)
      
      const myRank = rankings.findIndex(r => String(r.id) === String(resolvedStudentId)) + 1 || '-'

      // 5. Batch Performance for Student
      const processedBatches = (myBatches || []).map(b => {
        const batchId = b.batches?.id
        const batchAtt = (myAttendance || []).filter(a => a.batch_id === batchId)
        const bTotal = batchAtt.length
        const bPresent = batchAtt.filter(a => a.status === 'present').length
        const bRate = bTotal ? ((bPresent / bTotal) * 100).toFixed(1) : 0

        const batchRes = resultsList.filter(r => r.tests?.batch_id === batchId)
        const bMarks = batchRes.reduce((s, r) => s + (r.marks || 0), 0)
        const bPossible = batchRes.reduce((s, r) => s + (r.tests?.total_marks || 100), 0)
        const bAvg = bPossible ? ((bMarks / bPossible) * 100).toFixed(1) : 0

        return {
          id: batchId,
          name: b.batches?.name,
          subject: b.batches?.subject,
          attendanceRate: bRate,
          avgMarks: bAvg,
          testsTaken: batchRes.length
        }
      })

      return {
        isStudent: true,
        overallStats: {
          avgAttendance: attRate,
          totalTests: resultsList.length,
          avgScore: avgScore,
          rank: myRank
        },
        batchStats: processedBatches,
        recentResults: resultsList.slice(0, 5).map(r => ({
          title: r.tests?.title,
          marks: r.marks,
          total: r.tests?.total_marks,
          percent: ((r.marks / (r.tests?.total_marks || 100)) * 100).toFixed(1)
        })),
        // Enhanced analytics data
        detailedStats: stats,
        testScores: testScores,
        subjects: subjects,
        currentGoalStats: stats ? { score: stats.avgScore || 0, rank: stats.rank || '-' } : undefined
      }
    }

    // DIFFERENT LOGIC FOR ADMIN/TEACHER
    if (role === 'teacher') {
      // For teachers, only show analytics for their assigned batches
      const { data: teacherBatches } = await supabase
        .from('batches')
        .select('id, name, subject')
        .eq('teacher_id', profile.id)

      const teacherBatchIds = teacherBatches?.map(b => b.id) || []
      
      if (teacherBatchIds.length === 0) {
        return {
          isTeacher: true,
          batchStats: [],
          topStudents: [],
          weakStudents: [],
          overallStats: { totalStudents: 0, avgAttendance: 0, totalTests: 0, avgScore: 0 }
        }
      }

      // Fetch attendance only for teacher's batches
      const { data: attendance } = await supabase
        .from('attendance')
        .select('batch_id, status')
        .in('batch_id', teacherBatchIds)

      // Fetch results only for teacher's batches
      const { data: results } = await supabase
        .from('results')
        .select(`
          student_id, 
          marks, 
          tests!inner(total_marks, batch_id),
          students(id, name)
        `)
        .in('tests.batch_id', teacherBatchIds)
      
      // Fetch student count for teacher's batches
      const { data: batch_students } = await supabase
        .from('batch_students')
        .select('student_id, batch_id')
        .in('batch_id', teacherBatchIds)
      
      // Fetch test count for teacher's batches
      const { count: testCount } = await supabase
        .from('tests')
        .select('id', { count: 'exact', head: true })
        .in('batch_id', teacherBatchIds)

      const batchList = teacherBatches || []
      const attendanceList = attendance || []
      const resultsList = results || []
      const batchStudentsList = batch_students || []

      const batchAnalytics = batchList.map(batch => {
        const batchAttendance = attendanceList.filter(a => a.batch_id === batch.id)
        const present = batchAttendance.filter(a => a.status === 'present').length
        const total = batchAttendance.length
        const rate = total ? ((present / total) * 100).toFixed(1) : 0
        const batchResults = resultsList.filter(r => r.tests?.batch_id === batch.id)
        const avgMarks = batchResults.length ? (batchResults.reduce((s, r) => s + r.marks, 0) / batchResults.length).toFixed(1) : 0
        return { 
          ...batch, 
          studentCount: batchStudentsList.filter(s => s.batch_id === batch.id).length, 
          attendanceRate: rate, 
          avgMarks, 
          testsTaken: batchResults.length 
        }
      })

      const studentScores = {}
      resultsList.forEach((r) => {
        if (!studentScores[r.student_id]) {
          studentScores[r.student_id] = { 
            totalMarks: 0, 
            totalPossible: 0, 
            count: 0,
            student: r.students 
          }
        }
        studentScores[r.student_id].totalMarks += r.marks
        studentScores[r.student_id].totalPossible += (r.tests?.total_marks || 100)
        studentScores[r.student_id].count += 1
      })

      const scoredStudents = Object.entries(studentScores).map(([sid, s]) => {
        const student = s.student || { name: "Unknown" }
        const studentName = student?.full_name || student?.name || "Unknown";
        
        return { 
          id: sid, 
          name: studentName, 
          percentage: s.totalPossible ? ((s.totalMarks / s.totalPossible) * 100).toFixed(1) : 0, 
          testsAttempted: s.count 
        }
      }).sort((a, b) => b.percentage - a.percentage)

      const totalAttendance = attendanceList.length
      const totalPresent = attendanceList.filter(a => a.status === 'present').length
      const avgAttendance = totalAttendance ? ((totalPresent / totalAttendance) * 100).toFixed(1) : 0
      const totalMarks = resultsList.reduce((s, r) => s + r.marks, 0)
      const totalPossible = resultsList.reduce((s, r) => s + (r.tests?.total_marks || 100), 0)
      const avgScore = totalPossible ? ((totalMarks / totalPossible) * 100).toFixed(1) : 0

      return {
        isTeacher: true,
        batchStats: batchAnalytics,
        topStudents: scoredStudents.slice(0, 5),
        weakStudents: scoredStudents.filter(s => parseFloat(s.percentage) < 40).slice(0, 5),
        overallStats: { 
          totalStudents: batchStudentsList.length, 
          avgAttendance, 
          totalTests: testCount || 0, 
          avgScore 
        }
      }
    }

    // LOGIC FOR ADMIN/MASTER_ADMIN - Institute-wide analytics
    // Fetch batches with student counts
    const { data: batches } = await supabase.from('batches').select('id, name, subject')
    // Fetch all attendance records
    const { data: attendance } = await supabase.from('attendance').select('batch_id, status')
    // Fetch all results with test and student info
    const { data: results } = await supabase
      .from('results')
      .select(`
        student_id, 
        marks, 
        tests(total_marks, batch_id),
        students(id, name)
      `)
    
    // Fetch all student to batch mappings
    const { data: batch_students } = await supabase.from('batch_students').select('student_id, batch_id')
    
    // Fetch students list for overall count (can be used to verify data)
    const { data: students } = await supabase.from('students').select('id, name')
    // Fetch test count
    const { count: testCount } = await supabase.from('tests').select('id', { count: 'exact', head: true })

    const batchList = batches || []
    const attendanceList = attendance || []
    const resultsList = results || []
    const batchStudentsList = batch_students || []
    const studentList = students || []

    const batchAnalytics = batchList.map(batch => {
      const batchAttendance = attendanceList.filter(a => a.batch_id === batch.id)
      const present = batchAttendance.filter(a => a.status === 'present').length
      const total = batchAttendance.length
      const rate = total ? ((present / total) * 100).toFixed(1) : 0
      const batchResults = resultsList.filter(r => r.tests?.batch_id === batch.id)
      const avgMarks = batchResults.length ? (batchResults.reduce((s, r) => s + r.marks, 0) / batchResults.length).toFixed(1) : 0
      return { ...batch, studentCount: batchStudentsList.filter(s => s.batch_id === batch.id).length, attendanceRate: rate, avgMarks, testsTaken: batchResults.length }
    })

    const studentScores = {}
    resultsList.forEach((r) => {
      if (!studentScores[r.student_id]) {
        studentScores[r.student_id] = { 
          totalMarks: 0, 
          totalPossible: 0, 
          count: 0,
          student: r.students 
        }
      }
      studentScores[r.student_id].totalMarks += r.marks
      studentScores[r.student_id].totalPossible += (r.tests?.total_marks || 100)
      studentScores[r.student_id].count += 1
    })

    const scoredStudents = Object.entries(studentScores).map(([sid, s]) => {
      const student = s.student || studentList.find(st => st.id === sid)
      const studentName = student?.full_name || student?.name || "Unknown";
      
      return { 
        id: sid, 
        name: studentName, 
        percentage: s.totalPossible ? ((s.totalMarks / s.totalPossible) * 100).toFixed(1) : 0, 
        testsAttempted: s.count 
      }
    }).sort((a, b) => b.percentage - a.percentage)

    const totalAttendance = attendanceList.length
    const totalPresent = attendanceList.filter(a => a.status === 'present').length
    const avgAttendance = totalAttendance ? ((totalPresent / totalAttendance) * 100).toFixed(1) : 0
    const totalMarks = resultsList.reduce((s, r) => s + r.marks, 0)
    const totalPossible = resultsList.reduce((s, r) => s + (r.tests?.total_marks || 100), 0)
    const avgScore = totalPossible ? ((totalMarks / totalPossible) * 100).toFixed(1) : 0

    return {
      batchStats: batchAnalytics,
      topStudents: scoredStudents.slice(0, 5),
      weakStudents: scoredStudents.filter(s => parseFloat(s.percentage) < 40).slice(0, 5),
      overallStats: { totalStudents: studentList.length, avgAttendance, totalTests: testCount || 0, avgScore }
    }
  })

  const loading = analyticsLoading && !analyticsData
  
  // Use real data if populated; fallback to mock data for testing
  const hasRealData = role === 'student'
    ? ((analyticsData?.recentResults?.length || 0) > 0 || (analyticsData?.batchStats?.length || 0) > 0)
    : ((analyticsData?.batchStats?.length || 0) > 0 || (analyticsData?.topStudents?.length || 0) > 0 || (analyticsData?.overallStats?.totalStudents || 0) > 0)

  const effectiveData = hasRealData ? analyticsData : FALLBACK_ANALYTICS

  const batchStats = mergeWithMock(effectiveData?.batchStats, FALLBACK_ANALYTICS.batchStats, (b) => b.id || b.name, 6)
  const topStudents = mergeWithMock(effectiveData?.topStudents, FALLBACK_ANALYTICS.topStudents, (s) => s.id || s.name, 6)
  const weakStudents = mergeWithMock(effectiveData?.weakStudents, FALLBACK_ANALYTICS.weakStudents, (s) => s.id || s.name, 4)
  const recentResults = mergeWithMock(effectiveData?.recentResults, FALLBACK_ANALYTICS.recentResults, (r) => r.title, 6)
  const overallStats = (effectiveData?.overallStats && (effectiveData.overallStats.totalStudents > 0 || effectiveData.overallStats.totalTests > 0))
    ? effectiveData.overallStats
    : FALLBACK_ANALYTICS.overallStats

  // Enhanced student data
  const testScores = mergeWithMock(effectiveData?.testScores, FALLBACK_ANALYTICS.testScores, (t) => t.test, 8)
  const subjects = mergeWithMock(effectiveData?.subjects, FALLBACK_ANALYTICS.subjects, (s) => s.name, 5)
  const currentGoalStats = effectiveData?.currentGoalStats || { score: 88, rank: 4 }

  if (loading) return <DashboardSkeleton />

  if (role === 'student') {
    return (
      <div className="space-y-8">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400 border border-lime-500/25">
            <BarChart3 className="w-5 h-5" />
          </span>
          <Motion.h1
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
          >
            Performance Analytics
          </Motion.h1>
        </div>

        {/* Overview Stats for Student */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Attendance Rate" value={`${overallStats.avgAttendance}%`} icon={ClipboardCheck} color="lime" />
          <StatsCard title="Average Score" value={`${overallStats.avgScore}%`} icon={TrendingUp} color="mono" />
          <StatsCard title="Tests Completed" value={overallStats.totalTests} icon={BarChart3} color="mono" />
          <StatsCard title="Batch Rank" value={overallStats.rank === '-' ? '-' : `#${overallStats.rank}`} icon={Trophy} color="lime" />
        </div>

        {/* Performance Charts and Strengths/Weaknesses */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PerformanceChart testScores={testScores} loading={loading} />
          <div className="space-y-4">
            <StrengthWeak subjects={subjects} loading={loading} />
          </div>
        </div>

        {/* Batch-wise Breakdown for Student */}
        <Motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="dashboard-card p-4 sm:p-6"
        >
          <div className="flex items-center gap-2 mb-6">
            <div className="p-2 rounded-lg bg-dashboard-border-light text-dashboard-text">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-dashboard-text">Batch Performance Breakdown</h2>
          </div>
          {batchStats.length === 0 ? (
            <p className="text-dashboard-text-secondary text-sm py-4 text-center">No batches joined yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-sm">
                <thead>
                  <tr className="border-b border-dashboard-border text-dashboard-text-secondary">
                    <th className="text-left py-3 px-4 font-semibold uppercase tracking-wider">Batch</th>
                    <th className="text-center py-3 px-4 font-semibold uppercase tracking-wider">Attendance</th>
                    <th className="text-center py-3 px-4 font-semibold uppercase tracking-wider">Avg Score</th>
                    <th className="text-center py-3 px-4 font-semibold uppercase tracking-wider">Tests Taken</th>
                  </tr>
                </thead>
                <tbody>
                  {batchStats.map(batch => (
                    <tr key={batch.id} className="border-b border-dashboard-border hover:bg-dashboard-border-light/40">
                      <td className="py-3 px-4 font-medium text-dashboard-text">
                        <div>
                          <p>{batch.name}</p>
                          <p className="text-[10px] text-dashboard-text-secondary">{batch.subject || '—'}</p>
                        </div>
                      </td>
                      <td className="py-2 px-4 text-center">
                        <span className={`px-2 py-1 rounded-md text-xs font-bold ${ parseFloat(batch.attendanceRate) >= 75 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400' }`}>
                          {batch.attendanceRate}%
                        </span>
                      </td>
                      <td className="py-2 px-4 text-center text-dashboard-text font-bold">{batch.avgMarks}%</td>
                      <td className="py-2 px-4 text-center text-dashboard-text-secondary">{batch.testsTaken}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Motion.div>

        {/* Achievements */}
        <Achievements />

        {/* Goals and Recent Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Goals currentStats={currentGoalStats} />
          
          <Motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="dashboard-card p-6"
          >
            <div className="flex items-center gap-2 mb-6">
              <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <Trophy className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold text-dashboard-text">Recent Test Scores</h2>
            </div>
            {recentResults.length === 0 ? (
              <p className="text-dashboard-text-secondary text-sm py-4 text-center">No tests taken yet</p>
            ) : (
              <div className="space-y-3">
                {recentResults.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashboard-border bg-dashboard-border-light/30 hover:border-dashboard-primary/40 transition-all">
                    <div>
                      <p className="text-sm font-semibold text-dashboard-text">{r.title}</p>
                      <p className="text-xs text-dashboard-text-secondary">{r.marks} / {r.total} marks</p>
                    </div>
                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{r.percent}%</span>
                  </div>
                ))}
              </div>
            )}
          </Motion.div>
        </div>

        {/* Notifications Preferences */}
        <div>
          <Notifications />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <span className="p-2 rounded-xl bg-lime-500/15 text-lime-600 dark:text-lime-400 border border-lime-500/25">
          <BarChart3 className="w-5 h-5" />
        </span>
        <Motion.h1
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-2xl sm:text-3xl font-bold text-dashboard-text tracking-tight"
        >
          {role === 'master_admin' ? 'System Analytics' : role === 'teacher' ? 'My Batch Analytics' : 'Institute Analytics'}
        </Motion.h1>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Total Students" value={overallStats.totalStudents} icon={Users} color="mono" />
        <StatsCard title="Avg Attendance" value={`${overallStats.avgAttendance}%`} icon={ClipboardCheck} color="lime" />
        <StatsCard title="Tests Conducted" value={overallStats.totalTests} icon={BarChart3} color="mono" />
        <StatsCard title="Avg Score" value={`${overallStats.avgScore}%`} icon={TrendingUp} color="lime" />
      </div>

      {/* Batch Performance */}
      <Motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="dashboard-card p-4 sm:p-6"
      >
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 rounded-lg bg-dashboard-border-light text-dashboard-text border border-dashboard-border">
            <BarChart3 className="w-5 h-5" />
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-dashboard-text">Batch Performance</h2>
        </div>
        {batchStats.length === 0 ? (
          <p className="text-dashboard-text-secondary text-sm py-4 text-center">No batches found</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-dashboard-border text-dashboard-text-secondary">
                  <th className="text-left py-3 px-4 font-semibold">Batch</th>
                  <th className="text-left py-3 px-4 font-semibold">Subject</th>
                  <th className="text-center py-3 px-4 font-semibold">Students</th>
                  <th className="text-center py-3 px-4 font-semibold">Attendance</th>
                  <th className="text-center py-3 px-4 font-semibold">Avg Marks</th>
                </tr>
              </thead>
              <tbody>
                {batchStats.map(batch => (
                  <tr key={batch.id} className="border-b border-dashboard-border hover:bg-dashboard-border-light/40 transition-colors">
                    <td className="py-3 px-4 font-medium text-dashboard-text">{batch.name}</td>
                    <td className="py-3 px-4 text-dashboard-text-secondary">{batch.subject || '—'}</td>
                    <td className="py-3 px-4 text-center text-dashboard-text font-semibold">{batch.studentCount}</td>
                    <td className="py-3 px-4 text-center">
                      <span className={`px-2 py-1 rounded-md text-xs font-semibold ${ parseFloat(batch.attendanceRate) >= 80 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : parseFloat(batch.attendanceRate) >= 60
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}>
                        {batch.attendanceRate}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center text-dashboard-text font-semibold">{batch.avgMarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Students */}
        <Motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.1 }}
          className="dashboard-card p-6"
        >
          <div className="flex items-center gap-2 mb-6">
            <div className="p-2 rounded-lg bg-lime-500/15 text-lime-600 dark:text-lime-400 border border-lime-500/25">
              <Trophy className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-dashboard-text">Top Performers</h2>
          </div>
          {topStudents.length === 0 ? (
            <p className="text-dashboard-text-secondary text-sm py-4 text-center">No results data yet</p>
          ) : (
            <div className="space-y-2.5">
              {topStudents.map((s, i) => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashboard-border bg-dashboard-bg/60 dark:bg-dashboard-border-light/35 hover:border-[var(--dashboard-border-hover,#94a3b8)] transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${
                      i === 0 ? 'bg-lime-500 text-white dark:bg-lime-400 dark:text-zinc-950' :
                      'bg-dashboard-border-light text-dashboard-text border border-dashboard-border'
                    }`}>
                      #{i + 1}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-dashboard-text">{s.name}</p>
                      <p className="text-xs text-dashboard-text-secondary">{s.testsAttempted} tests</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-lime-500/15 text-lime-700 dark:text-lime-400 border border-lime-500/25">{s.percentage}%</span>
                </div>
              ))}
            </div>
          )}
        </Motion.div>

        {/* Weak Students */}
        <Motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="dashboard-card p-6"
        >
          <div className="flex items-center gap-2 mb-6">
            <div className="p-2 rounded-lg bg-dashboard-border-light text-dashboard-text border border-dashboard-border">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
            </div>
            <h2 className="text-xl font-bold text-dashboard-text">Needs Attention</h2>
          </div>
          {weakStudents.length === 0 ? (
            <p className="text-dashboard-text-secondary text-sm py-4 text-center">No flagged students</p>
          ) : (
            <div className="space-y-2.5">
              {weakStudents.map(s => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3 rounded-xl border border-dashboard-border bg-dashboard-bg/60 dark:bg-dashboard-border-light/35 hover:border-[var(--dashboard-border-hover,#94a3b8)] transition-colors">
                  <div>
                    <p className="text-sm font-semibold text-dashboard-text">{s.name}</p>
                    <p className="text-xs text-dashboard-text-secondary">{s.testsAttempted} tests attempted</p>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">{s.percentage}%</span>
                </div>
              ))}
            </div>
          )}
        </Motion.div>
      </div>
    </div>
  )
}

export default AnalyticsPage

