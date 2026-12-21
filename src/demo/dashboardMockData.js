// Realistic mock data across IntelliX operational tabs (Eskolaria Academy testbed)

export function mergeWithMock(
  realRows,
  mockRows,
  getKey = (item) => item?.id || item?.title || item?.name,
  minCount = 8
) {
  const real = Array.isArray(realRows) ? realRows : []
  const mocks = Array.isArray(mockRows) ? mockRows : []
  if (real.length >= minCount) return real
  const seen = new Set(real.map(getKey).filter(Boolean))
  const combined = [...real]
  for (const item of mocks) {
    const key = getKey(item)
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    combined.push({ ...item, isMock: true })
  }
  return combined
}

const isoDaysOffset = (days, hour = 10, min = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(hour, min, 0, 0)
  return d.toISOString()
}

const dateDaysAgo = (days) => {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().split('T')[0]
}

// ─── Dashboard Fallbacks (kept untouched) ─────────────────────────────────────
export const FALLBACK_ADMIN_DASHBOARD = {
  stats: {
    students: 248,
    batches: 12,
    tests: 8,
    attendance: '94.2',
  },
  performanceData: [
    { name: 'Physics Mock 1', avg: 78, date: 'Nov 5' },
    { name: 'Calculus Quiz', avg: 84, date: 'Nov 9' },
    { name: 'Organic Chem Mid', avg: 72, date: 'Nov 12' },
    { name: 'Vectors & 3D', avg: 89, date: 'Nov 15' },
    { name: 'Inorganic Chem', avg: 81, date: 'Nov 18' },
    { name: 'Full Mock Test 3', avg: 86, date: 'Nov 21' },
  ],
}

export const FALLBACK_STUDENT_DASHBOARD = {
  studentRecord: {
    id: 'stu-101',
    name: 'Aarav Sharma',
    email: 'aarav.sharma@gmail.com',
  },
  hasBatches: true,
  stats: {
    tests: 18,
    avgScore: '88.6',
    attendanceRate: '94.2',
    rank: '4',
  },
  recentResults: [
    {
      id: 'res-m1',
      marks: 94,
      rank: 2,
      created_at: '2026-11-20T10:00:00Z',
      tests: { id: 'test-1', title: 'Complex Numbers & Roots of Unity', total_marks: 100, date: '2026-11-20' },
    },
    {
      id: 'res-m2',
      marks: 88,
      rank: 4,
      created_at: '2026-11-18T10:00:00Z',
      tests: { id: 'test-2', title: 'Electromagnetic Induction & Lenz Law', total_marks: 100, date: '2026-11-18' },
    },
    {
      id: 'res-m3',
      marks: 92,
      rank: 3,
      created_at: '2026-11-15T10:00:00Z',
      tests: { id: 'test-3', title: 'Thermodynamics & Enthalpy Sprint', total_marks: 100, date: '2026-11-15' },
    },
    {
      id: 'res-m4',
      marks: 85,
      rank: 5,
      created_at: '2026-11-12T10:00:00Z',
      tests: { id: 'test-4', title: 'Matrices & Determinants Quiz', total_marks: 100, date: '2026-11-12' },
    },
  ],
  activeTests: [
    {
      id: 'act-1',
      title: 'Wave Optics - Speed Diagnostic Drill',
      date: '2026-11-24',
      start_time: '10:00 AM',
      end_time: '11:30 AM',
      duration_minutes: 90,
      batches: { name: 'JEE 2027 - Batch A' },
    },
    {
      id: 'act-2',
      title: 'Organic Chemistry Functional Groups',
      date: '2026-11-26',
      start_time: '02:00 PM',
      end_time: '03:30 PM',
      duration_minutes: 90,
      batches: { name: 'JEE 2027 - Batch A' },
    },
  ],
  chartData: [
    { name: 'Calc Mock', score: 82, date: 'Oct 15' },
    { name: 'Physics 01', score: 88, date: 'Oct 22' },
    { name: 'Chem 01', score: 79, date: 'Oct 30' },
    { name: 'Mock Exam', score: 85, date: 'Nov 07' },
    { name: 'EM Waves', score: 91, date: 'Nov 14' },
    { name: 'Full Mock', score: 94, date: 'Nov 20' },
  ],
  enrolledBatches: [
    { id: 'batch-1', name: 'JEE 2027 - Batch A', subject: 'Advanced Mathematics' },
    { id: 'batch-2', name: 'JEE 2027 - Batch B', subject: 'Classical & Modern Physics' },
    { id: 'batch-3', name: 'NEET 2026 - Batch C', subject: 'Cell Biology & Physiology' },
  ],
}

export const FALLBACK_TEACHER_DASHBOARD = {
  stats: {
    batches: 4,
    students: 154,
    tests: 24,
    aiTests: 14,
  },
  batches: [
    { id: 'batch-1', name: 'JEE 2027 - Batch A', subject: 'Advanced Mathematics', students: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] },
    { id: 'batch-2', name: 'JEE 2027 - Batch B', subject: 'Classical & Modern Physics', students: [{ id: 1 }, { id: 2 }, { id: 3 }] },
    { id: 'batch-3', name: 'NEET 2026 - Batch C', subject: 'Cell Biology & Physiology', students: [{ id: 1 }, { id: 2 }] },
    { id: 'batch-4', name: 'Foundation Olympiad Alpha', subject: 'Chemistry & Math', students: [{ id: 1 }, { id: 2 }] },
  ],
  activeTests: [
    { id: 'test-1', title: 'Complex Numbers - Roots of Unity', end_time: '2026-11-25', total_marks: 100, batch_id: 'batch-1' },
    { id: 'test-2', title: 'Electromagnetic Induction Lenz Drill', end_time: '2026-11-27', total_marks: 100, batch_id: 'batch-2' },
  ],
}

// ─── Batches, Faculty & Students (Rich Multi-Cohort Data) ─────────────────────
export const FALLBACK_TEACHERS = [
  { id: 'tch-1', name: 'Prof. Arvind Ramanathan', subject: 'Advanced Mathematics', phone: '+91 98201 12345', email: 'arvind.ramanathan@eskolaria.edu', created_at: '2025-05-10T00:00:00Z', profile_id: 'p-tch-1' },
  { id: 'tch-2', name: 'Dr. Shalini Kulkarni', subject: 'Classical & Modern Physics', phone: '+91 98202 23456', email: 'shalini.kulkarni@eskolaria.edu', created_at: '2025-05-12T00:00:00Z', profile_id: 'p-tch-2' },
  { id: 'tch-3', name: 'Dr. P. N. Mukherjee', subject: 'Cell Biology & Physiology', phone: '+91 98203 34567', email: 'pn.mukherjee@eskolaria.edu', created_at: '2025-05-15T00:00:00Z', profile_id: 'p-tch-3' },
  { id: 'tch-4', name: 'Prof. Rajesh Khanna', subject: 'Physical & Organic Chemistry', phone: '+91 98204 45678', email: 'rajesh.khanna@eskolaria.edu', created_at: '2025-05-20T00:00:00Z', profile_id: 'p-tch-4' },
  { id: 'tch-5', name: 'Dr. Ananya Ray', subject: 'Organic Chemistry & Spectroscopy', phone: '+91 98205 56789', email: 'ananya.ray@eskolaria.edu', created_at: '2025-05-24T00:00:00Z', profile_id: 'p-tch-5' },
  { id: 'tch-6', name: 'Er. R. K. Gupta', subject: 'Mechanics & Electromagnetism', phone: '+91 98206 67890', email: 'rk.gupta@eskolaria.edu', created_at: '2025-06-01T00:00:00Z', profile_id: 'p-tch-6' },
  { id: 'tch-7', name: 'Prof. Meera Deshpande', subject: 'Coordinate Geometry & Calculus', phone: '+91 98207 78901', email: 'meera.deshpande@eskolaria.edu', created_at: '2025-06-05T00:00:00Z', profile_id: 'p-tch-7' },
  { id: 'tch-8', name: 'Dr. Vikramaditya Bose', subject: 'Genetics, Ecology & Botany', phone: '+91 98208 89012', email: 'vikram.bose@eskolaria.edu', created_at: '2025-06-08T00:00:00Z', profile_id: 'p-tch-8' },
  { id: 'tch-9', name: 'Prof. Sneha Chawla', subject: 'Inorganic Chemistry & Coordination', phone: '+91 98209 90123', email: 'sneha.chawla@eskolaria.edu', created_at: '2025-06-12T00:00:00Z', profile_id: 'p-tch-9' },
  { id: 'tch-10', name: 'Er. Harishankar Iyer', subject: 'Olympiad Number Theory', phone: '+91 98210 01234', email: 'harish.iyer@eskolaria.edu', created_at: '2025-06-15T00:00:00Z', profile_id: 'p-tch-10' },
]

export const FALLBACK_BATCHES = [
  { id: 'batch-1', name: 'JEE 2027 - Batch A', subject: 'Advanced Mathematics', created_at: '2025-06-01T00:00:00Z', join_code: 'JEE-A27', max_uses: 50, teachers: { name: 'Prof. Arvind Ramanathan' } },
  { id: 'batch-2', name: 'JEE 2027 - Batch B', subject: 'Classical & Modern Physics', created_at: '2025-06-05T00:00:00Z', join_code: 'JEE-B27', max_uses: 50, teachers: { name: 'Dr. Shalini Kulkarni' } },
  { id: 'batch-3', name: 'NEET 2026 - Batch C', subject: 'Cell Biology & Physiology', created_at: '2025-06-10T00:00:00Z', join_code: 'NEET-C26', max_uses: 45, teachers: { name: 'Dr. P. N. Mukherjee' } },
  { id: 'batch-4', name: 'Foundation Olympiad Alpha', subject: 'Chemistry & Mathematics', created_at: '2025-06-15T00:00:00Z', join_code: 'OLY-ALP', max_uses: 40, teachers: { name: 'Er. Harishankar Iyer' } },
  { id: 'batch-5', name: 'JEE Advanced Rankers Club', subject: 'Calculus & Vectors', created_at: '2025-06-22T00:00:00Z', join_code: 'ADV-RNK', max_uses: 35, teachers: { name: 'Prof. Meera Deshpande' } },
  { id: 'batch-6', name: 'Organic Chemistry Sprint 2026', subject: 'Reaction Mechanisms', created_at: '2025-07-02T00:00:00Z', join_code: 'ORG-SPR', max_uses: 55, teachers: { name: 'Dr. Ananya Ray' } },
  { id: 'batch-7', name: 'NEET Repeaters Intensive', subject: 'Human Anatomy & Genetics', created_at: '2025-07-08T00:00:00Z', join_code: 'NEET-R1', max_uses: 60, teachers: { name: 'Dr. Vikramaditya Bose' } },
  { id: 'batch-8', name: 'Mechanics & Optics Studio', subject: 'Rotational & Wave Physics', created_at: '2025-07-14T00:00:00Z', join_code: 'PHY-M08', max_uses: 45, teachers: { name: 'Er. R. K. Gupta' } },
  { id: 'batch-9', name: 'Physical & Inorganic Mastery', subject: 'Thermodynamics & Coordination', created_at: '2025-07-19T00:00:00Z', join_code: 'CHM-P09', max_uses: 48, teachers: { name: 'Prof. Rajesh Khanna' } },
  { id: 'batch-10', name: 'Class 12 Boards Accelerator', subject: 'PCM Integrated', created_at: '2025-08-01T00:00:00Z', join_code: 'BRD-12X', max_uses: 60, teachers: { name: 'Prof. Sneha Chawla' } },
  { id: 'batch-11', name: 'Foundation Grade 10 Scholars', subject: 'NTSE & IJSO Prep', created_at: '2025-08-10T00:00:00Z', join_code: 'FND-10S', max_uses: 40, teachers: { name: 'Dr. Shalini Kulkarni' } },
  { id: 'batch-12', name: 'CUET Science Domain Cohort', subject: 'NCERT Core & Speed Drills', created_at: '2025-08-18T00:00:00Z', join_code: 'CUET-26', max_uses: 50, teachers: { name: 'Prof. Arvind Ramanathan' } },
]

export const FALLBACK_STUDENTS = [
  { id: 'stu-101', name: 'Aarav Sharma', email: 'aarav.sharma@gmail.com', phone: '+91 98201 44521', created_at: '2025-06-12T00:00:00Z', batch_students: [{ batches: { id: 'batch-1', name: 'JEE 2027 - Batch A' } }] },
  { id: 'stu-102', name: 'Diya Patel', email: 'diya.patel@gmail.com', phone: '+91 98192 33412', created_at: '2025-06-10T00:00:00Z', batch_students: [{ batches: { id: 'batch-1', name: 'JEE 2027 - Batch A' } }] },
  { id: 'stu-103', name: 'Rohan Verma', email: 'rohan.verma@outlook.com', phone: '+91 99304 88210', created_at: '2025-06-14T00:00:00Z', batch_students: [{ batches: { id: 'batch-1', name: 'JEE 2027 - Batch A' } }] },
  { id: 'stu-104', name: 'Ananya Iyer', email: 'ananya.iyer@gmail.com', phone: '+91 98210 55678', created_at: '2025-06-11T00:00:00Z', batch_students: [{ batches: { id: 'batch-1', name: 'JEE 2027 - Batch A' } }] },
  { id: 'stu-105', name: 'Siddharth Rao', email: 'siddharth.rao@gmail.com', phone: '+91 98200 12345', created_at: '2025-06-15T00:00:00Z', batch_students: [{ batches: { id: 'batch-2', name: 'JEE 2027 - Batch B' } }] },
  { id: 'stu-106', name: 'Kavya Deshmukh', email: 'kavya.deshmukh@gmail.com', phone: '+91 98331 67890', created_at: '2025-06-18T00:00:00Z', batch_students: [{ batches: { id: 'batch-2', name: 'JEE 2027 - Batch B' } }] },
  { id: 'stu-107', name: 'Kabir Mehta', email: 'kabir.mehta@yahoo.com', phone: '+91 98450 98765', created_at: '2025-06-20T00:00:00Z', batch_students: [{ batches: { id: 'batch-3', name: 'NEET 2026 - Batch C' } }] },
  { id: 'stu-108', name: 'Tanvi Joshi', email: 'tanvi.joshi@gmail.com', phone: '+91 98920 54321', created_at: '2025-06-22T00:00:00Z', batch_students: [{ batches: { id: 'batch-3', name: 'NEET 2026 - Batch C' } }] },
  { id: 'stu-109', name: 'Vivaan Malhotra', email: 'vivaan.malhotra@gmail.com', phone: '+91 98111 22334', created_at: '2025-06-24T00:00:00Z', batch_students: [{ batches: { id: 'batch-4', name: 'Foundation Olympiad Alpha' } }] },
  { id: 'stu-110', name: 'Ishika Sengupta', email: 'ishika.sengupta@gmail.com', phone: '+91 98300 44556', created_at: '2025-06-26T00:00:00Z', batch_students: [{ batches: { id: 'batch-5', name: 'JEE Advanced Rankers Club' } }] },
  { id: 'stu-111', name: 'Pranav Kulkarni', email: 'pranav.kulkarni@gmail.com', phone: '+91 98220 77889', created_at: '2025-06-28T00:00:00Z', batch_students: [{ batches: { id: 'batch-5', name: 'JEE Advanced Rankers Club' } }] },
  { id: 'stu-112', name: 'Meenakshi Nair', email: 'meenakshi.nair@gmail.com', phone: '+91 98470 11223', created_at: '2025-07-01T00:00:00Z', batch_students: [{ batches: { id: 'batch-3', name: 'NEET 2026 - Batch C' } }] },
  { id: 'stu-113', name: 'Arjun Subramanian', email: 'arjun.subramanian@gmail.com', phone: '+91 98400 33445', created_at: '2025-07-03T00:00:00Z', batch_students: [{ batches: { id: 'batch-6', name: 'Organic Chemistry Sprint 2026' } }] },
  { id: 'stu-114', name: 'Riya Chatterjee', email: 'riya.chatterjee@gmail.com', phone: '+91 98310 66778', created_at: '2025-07-05T00:00:00Z', batch_students: [{ batches: { id: 'batch-7', name: 'NEET Repeaters Intensive' } }] },
  { id: 'stu-115', name: 'Devansh Agarwal', email: 'devansh.agarwal@gmail.com', phone: '+91 98180 99001', created_at: '2025-07-08T00:00:00Z', batch_students: [{ batches: { id: 'batch-8', name: 'Mechanics & Optics Studio' } }] },
  { id: 'stu-116', name: 'Sana Mirza', email: 'sana.mirza.edu@gmail.com', phone: '+91 98290 55443', created_at: '2025-07-10T00:00:00Z', batch_students: [{ batches: { id: 'batch-9', name: 'Physical & Inorganic Mastery' } }] },
  { id: 'stu-117', name: 'Yashvardhan Singh', email: 'yash.singh@gmail.com', phone: '+91 99100 77665', created_at: '2025-07-12T00:00:00Z', batch_students: [{ batches: { id: 'batch-10', name: 'Class 12 Boards Accelerator' } }] },
  { id: 'stu-118', name: 'Niharika Bansal', email: 'niharika.bansal@gmail.com', phone: '+91 98140 22998', created_at: '2025-07-15T00:00:00Z', batch_students: [{ batches: { id: 'batch-11', name: 'Foundation Grade 10 Scholars' } }] },
  { id: 'stu-119', name: 'Karthikeya Reddy', email: 'karthik.reddy@gmail.com', phone: '+91 98490 88776', created_at: '2025-07-18T00:00:00Z', batch_students: [{ batches: { id: 'batch-1', name: 'JEE 2027 - Batch A' } }] },
  { id: 'stu-120', name: 'Aditi Krishnan', email: 'aditi.krishnan@gmail.com', phone: '+91 98800 44332', created_at: '2025-07-21T00:00:00Z', batch_students: [{ batches: { id: 'batch-2', name: 'JEE 2027 - Batch B' } }] },
  { id: 'stu-121', name: 'Nikhil Bhatnagar', email: 'nikhil.bhatnagar@gmail.com', phone: '+91 98711 23456', created_at: '2025-07-24T00:00:00Z', batch_students: [{ batches: { id: 'batch-4', name: 'Foundation Olympiad Alpha' } }] },
  { id: 'stu-122', name: 'Zoya Merchant', email: 'zoya.merchant@gmail.com', phone: '+91 98204 67812', created_at: '2025-07-28T00:00:00Z', batch_students: [{ batches: { id: 'batch-12', name: 'CUET Science Domain Cohort' } }] },
]

// ─── Schedule / Lectures Tab ──────────────────────────────────────────────────
export const FALLBACK_LECTURES = [
  { id: 'lec-live-1', title: 'Wave Optics — Young’s Double Slit & Fringe Shift Studio', subject: 'Physics', batch_id: 'batch-2', scheduled_at: isoDaysOffset(0, 9, 0), status: 'live', batches: { name: 'JEE 2027 - Batch B' }, teachers: { name: 'Dr. Shalini Kulkarni' } },
  { id: 'lec-live-2', title: 'Organic Stereochemistry — R/S Configuration & Optical Isomerism', subject: 'Chemistry', batch_id: 'batch-6', scheduled_at: isoDaysOffset(0, 10, 30), status: 'live', batches: { name: 'Organic Chemistry Sprint 2026' }, teachers: { name: 'Dr. Ananya Ray' } },
  { id: 'lec-live-3', title: 'Definite Integration — King’s Property & Leibnitz Rule Drills', subject: 'Mathematics', batch_id: 'batch-5', scheduled_at: isoDaysOffset(0, 11, 0), status: 'live', batches: { name: 'JEE Advanced Rankers Club' }, teachers: { name: 'Prof. Meera Deshpande' } },
  { id: 'lec-live-4', title: 'Cardiac Cycle, ECG Waves & Renal Counter-Current Mechanism', subject: 'Biology', batch_id: 'batch-3', scheduled_at: isoDaysOffset(0, 11, 30), status: 'live', batches: { name: 'NEET 2026 - Batch C' }, teachers: { name: 'Dr. P. N. Mukherjee' } },
  { id: 'lec-1', title: 'Complex Numbers — De Moivre & nth Roots of Unity', subject: 'Mathematics', batch_id: 'batch-1', scheduled_at: isoDaysOffset(0, 16, 0), status: 'scheduled', batches: { name: 'JEE 2027 - Batch A' }, teachers: { name: 'Prof. Arvind Ramanathan' } },
  { id: 'lec-2', title: 'Electromagnetic Induction — Motional EMF & Lenz Law', subject: 'Physics', batch_id: 'batch-2', scheduled_at: isoDaysOffset(1, 9, 30), status: 'scheduled', batches: { name: 'JEE 2027 - Batch B' }, teachers: { name: 'Dr. Shalini Kulkarni' } },
  { id: 'lec-3', title: 'Chemical Equilibrium & Le Chatelier Numericals', subject: 'Chemistry', batch_id: 'batch-9', scheduled_at: isoDaysOffset(1, 14, 0), status: 'scheduled', batches: { name: 'Physical & Inorganic Mastery' }, teachers: { name: 'Prof. Rajesh Khanna' } },
  { id: 'lec-4', title: 'Molecular Basis of Inheritance — Lac Operon & DNA Replication', subject: 'Biology', batch_id: 'batch-7', scheduled_at: isoDaysOffset(2, 10, 0), status: 'scheduled', batches: { name: 'NEET Repeaters Intensive' }, teachers: { name: 'Dr. Vikramaditya Bose' } },
  { id: 'lec-5', title: 'Rotational Dynamics — Angular Momentum & Rolling Without Slipping', subject: 'Physics', batch_id: 'batch-8', scheduled_at: isoDaysOffset(2, 15, 30), status: 'scheduled', batches: { name: 'Mechanics & Optics Studio' }, teachers: { name: 'Er. R. K. Gupta' } },
  { id: 'lec-6', title: 'Diophantine Equations & Modular Arithmetic Workshop', subject: 'Mathematics', batch_id: 'batch-4', scheduled_at: isoDaysOffset(3, 11, 0), status: 'scheduled', batches: { name: 'Foundation Olympiad Alpha' }, teachers: { name: 'Er. Harishankar Iyer' } },
  { id: 'lec-7', title: 'Coordination Compounds — Crystal Field Splitting & Isomerism', subject: 'Chemistry', batch_id: 'batch-10', scheduled_at: isoDaysOffset(4, 16, 30), status: 'scheduled', batches: { name: 'Class 12 Boards Accelerator' }, teachers: { name: 'Prof. Sneha Chawla' } },
  { id: 'lec-hist-1', title: 'Human Physiology — Pituitary & Endocrine Feedback Axis', subject: 'Biology', batch_id: 'batch-3', scheduled_at: isoDaysOffset(-1, 10, 0), end_time: isoDaysOffset(-1, 11, 30), status: 'completed', batches: { name: 'NEET 2026 - Batch C' }, teachers: { name: 'Dr. P. N. Mukherjee' } },
  { id: 'lec-hist-2', title: 'Thermodynamics — Carnot Cycle & Entropy Change Applications', subject: 'Chemistry', batch_id: 'batch-9', scheduled_at: isoDaysOffset(-2, 14, 0), end_time: isoDaysOffset(-2, 15, 30), status: 'completed', batches: { name: 'Physical & Inorganic Mastery' }, teachers: { name: 'Prof. Rajesh Khanna' } },
  { id: 'lec-hist-3', title: 'Vectors & 3D Geometry — Shortest Distance & Skew Lines', subject: 'Mathematics', batch_id: 'batch-1', scheduled_at: isoDaysOffset(-3, 9, 0), end_time: isoDaysOffset(-3, 10, 30), status: 'completed', batches: { name: 'JEE 2027 - Batch A' }, teachers: { name: 'Prof. Arvind Ramanathan' } },
  { id: 'lec-hist-4', title: 'Electrostatics — Gauss Law & Conductor Cavity Problems', subject: 'Physics', batch_id: 'batch-2', scheduled_at: isoDaysOffset(-4, 11, 30), end_time: isoDaysOffset(-4, 13, 0), status: 'completed', batches: { name: 'JEE 2027 - Batch B' }, teachers: { name: 'Dr. Shalini Kulkarni' } },
  { id: 'lec-hist-5', title: 'Aldehydes & Ketones — Named Reactions Mechanism Marathon', subject: 'Chemistry', batch_id: 'batch-6', scheduled_at: isoDaysOffset(-5, 16, 0), end_time: isoDaysOffset(-5, 18, 0), status: 'completed', batches: { name: 'Organic Chemistry Sprint 2026' }, teachers: { name: 'Dr. Ananya Ray' } },
]

// ─── Attendance Tab ───────────────────────────────────────────────────────────
const buildRecords = (pattern) =>
  pattern.map((status, idx) => ({ date: dateDaysAgo(idx + 1), status }))

export const FALLBACK_ATTENDANCE_SUBJECTS = [
  { batch: { id: 'batch-1', name: 'JEE 2027 - Batch A', subject: 'Advanced Mathematics' }, teacher: 'Prof. Arvind Ramanathan', rate: 92, records: buildRecords(['present', 'present', 'present', 'late', 'present', 'present', 'absent', 'present', 'present', 'present', 'present', 'present']) },
  { batch: { id: 'batch-2', name: 'JEE 2027 - Batch B', subject: 'Classical & Modern Physics' }, teacher: 'Dr. Shalini Kulkarni', rate: 90, records: buildRecords(['present', 'present', 'absent', 'present', 'present', 'late', 'present', 'present', 'present', 'present']) },
  { batch: { id: 'batch-3', name: 'NEET 2026 - Batch C', subject: 'Cell Biology & Physiology' }, teacher: 'Dr. P. N. Mukherjee', rate: 100, records: buildRecords(['present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present', 'present']) },
  { batch: { id: 'batch-4', name: 'Foundation Olympiad Alpha', subject: 'Chemistry & Mathematics' }, teacher: 'Er. Harishankar Iyer', rate: 89, records: buildRecords(['present', 'late', 'present', 'present', 'absent', 'present', 'present', 'present', 'present']) },
  { batch: { id: 'batch-5', name: 'JEE Advanced Rankers Club', subject: 'Calculus & Vectors' }, teacher: 'Prof. Meera Deshpande', rate: 91, records: buildRecords(['present', 'present', 'present', 'present', 'absent', 'present', 'present', 'present', 'late', 'present', 'present']) },
  { batch: { id: 'batch-6', name: 'Organic Chemistry Sprint 2026', subject: 'Reaction Mechanisms' }, teacher: 'Dr. Ananya Ray', rate: 80, records: buildRecords(['present', 'absent', 'present', 'present', 'late', 'present', 'absent', 'present', 'present', 'present']) },
  { batch: { id: 'batch-8', name: 'Mechanics & Optics Studio', subject: 'Rotational & Wave Physics' }, teacher: 'Er. R. K. Gupta', rate: 90, records: buildRecords(['present', 'present', 'present', 'absent', 'present', 'present', 'present', 'present', 'present', 'late']) },
  { batch: { id: 'batch-9', name: 'Physical & Inorganic Mastery', subject: 'Thermodynamics & Coordination' }, teacher: 'Prof. Rajesh Khanna', rate: 88, records: buildRecords(['present', 'present', 'late', 'present', 'absent', 'present', 'present', 'present']) },
]

// ─── Notices & Bulletins Tab ──────────────────────────────────────────────────
export const FALLBACK_NOTICES = [
  { id: 'n-1', title: 'Mid-Term Examination Datesheet & Hall Guidelines', batchName: 'All Batches', batchId: 'all', content: 'Mid-term full-syllabus assessments begin next Monday at 09:00 AM sharp. Bring institute ID cards, blue/black pens, and non-programmable rulers. Seating matrices are posted outside Lecture Hall A and B.', urgent: true, pinned: true, author: 'Eskolaria Examination Cell', createdAt: 'Today, 09:15 AM' },
  { id: 'n-2', title: 'JEE Mains 2027 Part-Test Series #4 Answer Key & Error Analysis', batchName: 'JEE 2027 - Batch A', batchId: 'batch-1', content: 'Detailed video solutions and step-by-step derivations for Part-Test #4 are now published in the Resources tab. Score discrepancies must be submitted to Prof. Ramanathan before Thursday.', urgent: false, pinned: true, author: 'Prof. Arvind Ramanathan', createdAt: 'Today, 08:10 AM' },
  { id: 'n-3', title: 'Mandatory Parent-Teacher Progress Review (Sub-75% Attendance)', batchName: 'All Batches', batchId: 'all', content: 'Parents of students currently below 75% monthly attendance are requested to attend the academic counseling desk this Saturday between 10:00 AM and 01:00 PM.', urgent: true, pinned: false, author: 'Dean of Student Affairs', createdAt: 'Yesterday, 06:30 PM' },
  { id: 'n-4', title: '3-Hour Organic Reaction Mechanism Doubt Marathon', batchName: 'Organic Chemistry Sprint 2026', batchId: 'batch-6', content: 'Dr. Ananya Ray will host an interactive whiteboard clinic covering SN1/SN2/E1/E2 competition, Aldol condensation traps, and Pericyclic basics in Hall A from 02:00 PM to 05:00 PM Saturday.', urgent: false, pinned: false, author: 'Dr. Ananya Ray', createdAt: 'Yesterday, 04:15 PM' },
  { id: 'n-5', title: 'Optics & Interference Practical Bench Allocations', batchName: 'JEE 2027 - Batch B', batchId: 'batch-2', content: 'Roll numbers 1–25 report to Physics Lab-1 at 03:00 PM Tuesday; Roll numbers 26–50 report Wednesday at 03:00 PM for spectrometer and bi-prism calibration experiments.', urgent: false, pinned: false, author: 'Dr. Shalini Kulkarni', createdAt: '2 days ago' },
  { id: 'n-6', title: 'National Science Olympiad (IOQM & NSEJS) Nomination Forms', batchName: 'Foundation Olympiad Alpha', batchId: 'batch-4', content: 'Eligible Foundation & Rankers students aiming for Stage-1 must submit their signed nomination forms at the front desk by 5:00 PM this Friday.', urgent: true, pinned: false, author: 'Olympiad Coordinator', createdAt: '2 days ago' },
  { id: 'n-7', title: 'NCERT Line-by-Line Biology Rapid Revision Test', batchName: 'NEET 2026 - Batch C', batchId: 'batch-3', content: 'Sunday morning diagnostic test will focus strictly on Plant Physiology, Human Reproduction, and Biotechnology Chapters 11–12. Negative marking (-1/+4) applies.', urgent: false, pinned: false, author: 'Dr. P. N. Mukherjee', createdAt: '3 days ago' },
  { id: 'n-8', title: 'Extended Quiet Reading Room & Library Hours During Test Week', batchName: 'All Batches', batchId: 'all', content: 'The 2nd Floor Reference Library and Silent Study Pods will remain open until 09:30 PM on weekdays and 08:00 PM on Sundays for all enrolled cohorts.', urgent: false, pinned: false, author: 'Campus Operations', createdAt: '4 days ago' },
  { id: 'n-9', title: 'Calculus Doubt Clinic Shift from Room 204 to Lecture Hall B', batchName: 'JEE Advanced Rankers Club', batchId: 'batch-5', content: 'Due to high attendance for Definite Integration & Area Under Curves, the evening doubt clinic now meets in Lecture Hall B (1st Floor).', urgent: false, pinned: false, author: 'Prof. Meera Deshpande', createdAt: '5 days ago' },
  { id: 'n-10', title: 'Scholarship Cum Merit Re-Evaluation Window Open', batchName: 'NEET Repeaters Intensive', batchId: 'batch-7', content: 'Top 10 performers across the last 3 Cumulative Tests qualify for the Eskolaria Merit Fellowship stipend. Check your Rankings in Leaderboard.', urgent: false, pinned: false, author: 'Academic Council', createdAt: '6 days ago' },
  { id: 'n-11', title: 'Rotational Mechanics Problem Sheet #7 Uploaded', batchName: 'Mechanics & Optics Studio', batchId: 'batch-8', content: 'Download the 65-problem Irodov + JEE PYQ mixed set from Resources before Friday’s discussion class.', urgent: false, pinned: false, author: 'Er. R. K. Gupta', createdAt: '1 week ago' },
  { id: 'n-12', title: 'Thermodynamics & Equilibrium Combined Formula Handbook', batchName: 'Physical & Inorganic Mastery', batchId: 'batch-9', content: 'Printed pocket copies are available at the reception counter; digital annotated PDF is pinned under Resources.', urgent: false, pinned: false, author: 'Prof. Rajesh Khanna', createdAt: '1 week ago' },
  { id: 'n-13', title: 'CBSE Class 12 Sample Paper Writing & Step-Marking Workshop', batchName: 'Class 12 Boards Accelerator', batchId: 'batch-10', content: 'Learn structured derivations, diagram labeling standards, and time budgeting for full-score board answer scripts this Sunday at 11:00 AM.', urgent: false, pinned: false, author: 'Prof. Sneha Chawla', createdAt: '8 days ago' },
  { id: 'n-14', title: 'CUET Mock Portal Practice Mode Enabled', batchName: 'CUET Science Domain Cohort', batchId: 'batch-12', content: 'Timed 45-minute domain drills for Physics, Chemistry, and Maths are live inside your Tests tab.', urgent: false, pinned: false, author: 'Assessment Desk', createdAt: '10 days ago' },
]

// ─── Resources / Study Materials Tab ──────────────────────────────────────────
export const FALLBACK_MATERIALS = [
  { id: 'mat-1', title: 'Wave Optics & Interference Formula Compendium (PDF · 4.2 MB)', batch_id: 'batch-2', batches: { name: 'JEE 2027 - Batch B' }, file_type: 'PDF', file_size: '4.2 MB', topic: 'Wave Optics', profiles: { first_name: 'Shalini', last_name: 'Kulkarni' }, created_at: isoDaysOffset(0, 8, 30), file_url: '#mock-resource' },
  { id: 'mat-2', title: 'Complex Numbers — De Moivre & Geometry 120 Solved PYQs', batch_id: 'batch-1', batches: { name: 'JEE 2027 - Batch A' }, file_type: 'PDF', file_size: '6.8 MB', topic: 'Complex Numbers', profiles: { first_name: 'Arvind', last_name: 'Ramanathan' }, created_at: isoDaysOffset(-1, 16, 15), file_url: '#mock-resource' },
  { id: 'mat-3', title: 'Organic Reaction Mechanisms & Reagents Mindmap Deck', batch_id: 'batch-6', batches: { name: 'Organic Chemistry Sprint 2026' }, file_type: 'PPTX', file_size: '9.4 MB', topic: 'Reaction Mechanisms', profiles: { first_name: 'Ananya', last_name: 'Ray' }, created_at: isoDaysOffset(-1, 11, 20), file_url: '#mock-resource' },
  { id: 'mat-4', title: 'NCERT Human Physiology — High-Yield Diagrams & Flowcharts', batch_id: 'batch-3', batches: { name: 'NEET 2026 - Batch C' }, file_type: 'PDF', file_size: '5.1 MB', topic: 'Human Physiology', profiles: { first_name: 'P. N.', last_name: 'Mukherjee' }, created_at: isoDaysOffset(-2, 14, 0), file_url: '#mock-resource' },
  { id: 'mat-5', title: 'Definite Integration & Differential Equations Rankers DPP #12', batch_id: 'batch-5', batches: { name: 'JEE Advanced Rankers Club' }, file_type: 'PDF', file_size: '2.7 MB', topic: 'Calculus', profiles: { first_name: 'Meera', last_name: 'Deshpande' }, created_at: isoDaysOffset(-2, 9, 45), file_url: '#mock-resource' },
  { id: 'mat-6', title: 'Thermodynamics & Chemical Equilibrium Numerical Bank (85 Qs)', batch_id: 'batch-9', batches: { name: 'Physical & Inorganic Mastery' }, file_type: 'PDF', file_size: '3.9 MB', topic: 'Thermodynamics', profiles: { first_name: 'Rajesh', last_name: 'Khanna' }, created_at: isoDaysOffset(-3, 17, 10), file_url: '#mock-resource' },
  { id: 'mat-7', title: 'Rotational Dynamics — Moment of Inertia & Rolling Problems', batch_id: 'batch-8', batches: { name: 'Mechanics & Optics Studio' }, file_type: 'PDF', file_size: '4.6 MB', topic: 'Mechanics', profiles: { first_name: 'R. K.', last_name: 'Gupta' }, created_at: isoDaysOffset(-4, 12, 0), file_url: '#mock-resource' },
  { id: 'mat-8', title: 'Molecular Genetics, Operon & Biotech Assertion-Reason Sheet', batch_id: 'batch-7', batches: { name: 'NEET Repeaters Intensive' }, file_type: 'DOCX', file_size: '2.1 MB', topic: 'Genetics', profiles: { first_name: 'Vikramaditya', last_name: 'Bose' }, created_at: isoDaysOffset(-4, 10, 30), file_url: '#mock-resource' },
  { id: 'mat-9', title: 'IOQM Number Theory & Combinatorics Practice Booklet', batch_id: 'batch-4', batches: { name: 'Foundation Olympiad Alpha' }, file_type: 'PDF', file_size: '5.5 MB', topic: 'Number Theory', profiles: { first_name: 'Harishankar', last_name: 'Iyer' }, created_at: isoDaysOffset(-5, 15, 0), file_url: '#mock-resource' },
  { id: 'mat-10', title: 'Coordination Chemistry CFT Splitting & Color Chart', batch_id: 'batch-10', batches: { name: 'Class 12 Boards Accelerator' }, file_type: 'PDF', file_size: '1.9 MB', topic: 'Inorganic Chemistry', profiles: { first_name: 'Sneha', last_name: 'Chawla' }, created_at: isoDaysOffset(-6, 13, 25), file_url: '#mock-resource' },
  { id: 'mat-11', title: 'Electrostatics & Gauss Law — Selected Irodov Solutions', batch_id: 'batch-2', batches: { name: 'JEE 2027 - Batch B' }, file_type: 'PDF', file_size: '7.2 MB', topic: 'Electrostatics', profiles: { first_name: 'Shalini', last_name: 'Kulkarni' }, created_at: isoDaysOffset(-7, 11, 0), file_url: '#mock-resource' },
  { id: 'mat-12', title: 'Matrices, Determinants & System of Linear Equations Cheat Sheet', batch_id: 'batch-1', batches: { name: 'JEE 2027 - Batch A' }, file_type: 'PDF', file_size: '2.3 MB', topic: 'Linear Algebra', profiles: { first_name: 'Arvind', last_name: 'Ramanathan' }, created_at: isoDaysOffset(-8, 16, 40), file_url: '#mock-resource' },
  { id: 'mat-13', title: 'Biomolecules & Enzyme Kinetics Rapid Revision Flashcards', batch_id: 'batch-3', batches: { name: 'NEET 2026 - Batch C' }, file_type: 'PPTX', file_size: '4.8 MB', topic: 'Biochemistry', profiles: { first_name: 'P. N.', last_name: 'Mukherjee' }, created_at: isoDaysOffset(-9, 10, 15), file_url: '#mock-resource' },
  { id: 'mat-14', title: 'CBSE Class 12 Physics Derivations & Ray Diagrams Workbook', batch_id: 'batch-10', batches: { name: 'Class 12 Boards Accelerator' }, file_type: 'PDF', file_size: '6.1 MB', topic: 'Board Derivations', profiles: { first_name: 'Shalini', last_name: 'Kulkarni' }, created_at: isoDaysOffset(-10, 14, 50), file_url: '#mock-resource' },
  { id: 'mat-15', title: 'NTSE & Foundation Mental Ability + Algebra Warmup Set', batch_id: 'batch-11', batches: { name: 'Foundation Grade 10 Scholars' }, file_type: 'PDF', file_size: '3.4 MB', topic: 'Foundation', profiles: { first_name: 'Harishankar', last_name: 'Iyer' }, created_at: isoDaysOffset(-12, 9, 30), file_url: '#mock-resource' },
  { id: 'mat-16', title: 'CUET 2026 Full-Length Timed Practice Paper Pack (Sets 1–5)', batch_id: 'batch-12', batches: { name: 'CUET Science Domain Cohort' }, file_type: 'PDF', file_size: '8.0 MB', topic: 'CUET Mock Pack', profiles: { first_name: 'Arvind', last_name: 'Ramanathan' }, created_at: isoDaysOffset(-14, 11, 20), file_url: '#mock-resource' },
]

// ─── Activity Log Tab ─────────────────────────────────────────────────────────
export const FALLBACK_LOGS = [
  { id: 'act-1', type: 'attendance', color: 'green', actor: 'Dr. Shalini Kulkarni', description: 'Marked lecture attendance for JEE 2027 - Batch B (41 present, 2 late, 3 absent).', timestamp: new Date(Date.now() - 8 * 60000).toISOString() },
  { id: 'act-2', type: 'call', color: 'fuchsia', actor: 'Eskolaria Counselor', description: 'Logged guardian call for Aarav Mehta (+91 98201 44521) — parent confirmed medical leave & recovery plan.', timestamp: new Date(Date.now() - 22 * 60000).toISOString() },
  { id: 'act-3', type: 'material', color: 'amber', actor: 'Dr. Shalini Kulkarni', description: 'Published resource "Wave Optics & Interference Formula Compendium (PDF · 4.2 MB)" to JEE 2027 - Batch B.', timestamp: new Date(Date.now() - 45 * 60000).toISOString() },
  { id: 'act-4', type: 'lecture', color: 'sky', actor: 'Prof. Meera Deshpande', description: 'Started live session "Definite Integration — King’s Property & Leibnitz Rule Drills".', timestamp: new Date(Date.now() - 75 * 60000).toISOString() },
  { id: 'act-5', type: 'attendance', color: 'amber', actor: 'Prof. Arvind Ramanathan', description: 'Updated attendance for Rohan Verma (absent → late) — Reason: "Metro transit delay verified at gate".', timestamp: new Date(Date.now() - 120 * 60000).toISOString() },
  { id: 'act-6', type: 'notice', color: 'sky', actor: 'Examination Cell', description: 'Broadcast urgent notice: "Mid-Term Examination Datesheet & Hall Guidelines" across All Batches.', timestamp: new Date(Date.now() - 190 * 60000).toISOString() },
  { id: 'act-7', type: 'test', color: 'green', actor: 'Dr. Ananya Ray', description: 'Published AI-proctored assessment "Organic Stereochemistry & Mechanisms Drill" (100 marks).', timestamp: new Date(Date.now() - 260 * 60000).toISOString() },
  { id: 'act-8', type: 'report', color: 'neutral', actor: 'Admin Office', description: 'Generated individual attendance & performance PDF report for Kabir Mehta (NEET 2026 - Batch C).', timestamp: new Date(Date.now() - 340 * 60000).toISOString() },
  { id: 'act-9', type: 'student', color: 'neutral', actor: 'Admin Office', description: 'Enrolled Zoya Merchant into CUET Science Domain Cohort via invite code CUET-26.', timestamp: new Date(Date.now() - 420 * 60000).toISOString() },
  { id: 'act-10', type: 'call', color: 'fuchsia', actor: 'Dr. P. N. Mukherjee', description: 'Logged follow-up call with guardian of Tanvi Joshi regarding Chemistry score recovery.', timestamp: new Date(Date.now() - 560 * 60000).toISOString() },
  { id: 'act-11', type: 'material', color: 'amber', actor: 'Prof. Arvind Ramanathan', description: 'Uploaded "Complex Numbers — De Moivre & Geometry 120 Solved PYQs" for JEE 2027 - Batch A.', timestamp: new Date(Date.now() - 900 * 60000).toISOString() },
  { id: 'act-12', type: 'attendance', color: 'green', actor: 'Dr. P. N. Mukherjee', description: 'Marked lecture attendance for NEET 2026 - Batch C (34 present, 0 absent).', timestamp: new Date(Date.now() - 1440 * 60000).toISOString() },
  { id: 'act-13', type: 'lecture', color: 'sky', actor: 'Er. R. K. Gupta', description: 'Scheduled "Rotational Dynamics — Angular Momentum & Rolling Without Slipping" for Mechanics Studio.', timestamp: new Date(Date.now() - 1800 * 60000).toISOString() },
  { id: 'act-14', type: 'batch', color: 'neutral', actor: 'Admin Office', description: 'Configured invite cap (50 seats) and teacher assignment for CUET Science Domain Cohort.', timestamp: new Date(Date.now() - 2200 * 60000).toISOString() },
  { id: 'act-15', type: 'test', color: 'green', actor: 'Prof. Rajesh Khanna', description: 'Graded and published leaderboard rankings for "Thermodynamics & Enthalpy Sprint".', timestamp: new Date(Date.now() - 2900 * 60000).toISOString() },
  { id: 'act-16', type: 'attendance', color: 'red', actor: 'Prof. Rajesh Khanna', description: 'Flagged 3 consecutive absences in Physical & Inorganic Mastery for guardian outreach.', timestamp: new Date(Date.now() - 3600 * 60000).toISOString() },
  { id: 'act-17', type: 'material', color: 'amber', actor: 'Dr. Vikramaditya Bose', description: 'Uploaded "Molecular Genetics, Operon & Biotech Assertion-Reason Sheet".', timestamp: new Date(Date.now() - 4320 * 60000).toISOString() },
  { id: 'act-18', type: 'call', color: 'fuchsia', actor: 'Admin Office', description: 'Completed parent check-in for Kavya Deshmukh (JEE 2027 - Batch B) — scheduled extra Physics clinic.', timestamp: new Date(Date.now() - 5040 * 60000).toISOString() },
  { id: 'act-19', type: 'notice', color: 'sky', actor: 'Campus Operations', description: 'Published notice: "Extended Quiet Reading Room & Library Hours During Test Week".', timestamp: new Date(Date.now() - 5760 * 60000).toISOString() },
  { id: 'act-20', type: 'lecture', color: 'green', actor: 'Er. Harishankar Iyer', description: 'Completed session "Diophantine Equations & Modular Arithmetic Prep" in Olympiad Alpha.', timestamp: new Date(Date.now() - 6480 * 60000).toISOString() },
]

// ─── Analytics Tab ────────────────────────────────────────────────────────────
export const FALLBACK_ANALYTICS = {
  overallStats: {
    totalStudents: 386,
    avgAttendance: '94.2',
    totalTests: 28,
    avgScore: '84.1',
    rank: '4',
  },
  batchStats: [
    { id: 'batch-1', name: 'JEE 2027 - Batch A', subject: 'Advanced Mathematics', studentCount: 44, attendanceRate: '94.8', avgMarks: '86.4', testsTaken: 10 },
    { id: 'batch-2', name: 'JEE 2027 - Batch B', subject: 'Classical & Modern Physics', studentCount: 46, attendanceRate: '91.6', avgMarks: '82.1', testsTaken: 9 },
    { id: 'batch-3', name: 'NEET 2026 - Batch C', subject: 'Cell Biology & Physiology', studentCount: 38, attendanceRate: '96.5', avgMarks: '89.2', testsTaken: 8 },
    { id: 'batch-4', name: 'Foundation Olympiad Alpha', subject: 'Chemistry & Mathematics', studentCount: 34, attendanceRate: '93.4', avgMarks: '84.7', testsTaken: 7 },
    { id: 'batch-5', name: 'JEE Advanced Rankers Club', subject: 'Calculus & Vectors', studentCount: 28, attendanceRate: '97.1', avgMarks: '91.3', testsTaken: 12 },
    { id: 'batch-6', name: 'Organic Chemistry Sprint 2026', subject: 'Reaction Mechanisms', studentCount: 42, attendanceRate: '88.5', avgMarks: '78.9', testsTaken: 6 },
    { id: 'batch-7', name: 'NEET Repeaters Intensive', subject: 'Human Anatomy & Genetics', studentCount: 52, attendanceRate: '92.4', avgMarks: '83.6', testsTaken: 9 },
    { id: 'batch-8', name: 'Mechanics & Optics Studio', subject: 'Rotational & Wave Physics', studentCount: 36, attendanceRate: '90.2', avgMarks: '80.5', testsTaken: 7 },
    { id: 'batch-9', name: 'Physical & Inorganic Mastery', subject: 'Thermodynamics & Coordination', studentCount: 34, attendanceRate: '87.9', avgMarks: '77.4', testsTaken: 6 },
    { id: 'batch-10', name: 'Class 12 Boards Accelerator', subject: 'PCM Integrated', studentCount: 32, attendanceRate: '95.0', avgMarks: '87.8', testsTaken: 8 },
  ],
  topStudents: [
    { id: 'stu-102', name: 'Diya Patel', percentage: '96.8', testsAttempted: 12 },
    { id: 'stu-110', name: 'Ishika Sengupta', percentage: '95.4', testsAttempted: 12 },
    { id: 'stu-104', name: 'Ananya Iyer', percentage: '94.2', testsAttempted: 11 },
    { id: 'stu-101', name: 'Aarav Sharma', percentage: '92.6', testsAttempted: 12 },
    { id: 'stu-111', name: 'Pranav Kulkarni', percentage: '91.1', testsAttempted: 11 },
    { id: 'stu-105', name: 'Siddharth Rao', percentage: '89.7', testsAttempted: 10 },
    { id: 'stu-112', name: 'Meenakshi Nair', percentage: '88.9', testsAttempted: 10 },
    { id: 'stu-119', name: 'Karthikeya Reddy', percentage: '88.2', testsAttempted: 11 },
    { id: 'stu-103', name: 'Rohan Verma', percentage: '87.4', testsAttempted: 10 },
    { id: 'stu-120', name: 'Aditi Krishnan', percentage: '86.5', testsAttempted: 9 },
  ],
  weakStudents: [
    { id: 'stu-106', name: 'Kavya Deshmukh', percentage: '38.4', testsAttempted: 8 },
    { id: 'stu-107', name: 'Kabir Mehta', percentage: '36.2', testsAttempted: 7 },
    { id: 'stu-108', name: 'Tanvi Joshi', percentage: '34.5', testsAttempted: 8 },
    { id: 'stu-115', name: 'Devansh Agarwal', percentage: '39.1', testsAttempted: 7 },
    { id: 'stu-117', name: 'Yashvardhan Singh', percentage: '37.0', testsAttempted: 6 },
    { id: 'stu-121', name: 'Nikhil Bhatnagar', percentage: '33.8', testsAttempted: 6 },
  ],
  recentResults: [
    { title: 'Complex Numbers & Roots of Unity', marks: 94, total: 100, percent: '94.0' },
    { title: 'Electromagnetic Induction & Lenz Law', marks: 88, total: 100, percent: '88.0' },
    { title: 'Thermodynamics & Enthalpy Sprint', marks: 92, total: 100, percent: '92.0' },
    { title: 'Matrices & Determinants Quiz', marks: 85, total: 100, percent: '85.0' },
    { title: 'Wave Optics Interference Exam', marks: 90, total: 100, percent: '90.0' },
    { title: 'Organic Stereochemistry Drill', marks: 87, total: 100, percent: '87.0' },
    { title: 'Human Physiology Diagnostic', marks: 71, total: 75, percent: '94.7' },
    { title: 'Rotational Dynamics Mixed Bank', marks: 83, total: 100, percent: '83.0' },
  ],
  detailedStats: {
    totalTests: 24,
    avgScore: 88.9,
    rank: 4,
    attendanceRate: 94.2,
    strongSubject: 'Advanced Mathematics',
    weakSubject: 'Organic Chemistry',
  },
  testScores: [
    { test: 'Test 1', score: 78, date: 'Sep 18' },
    { test: 'Test 2', score: 82, date: 'Sep 29' },
    { test: 'Test 3', score: 80, date: 'Oct 08' },
    { test: 'Test 4', score: 85, date: 'Oct 18' },
    { test: 'Test 5', score: 81, date: 'Oct 27' },
    { test: 'Test 6', score: 89, date: 'Nov 04' },
    { test: 'Test 7', score: 87, date: 'Nov 11' },
    { test: 'Test 8', score: 91, date: 'Nov 16' },
    { test: 'Test 9', score: 93, date: 'Nov 20' },
    { test: 'Test 10', score: 95, date: 'Nov 24' },
  ],
  subjects: [
    { name: 'Mathematics', score: 93, tests: 8 },
    { name: 'Physics', score: 88, tests: 8 },
    { name: 'Physical Chemistry', score: 86, tests: 6 },
    { name: 'Organic Chemistry', score: 79, tests: 6 },
    { name: 'Botany & Genetics', score: 91, tests: 5 },
    { name: 'Human Physiology', score: 90, tests: 5 },
  ],
}

// ─── Tests, Results & Leaderboard Tabs ────────────────────────────────────────
export const FALLBACK_TESTS = [
  { id: 'test-act-1', title: 'Wave Optics & Double Slit Speed Diagnostic', date: dateDaysAgo(0), start_time: isoDaysOffset(0, 0, 0), end_time: isoDaysOffset(2, 23, 59), duration_minutes: 60, total_marks: 100, batch_id: 'batch-2', is_ai_generated: true, batches: { name: 'JEE 2027 - Batch B' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }] },
  { id: 'test-act-2', title: 'Definite Integration & Leibnitz Rule Sprint', date: dateDaysAgo(0), start_time: isoDaysOffset(0, 0, 0), end_time: isoDaysOffset(3, 23, 59), duration_minutes: 75, total_marks: 100, batch_id: 'batch-1', is_ai_generated: true, batches: { name: 'JEE 2027 - Batch A' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] },
  { id: 'test-act-3', title: 'NCERT Human Physiology Timed Checkpoint', date: dateDaysAgo(0), start_time: isoDaysOffset(0, 0, 0), end_time: isoDaysOffset(1, 23, 59), duration_minutes: 45, total_marks: 75, batch_id: 'batch-3', is_ai_generated: false, batches: { name: 'NEET 2026 - Batch C' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }] },
  { id: 'test-up-1', title: 'Organic Stereochemistry & Isomerism Mega Quiz', date: dateDaysAgo(-2), start_time: isoDaysOffset(2, 10, 0), end_time: isoDaysOffset(2, 12, 0), duration_minutes: 90, total_marks: 120, batch_id: 'batch-6', is_ai_generated: true, batches: { name: 'Organic Chemistry Sprint 2026' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] },
  { id: 'test-up-2', title: 'Rotational Mechanics & Moment of Inertia Test', date: dateDaysAgo(-4), start_time: isoDaysOffset(4, 9, 0), end_time: isoDaysOffset(4, 11, 0), duration_minutes: 90, total_marks: 100, batch_id: 'batch-8', is_ai_generated: false, batches: { name: 'Mechanics & Optics Studio' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }] },
  { id: 'test-up-3', title: 'IOQM Combinatorics & Modular Arithmetic Round', date: dateDaysAgo(-5), start_time: isoDaysOffset(5, 14, 0), end_time: isoDaysOffset(5, 17, 0), duration_minutes: 120, total_marks: 100, batch_id: 'batch-4', is_ai_generated: true, batches: { name: 'Foundation Olympiad Alpha' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }] },
  { id: 'test-1', title: 'Complex Numbers — De Moivre & Roots', date: dateDaysAgo(3), start_time: isoDaysOffset(-3, 9, 0), end_time: isoDaysOffset(-3, 11, 0), duration_minutes: 90, total_marks: 100, batch_id: 'batch-1', is_ai_generated: true, batches: { name: 'JEE 2027 - Batch A' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] },
  { id: 'test-2', title: 'Electromagnetic Induction & Lenz Law', date: dateDaysAgo(6), start_time: isoDaysOffset(-6, 9, 0), end_time: isoDaysOffset(-6, 11, 0), duration_minutes: 90, total_marks: 100, batch_id: 'batch-2', is_ai_generated: false, batches: { name: 'JEE 2027 - Batch B' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }] },
  { id: 'test-3', title: 'Chemical Coordination & Endocrine Hormones', date: dateDaysAgo(9), start_time: isoDaysOffset(-9, 10, 0), end_time: isoDaysOffset(-9, 11, 30), duration_minutes: 60, total_marks: 75, batch_id: 'batch-3', is_ai_generated: true, batches: { name: 'NEET 2026 - Batch C' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] },
  { id: 'test-4', title: 'Matrices & Linear Algebra Diagnostics', date: dateDaysAgo(13), start_time: isoDaysOffset(-13, 9, 0), end_time: isoDaysOffset(-13, 10, 30), duration_minutes: 75, total_marks: 100, batch_id: 'batch-1', is_ai_generated: false, batches: { name: 'JEE 2027 - Batch A' }, questions: [{ id: 1 }, { id: 2 }] },
  { id: 'test-5', title: 'Thermodynamics & Enthalpy Sprint Exam', date: dateDaysAgo(17), start_time: isoDaysOffset(-17, 14, 0), end_time: isoDaysOffset(-17, 16, 0), duration_minutes: 90, total_marks: 100, batch_id: 'batch-9', is_ai_generated: true, batches: { name: 'Physical & Inorganic Mastery' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }] },
  { id: 'test-6', title: 'Gauss Law & Capacitance Cumulative Mock', date: dateDaysAgo(21), start_time: isoDaysOffset(-21, 9, 0), end_time: isoDaysOffset(-21, 11, 0), duration_minutes: 90, total_marks: 100, batch_id: 'batch-2', is_ai_generated: false, batches: { name: 'JEE 2027 - Batch B' }, questions: [{ id: 1 }, { id: 2 }, { id: 3 }] },
]

export const FALLBACK_STUDENT_RESULTS = [
  { id: 'res-1', marks: 94, rank: 2, violation_count: 0, tests: { id: 'test-1', title: 'Complex Numbers — De Moivre & Roots', total_marks: 100, date: dateDaysAgo(3), batches: { name: 'JEE 2027 - Batch A' } } },
  { id: 'res-2', marks: 88, rank: 4, violation_count: 0, tests: { id: 'test-2', title: 'Electromagnetic Induction & Lenz Law', total_marks: 100, date: dateDaysAgo(6), batches: { name: 'JEE 2027 - Batch B' } } },
  { id: 'res-3', marks: 72, rank: 3, violation_count: 0, tests: { id: 'test-3', title: 'Chemical Coordination & Endocrine Hormones', total_marks: 75, date: dateDaysAgo(9), batches: { name: 'NEET 2026 - Batch C' } } },
  { id: 'res-4', marks: 85, rank: 5, violation_count: 1, tests: { id: 'test-4', title: 'Matrices & Linear Algebra Diagnostics', total_marks: 100, date: dateDaysAgo(13), batches: { name: 'JEE 2027 - Batch A' } } },
  { id: 'res-5', marks: 91, rank: 2, violation_count: 0, tests: { id: 'test-5', title: 'Thermodynamics & Enthalpy Sprint Exam', total_marks: 100, date: dateDaysAgo(17), batches: { name: 'Physical & Inorganic Mastery' } } },
  { id: 'res-6', marks: 83, rank: 6, violation_count: 0, tests: { id: 'test-6', title: 'Gauss Law & Capacitance Cumulative Mock', total_marks: 100, date: dateDaysAgo(21), batches: { name: 'JEE 2027 - Batch B' } } },
  { id: 'res-7', marks: 96, rank: 1, violation_count: 0, tests: { id: 'test-7', title: 'Calculus — Continuity & Differentiability', total_marks: 100, date: dateDaysAgo(25), batches: { name: 'JEE Advanced Rankers Club' } } },
  { id: 'res-8', marks: 79, rank: 7, violation_count: 0, tests: { id: 'test-8', title: 'GOC — Inductive & Resonance Effects Drill', total_marks: 100, date: dateDaysAgo(29), batches: { name: 'Organic Chemistry Sprint 2026' } } },
]

export const FALLBACK_LEADERBOARD = [
  { student_id: 'stu-102', name: 'Diya Patel', email: 'diya.patel@gmail.com', totalMarks: 98, totalPossible: 100, percentage: '98.0', rank: 1 },
  { student_id: 'stu-110', name: 'Ishika Sengupta', email: 'ishika.sengupta@gmail.com', totalMarks: 96, totalPossible: 100, percentage: '96.0', rank: 2 },
  { student_id: 'stu-101', name: 'Aarav Sharma', email: 'aarav.sharma@gmail.com', totalMarks: 94, totalPossible: 100, percentage: '94.0', rank: 3 },
  { student_id: 'stu-104', name: 'Ananya Iyer', email: 'ananya.iyer@gmail.com', totalMarks: 92, totalPossible: 100, percentage: '92.0', rank: 4 },
  { student_id: 'stu-111', name: 'Pranav Kulkarni', email: 'pranav.kulkarni@gmail.com', totalMarks: 91, totalPossible: 100, percentage: '91.0', rank: 5 },
  { student_id: 'stu-105', name: 'Siddharth Rao', email: 'siddharth.rao@gmail.com', totalMarks: 89, totalPossible: 100, percentage: '89.0', rank: 6 },
  { student_id: 'stu-119', name: 'Karthikeya Reddy', email: 'karthik.reddy@gmail.com', totalMarks: 88, totalPossible: 100, percentage: '88.0', rank: 7 },
  { student_id: 'stu-103', name: 'Rohan Verma', email: 'rohan.verma@outlook.com', totalMarks: 86, totalPossible: 100, percentage: '86.0', rank: 8 },
  { student_id: 'stu-112', name: 'Meenakshi Nair', email: 'meenakshi.nair@gmail.com', totalMarks: 85, totalPossible: 100, percentage: '85.0', rank: 9 },
  { student_id: 'stu-120', name: 'Aditi Krishnan', email: 'aditi.krishnan@gmail.com', totalMarks: 83, totalPossible: 100, percentage: '83.0', rank: 10 },
  { student_id: 'stu-109', name: 'Vivaan Malhotra', email: 'vivaan.malhotra@gmail.com', totalMarks: 81, totalPossible: 100, percentage: '81.0', rank: 11 },
  { student_id: 'stu-113', name: 'Arjun Subramanian', email: 'arjun.subramanian@gmail.com', totalMarks: 79, totalPossible: 100, percentage: '79.0', rank: 12 },
  { student_id: 'stu-106', name: 'Kavya Deshmukh', email: 'kavya.deshmukh@gmail.com', totalMarks: 78, totalPossible: 100, percentage: '78.0', rank: 13 },
  { student_id: 'stu-114', name: 'Riya Chatterjee', email: 'riya.chatterjee@gmail.com', totalMarks: 75, totalPossible: 100, percentage: '75.0', rank: 14 },
  { student_id: 'stu-107', name: 'Kabir Mehta', email: 'kabir.mehta@yahoo.com', totalMarks: 72, totalPossible: 100, percentage: '72.0', rank: 15 },
]
