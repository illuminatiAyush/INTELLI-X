import { useState, useEffect, useRef } from 'react'
import { motion as Motion } from 'framer-motion'
import { Plus, FileText, Trash2, Search, ListOrdered, Sparkles, Brain, Clock, CheckCircle2, FileDown, AlertTriangle, Trophy, BarChart3, ChevronLeft, Play, Lock } from 'lucide-react'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import DataTable from '../../components/ui/DataTable'
import Modal from '../../components/ui/Modal'
import { Input, Select } from '../../components/ui/FormField'
import { createTest, deleteTest } from '../../services/testService'
import { getResultsByTest, upsertResults } from '../../services/resultService'
import { getStudentsByBatch } from '../../services/studentService'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
import AITestCreatorModal from '../../components/teacher/AITestCreatorModal'
import { useAppQuery } from '../../hooks/useAppQuery'
import { TableSkeleton } from '../../components/ui/Skeletons'
import { FALLBACK_TESTS, FALLBACK_BATCHES, FALLBACK_STUDENTS, mergeWithMock } from '../../demo/dashboardMockData'
import { isValidUuid } from '../../utils/uuid'

import ResultsPage from './ResultsPage'
import LeaderboardPage from './LeaderboardPage'
import ActiveTestsPage from './ActiveTestsPage'

const TestManagement = () => {
  const { user, role } = useAuth()
  const { data: testsData, loading: testsLoading, refetch: refetchTests } = useAppQuery(`tests-${role}-${user?.id}`, async () => {
    if (!user) return { tests: [], batches: [] }
    
    let query = supabase.from('tests').select('id, title, date, total_marks, batch_id, is_ai_generated, start_time, end_time, batches(name), questions(id)').order('date', { ascending: false })
      
    if (role === 'teacher') {
      const { data: myBatches } = await supabase.from('batches').select('id').eq('teacher_id', user.id)
      const batchIds = (myBatches || []).map((b) => b.id)
      if (batchIds.length > 0) {
        query = query.in('batch_id', batchIds)
      } else {
        return { tests: [], batches: [] }
      }
    } else if (role === 'student') {
      // Use user.id directly — batch_students.student_id FK points to students.profile_id
      const { data: studentBatches } = await supabase.from('batch_students').select('batch_id').eq('student_id', user.id)
      const studentBatchIds = (studentBatches || []).map(b => b.batch_id)
      if (studentBatchIds.length > 0) {
        query = query.in('batch_id', studentBatchIds)
      } else {
        return { tests: [], batches: [] }
      }
    }
    
    const { data: tests } = await query
    
    const { data: batchData } = role === 'teacher'
      ? await supabase.from('batches').select('id, name').eq('teacher_id', user.id)
      : await supabase.from('batches').select('id, name')

    return {
      tests: tests || [],
      batches: batchData || []
    }
  }, { enabled: !!user })

  const fallbackBatches = FALLBACK_BATCHES.map(b => ({ id: b.id, name: b.name }))
  const tests = mergeWithMock(testsData?.tests, FALLBACK_TESTS, (t) => t.id || t.title, 8)
  const batches = mergeWithMock(testsData?.batches, fallbackBatches, (b) => b.id || b.name, 8)
  const loading = testsLoading && !testsData

  const [form, setForm] = useState({ title: '', batch_id: '', date: new Date().toLocaleDateString('en-CA'), total_marks: '100' })
  const [saving, setSaving] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedTest, setSelectedTest] = useState(null)
  const [testStudents, setTestStudents] = useState([])
  const [marks, setMarks] = useState({})
  const [resultsModal, setResultsModal] = useState(false)
  const [search, setSearch] = useState('')
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminResults, setAdminResults] = useState([])
  const [adminSelTest, setAdminSelTest] = useState(null)
  const [adminSelBatch, setAdminSelBatch] = useState(null)
  const [aiModalOpen, setAiModalOpen] = useState(false)

  const fetchData = () => refetchTests()
  const fetchDataRef = useRef(refetchTests)
  const userId = user?.id

  useEffect(() => {
    fetchDataRef.current = refetchTests
  }, [refetchTests])

  useEffect(() => {
    fetchDataRef.current()
  }, [])

  // Realtime updates for tests
  useEffect(() => {
    if (!userId) return
    const channel = supabase
      .channel(`tests-updates-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tests' }, () => {
        fetchDataRef.current()
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  const handleCreateTest = async () => {
    if (!form.title.trim() || !form.batch_id) return
    if (!isValidUuid(form.batch_id)) {
      toast.error('Please select a live institute batch created in Batches tab to publish a test.')
      return
    }
    setSaving(true)
    try {
      await createTest({
        title: form.title,
        batch_id: form.batch_id,
        date: form.date,
        total_marks: parseInt(form.total_marks) || 100,
        created_by: user.id,
      })
      setModalOpen(false)
      setForm({ 
        title: '', 
        batch_id: '', 
        date: new Date().toLocaleDateString('en-CA'), 
        total_marks: '100' 
      })
      fetchData()
      toast.success('Test created successfully!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to create test')
    } finally {
      setSaving(false)
    }
  }

  const openResults = async (test) => {
    setSelectedTest(test)
    try {
      const [students, results] = await Promise.all([
        getStudentsByBatch(test.batch_id),
        getResultsByTest(test.id),
      ])
      const effectiveStudents = (students && students.length > 0) ? students : FALLBACK_STUDENTS.slice(0, 10)
      setTestStudents(effectiveStudents)
      const marksMap = {}
      if (results && results.length > 0) {
        results.forEach((r) => { marksMap[r.student_id] = r.marks })
      } else if (!isValidUuid(test.id)) {
        effectiveStudents.forEach((s, idx) => { marksMap[s.id] = Math.max(58, 96 - idx * 4) })
      }
      setMarks(marksMap)
      setResultsModal(true)
    } catch (err) {
      console.error(err)
      toast.error('Failed to load results')
    }
  }

  const handleSaveResults = async () => {
    if (!selectedTest) return
    if (!isValidUuid(selectedTest.id)) {
      setResultsModal(false)
      toast.success('Sample test marks updated!')
      return
    }
    setSaving(true)
    try {
      const entries = testStudents
        .filter((s) => marks[s.id] !== undefined && marks[s.id] !== '')
        .map((s) => ({
          student_id: s.id,
          test_id: selectedTest.id,
          marks: parseInt(marks[s.id]) || 0,
        }))
        .sort((a, b) => b.marks - a.marks)
        .map((entry, i) => ({ ...entry, rank: i + 1 }))

      await upsertResults(entries)
      setResultsModal(false)
      toast.success('Results saved successfully!')
    } catch (err) {
      console.error(err)
      toast.error('Failed to save results')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteTest = async (id) => {
    if (!isValidUuid(id)) {
      toast.success('Sample test removed.')
      return
    }
    try {
      await deleteTest(id)
      fetchData()
      toast.success('Test deleted')
    } catch (err) {
      console.error(err)
      toast.error('Failed to delete test')
    }
  }

  const handleEndTest = async (id) => {
    if (!isValidUuid(id)) {
      toast.success('Sample test ended.')
      return
    }
    try {
      const { error } = await supabase.from('tests').update({ end_time: new Date().toISOString() }).eq('id', id)
      if (error) throw error
      toast.success('Test ended successfully')
      fetchData()
    } catch (err) {
      console.error(err)
      toast.error('Failed to end test')
    }
  }

  const handleStartTest = async (id) => {
    if (!isValidUuid(id)) {
      toast.success('Sample test started.')
      return
    }
    try {
      const { error } = await supabase.from('tests').update({ start_time: new Date().toISOString() }).eq('id', id)
      if (error) throw error
      toast.success('Test started successfully')
      fetchData()
    } catch (err) {
      console.error(err)
      toast.error('Failed to start test')
    }
  }

  const filtered = tests.filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
  const canManage = role === 'teacher'          // create / delete / end / save marks
  const canView   = role === 'admin' || role === 'teacher' || role === 'student'  // view status + results

  const columns = [
    { key: 'title', label: 'Test Title', render: (r) => (
      <div className="flex items-center gap-2">
        <span>{r.title}</span>
        {r.is_ai_generated && (
          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-100 text-gray-900/70 border border-gray-200 flex items-center gap-0.5">
            <Sparkles className="w-2.5 h-2.5" /> AI
          </span>
        )}
      </div>
    )},
    { key: 'batch_id', label: 'Batch', render: (r) => r.batches?.name || '-' },
    { key: 'date', label: 'Date', render: (r) => new Date(r.date).toLocaleDateString() },
    { key: 'total_marks', label: 'Total Marks' },
    { key: 'questions_count', label: 'Questions', render: (r) => r.questions?.length || 0 },
  ]

  if (canView) {
    columns.push({
      key: 'status_col',
      label: 'Status',
      render: (row) => {
        const now = new Date()
        const hasQuestions = row.questions?.length > 0
        if (!hasQuestions) return <span className="text-xs text-gray-600">Manual</span>
        if (row.end_time && new Date(row.end_time) < now) return <span className="text-xs text-red-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Ended</span>
        
        if (row.start_time && new Date(row.start_time) > now) {
          return (
            <div className="flex items-center gap-2">
              <span className="text-xs text-amber-400 flex items-center gap-1"><Clock className="w-3 h-3" /> Scheduled</span>
              {canManage && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleStartTest(row.id) }}
                  className="px-2 py-0.5 ml-2 rounded text-[10px] font-bold bg-gray-100 text-gray-900 border border-gray-200 hover:bg-gray-200 transition-colors"
                >
                  Start Now
                </button>
              )}
            </div>
          )
        }
        
        return (
          <div className="flex items-center gap-2">
            <span className="text-xs text-green-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Active</span>
            {canManage && (
              <button
                onClick={(e) => { e.stopPropagation(); handleEndTest(row.id) }}
                className="px-2 py-0.5 ml-2 rounded text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors"
              >
                End Now
              </button>
            )}
          </div>
        )
      }
    })
    columns.push({
      key: 'actions',
      label: 'Actions',
      sortable: false,
      render: (row) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); openResults(row) }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors text-xs border border-gray-200"
          >
            <ListOrdered className="w-3.5 h-3.5" /> Results
          </button>
          {canManage && (
            <button
              onClick={(e) => { e.stopPropagation(); handleDeleteTest(row.id) }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-600 hover:text-red-400 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    })
  }

  const batchOptions = batches.map((b) => ({ value: b.id, label: b.name }))

  const downloadResultsPDF = () => {
    if (!selectedTest) return
    const batchName = selectedTest.batches?.name || 'Batch'
    const testTitle = selectedTest.title || 'Test'
    const doc = new jsPDF()

    // Styled header
    doc.setFillColor(0, 0, 0)
    doc.rect(0, 0, 220, 28, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('Results Report', 14, 18)

    // Meta
    doc.setTextColor(40, 40, 40)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'normal')
    doc.text(`Test: ${testTitle}`, 14, 38)
    doc.text(`Batch: ${batchName}`, 14, 46)
    doc.text(`Date: ${selectedTest.date}  |  Total Marks: ${selectedTest.total_marks}`, 14, 54)

    // Ranked table
    const ranked = [...testStudents]
      .map(s => ({ ...s, m: parseInt(marks[s.id] ?? NaN) }))
      .sort((a, b) => (isNaN(a.m) ? 1 : isNaN(b.m) ? -1 : b.m - a.m))

    autoTable(doc, {
      startY: 62,
      head: [['Rank', 'Student Name', 'Email', 'Marks', 'Score %']],
      body: ranked.map((s, i) => [
        isNaN(s.m) ? '-' : i + 1,
        s.name || 'Unknown student',
        s.email || '-',
        isNaN(s.m) ? 'N/A' : `${s.m} / ${selectedTest.total_marks || 100}`,
        isNaN(s.m) ? '-' : Math.round((s.m / (selectedTest.total_marks || 100)) * 100) + '%',
      ]),
      styles: { fontSize: 10, cellPadding: 5 },
      headStyles: { fillColor: [0, 0, 0], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      didParseCell: (data) => {
        if (data.column.index === 4 && data.section === 'body') {
          const pct = parseInt(data.cell.raw)
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = pct >= 75 ? [16, 185, 129] : pct >= 50 ? [245, 158, 11] : [239, 68, 68]
        }
      },
    })

    // Page footer
    const pages = doc.internal.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i)
      doc.setFontSize(8)
      doc.setTextColor(150)
      doc.setFont('helvetica', 'normal')
      doc.text(`Generated by IntelliX  •  Page ${i} of ${pages}`, 14, doc.internal.pageSize.height - 8)
    }

    doc.save(`results_${testTitle}_${selectedTest.date}.pdf`)
  }

  // ── Admin: fetch results for a selected test ──────────────────────────────
  const fetchAdminResults = async (testId) => {
    setAdminLoading(true)
    try {
      const { data } = await supabase
        .from('results')
        .select('marks, rank, violation_count, students(name, email)')
        .eq('test_id', testId)
        .order('rank', { ascending: true })
      setAdminResults(data || [])
    } catch (err) {
      console.error(err)
    } finally {
      setAdminLoading(false)
    }
  }

  const downloadAdminResultsPDF = () => {
    const testObj = tests.find(t => t.id === adminSelTest)
    const batchObj = batches.find(b => b.id === adminSelBatch)
    if (!testObj) return
    const doc = new jsPDF()

    doc.setFillColor(0, 0, 0)
    doc.rect(0, 0, 220, 28, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    doc.text('Results Report', 14, 18)

    doc.setTextColor(40, 40, 40)
    doc.setFontSize(11)
    doc.setFont('helvetica', 'normal')
    doc.text(`Test: ${testObj.title}`, 14, 38)
    doc.text(`Batch: ${batchObj?.name || '-'}`, 14, 46)
    doc.text(`Date: ${testObj.date}  |  Total Marks: ${testObj.total_marks}`, 14, 54)

    autoTable(doc, {
      startY: 62,
      head: [['Rank', 'Student Name', 'Email', 'Marks', 'Score %']],
      body: adminResults.map((r) => {
        const pct = testObj.total_marks ? Math.round((r.marks / testObj.total_marks) * 100) : '-'
        return [
          r.rank ?? '-',
          r.students?.name || '-',
          r.students?.email || '-',
          `${r.marks} / ${testObj.total_marks}`,
          typeof pct === 'number' ? pct + '%' : '-',
        ]
      }),
      styles: { fontSize: 10, cellPadding: 5 },
      headStyles: { fillColor: [0, 0, 0], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      didParseCell: (data) => {
        if (data.column.index === 4 && data.section === 'body') {
          const pct = parseInt(data.cell.raw)
          data.cell.styles.fontStyle = 'bold'
          data.cell.styles.textColor = pct >= 75 ? [16, 185, 129] : pct >= 50 ? [245, 158, 11] : [239, 68, 68]
        }
      },
    })

    const pages = doc.internal.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i)
      doc.setFontSize(8)
      doc.setTextColor(150)
      doc.text(`Generated by IntelliX  •  Page ${i} of ${pages}`, 14, doc.internal.pageSize.height - 8)
    }
    doc.save(`results_${testObj.title}_${testObj.date}.pdf`)
  }
  if (loading) {
    return <TableSkeleton rows={8} cols={5} />
  }

  // ── Admin view: batch → test → results ───────────────────────────────────
  if (role === 'admin') {
    const adminBatchTests = tests.filter(t => t.batch_id === adminSelBatch)
    const adminTestObj = tests.find(t => t.id === adminSelTest)
    const selectCls = 'w-full px-4 py-2.5 rounded-xl bg-dashboard-card border border-dashboard-border text-dashboard-text text-sm outline-none focus:border-dashboard-primary transition-all appearance-none cursor-pointer'
    const labelCls = 'block text-xs font-bold text-dashboard-text-secondary uppercase tracking-wider mb-2'

    return (
      <div className="space-y-6">
        <div>
          <Motion.h1 initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
            className="text-3xl font-bold text-dashboard-text tracking-tight">Tests &amp; Results</Motion.h1>
          <p className="text-dashboard-text-secondary text-sm mt-1 font-medium">View and download test result reports</p>
        </div>

        {/* Selectors card */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-dashboard-card p-6 rounded-2xl border border-dashboard-border">
          <div>
            <label className={labelCls}>Batch</label>
            <select
              value={adminSelBatch}
              onChange={(e) => { setAdminSelBatch(e.target.value); setAdminSelTest(''); setAdminResults([]) }}
              className={selectCls}
            >
              <option value="">Choose a batch</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Test</label>
            <select
              value={adminSelTest}
              disabled={!adminSelBatch}
              onChange={async (e) => {
                const tid = e.target.value
                setAdminSelTest(tid)
                setAdminResults([])
                if (tid) await fetchAdminResults(tid)
              }}
              className={`${selectCls} disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <option value="">Choose a test</option>
              {adminBatchTests.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
        </div>

        {/* Results table */}
        <div className="bg-dashboard-card border border-dashboard-border rounded-2xl overflow-hidden">
          {adminSelTest && adminResults.length > 0 && (
            <div className="p-4 sm:p-5 border-b border-dashboard-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-dashboard-border-light/40">
              <div>
                <p className="font-semibold text-dashboard-text">{adminTestObj?.title}</p>
                <p className="text-xs text-dashboard-text-secondary mt-0.5">{adminResults.length} students &bull; Total: {adminTestObj?.total_marks} marks</p>
              </div>
              <button
                onClick={downloadAdminResultsPDF}
                className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/5 text-white hover:bg-white/10 border border-white/10 transition-all text-sm font-semibold active:scale-95 w-full sm:w-auto"
              >
                <FileDown className="w-4 h-4" /> Download PDF
              </button>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left">
              <thead className="bg-gray-50/50 text-gray-600 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-5 font-bold">Student</th>
                  <th className="px-6 py-5 font-bold">Marks</th>
                  <th className="px-6 py-5 font-bold">%</th>
                  <th className="px-6 py-5 font-bold">Rank</th>
                  <th className="px-6 py-5 font-bold">Violations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {!adminSelBatch || !adminSelTest ? (
                  <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-600 text-sm">Select a batch and test to view results</td></tr>
                ) : adminLoading ? (
                  <tr><td colSpan="5" className="px-6 py-12">
                    <TableSkeleton rows={3} cols={5} />
                  </td></tr>
                ) : adminResults.length === 0 ? (
                  <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-600 text-sm">No results recorded for this test yet</td></tr>
                ) : (
                  adminResults.map((r, i) => {
                    const pct = adminTestObj?.total_marks ? Math.round((r.marks / adminTestObj.total_marks) * 100) : null
                    const pctColor = pct === null ? '' : pct >= 75 ? 'text-emerald-400' : pct >= 50 ? 'text-amber-400' : 'text-red-400'
                    const violations = r.violation_count || 0
                    return (
                      <tr key={i} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-900 flex items-center justify-center text-xs font-bold border border-gray-200">
                              {r.students?.name?.charAt(0).toUpperCase() || '?'}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900 text-sm">{r.students?.name || '-'}</p>
                              <p className="text-xs text-gray-600">{r.students?.email || ''}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-bold text-gray-900">
                          {r.marks} <span className="text-gray-600 font-normal text-xs">/ {adminTestObj?.total_marks}</span>
                        </td>
                        <td className={`px-6 py-4 font-bold ${pctColor}`}>
                          {pct !== null ? `${pct}%` : '-'}
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-900 text-xs font-bold border border-gray-200">#{r.rank ?? i + 1}</span>
                        </td>
                        <td className="px-6 py-4">
                          {violations === 0 ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/10 text-green-400 border border-green-500/20">Clean</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 flex items-center gap-1 w-fit">
                              <AlertTriangle className="w-3 h-3" /> {violations}
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 flex items-center justify-center text-rose-500 border border-rose-500/20 shadow-rose-500/5">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <Motion.h1 
              initial={{ opacity: 0, x: -10 }} 
              animate={{ opacity: 1, x: 0 }} 
              className="text-3xl font-bold text-dashboard-text tracking-tight"
            >
              Tests & Results
            </Motion.h1>
            <p className="text-dashboard-text-secondary text-sm mt-1 font-medium">{tests.length} tests conducted</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-dashboard-text-muted" />
            <input
              type="text"
              placeholder="Search tests..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 pr-4 py-2.5 rounded-xl bg-dashboard-card border border-dashboard-border text-dashboard-text text-sm placeholder-dashboard-text-muted outline-none focus:border-dashboard-primary w-full sm:w-64 transition-all"
            />
          </div>
          {canManage && (
            <>
              <Motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setAiModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-dashboard-primary text-white hover:opacity-90 text-sm font-bold active:scale-95 transition-all shadow-sm"
              >
                <Brain className="w-5 h-5 font-bold" /> Create AI Test
              </Motion.button>
              <Motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setModalOpen(true)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-dashboard-card border border-dashboard-border text-dashboard-text text-sm font-semibold hover:bg-dashboard-border-light transition-all"
              >
                <Plus className="w-5 h-5" /> Manual Test
              </Motion.button>
            </>
          )}
        </div>
      </div>

      <div className="bg-dashboard-card border border-dashboard-border rounded-2xl overflow-hidden">
        <DataTable columns={columns} data={filtered} emptyMessage="No tests found" />
      </div>

      {/* AI Test Creator Modal */}
      <AITestCreatorModal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        batches={batches}
        onTestCreated={fetchData}
      />

      {/* Create Manual Test Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Manual Test">
        <div className="space-y-4">
          <Input label="Test Title" placeholder="e.g. Physics Unit Test 1" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Select label="Batch" placeholder={batchOptions.length > 0 ? "Select batch" : "No batches available (Create one first)"} options={batchOptions} value={form.batch_id} onChange={(e) => setForm({ ...form, batch_id: e.target.value })} disabled={batchOptions.length === 0} />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Date</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-900 text-sm outline-none focus:border-blue-400" />
            </div>
            <Input label="Total Marks" type="number" value={form.total_marks} onChange={(e) => setForm({ ...form, total_marks: e.target.value })} />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors">Cancel</button>
            <button onClick={handleCreateTest} disabled={saving || !form.title.trim() || !form.batch_id} className="px-5 py-2.5 rounded-xl text-sm font-bold disabled:opacity-50 transition-all bg-white text-black hover:bg-gray-200">
              {saving ? 'Creating...' : 'Create Test'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Enter Results Modal */}
      <Modal isOpen={resultsModal} onClose={() => setResultsModal(false)} title={`Results: ${selectedTest?.title || ''}`} size="lg">
        <div className="space-y-4">
          <div className="bg-gray-50/50 p-4 rounded-xl border border-gray-200 text-xs text-gray-600 font-medium">
            Enter marks for each student (out of {selectedTest?.total_marks}). Ranks are calculated automatically based on score.
          </div>
          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
            {testStudents.length === 0 ? (
              <div className="text-center py-12 text-dashboard-text-secondary">
                <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
                <p>No students in this batch</p>
              </div>
            ) : (
              testStudents.map((student) => (
                <div key={student.id} className="flex items-center justify-between px-5 py-3 rounded-xl bg-dashboard-bg border border-dashboard-border transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-dashboard-border-light flex items-center justify-center text-xs font-semibold text-dashboard-text border border-dashboard-border">
                      {student.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-semibold text-dashboard-text">{student.name}</span>
                  </div>
                  {role === 'admin' ? (
                    <span className="w-24 px-4 py-2 rounded-lg bg-dashboard-card border border-dashboard-border text-dashboard-text text-sm text-center font-bold inline-block">
                      {marks[student.id] !== undefined && marks[student.id] !== '' ? `${marks[student.id]} / ${selectedTest?.total_marks}` : '-'}
                    </span>
                  ) : (
                    <input
                      type="number"
                      min="0"
                      max={selectedTest?.total_marks || 100}
                      placeholder="Marks"
                      value={marks[student.id] ?? ''}
                      onChange={(e) => setMarks({ ...marks, [student.id]: e.target.value })}
                      className="w-24 px-4 py-2 rounded-lg bg-gray-50 border border-gray-200 text-gray-900 text-sm text-center font-bold outline-none focus:border-blue-400 focus:ring-1 focus:ring-white/10"
                    />
                  )}
                </div>
              ))
            )}
          </div>
          <div className="flex justify-between items-center pt-6 border-t border-gray-200">
            <button
              onClick={downloadResultsPDF}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gray-50 text-gray-900 hover:bg-gray-100 border border-gray-200 transition-all text-sm font-semibold active:scale-95"
            >
              <FileDown className="w-4 h-4" /> Download PDF
            </button>
            <div className="flex gap-3">
              <button
                onClick={() => setResultsModal(false)}
                className="px-6 py-2.5 rounded-xl text-sm font-bold text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-all"
              >
                {role === 'admin' ? 'Close' : 'Cancel'}
              </button>
              {role !== 'admin' && (
                <button
                  onClick={handleSaveResults}
                  disabled={saving}
                  className="px-8 py-2.5 rounded-xl bg-white text-black text-sm font-bold active:scale-95 disabled:opacity-50 transition-all"
                >
                  {saving ? 'Saving Results...' : 'Save All Results'}
                </button>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}

const TestsPage = () => {
  const { role } = useAuth()
  const [activeTab, setActiveTab] = useState(role === 'student' ? 'active' : 'tests')

  const tabs = [
    { id: 'tests', label: 'All Tests', icon: FileText, roles: ['admin', 'teacher', 'master_admin'] },
    { id: 'active', label: 'Active Tests', icon: Sparkles, roles: ['student'] },
    { id: 'results', label: 'Results', icon: BarChart3, roles: ['admin', 'teacher', 'student', 'master_admin'] },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy, roles: ['admin', 'teacher', 'student', 'master_admin'] },
  ].filter(t => t.roles.includes(role))

  return (
    <div className="space-y-6">
      <div className="flex border-b border-gray-200 gap-8 mb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-4 text-sm font-bold transition-all relative ${
              activeTab === tab.id 
                ? 'text-gray-900' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </div>
            {activeTab === tab.id && (
              <Motion.div 
                layoutId="activeTabTest"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600"
              />
            )}
          </button>
        ))}
      </div>

      <div className="pt-2">
        {activeTab === 'tests' && <TestManagement />}
        {activeTab === 'active' && <ActiveTestsPage hideHeader={true} />}
        {activeTab === 'results' && <ResultsPage hideHeader={true} />}
        {activeTab === 'leaderboard' && <LeaderboardPage hideHeader={true} />}
      </div>
    </div>
  )
}

export default TestsPage

