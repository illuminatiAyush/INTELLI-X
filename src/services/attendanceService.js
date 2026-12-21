import { supabase } from '../lib/supabase'
import { isValidUuid } from '../utils/uuid'

export const getAttendanceByBatchAndDate = async (batchId, date) => {
  if (!isValidUuid(batchId)) return []
  const { data, error } = await supabase
    .from('attendance')
    .select('*, students(name)')
    .eq('batch_id', batchId)
    .eq('date', date)
  if (error) throw error
  return data
}

export const getAttendanceByStudent = async (studentId) => {
  if (!isValidUuid(studentId)) return []
  const { data, error } = await supabase
    .from('attendance')
    .select('*')
    .eq('student_id', studentId)
    .order('date', { ascending: false })
  if (error) throw error
  return data
}

export const upsertAttendance = async (records) => {
  const validRecords = (records || [])
    .filter((r) => isValidUuid(r.student_id) && isValidUuid(r.batch_id))
    .map((r) => {
      const copy = { ...r }
      if (copy.lecture_id && !isValidUuid(copy.lecture_id)) delete copy.lecture_id
      return copy
    })
  if (validRecords.length === 0) return records
  const { data, error } = await supabase
    .from('attendance')
    .upsert(validRecords, { onConflict: 'student_id,batch_id,date' })
    .select()
  if (error) throw error
  return data
}

export const getStudentAttendanceForBatch = async (studentId, batchId) => {
  if (!isValidUuid(studentId) || !isValidUuid(batchId)) return []
  const { data, error } = await supabase
    .from('attendance')
    .select('date, status')
    .eq('student_id', studentId)
    .eq('batch_id', batchId)
    .order('date', { ascending: false })
  if (error) throw error
  return data || []
}

export const getAttendanceStats = async (batchId) => {
  if (!isValidUuid(batchId)) return { total: 0, present: 0, absent: 0, rate: 0 }
  const { data, error } = await supabase
    .from('attendance')
    .select('status')
    .eq('batch_id', batchId)
  if (error) throw error
  const total = data.length
  const present = data.filter((r) => r.status === 'present').length
  return { total, present, absent: total - present, rate: total ? ((present / total) * 100).toFixed(1) : 0 }
}

export const getAttendanceByLecture = async (lectureId) => {
  if (!isValidUuid(lectureId)) return []
  const { data, error } = await supabase
    .from('attendance')
    .select('*, students:student_id(name)')
    .eq('lecture_id', lectureId)
  if (error) throw error
  return data
}

export const upsertLectureAttendance = async (records) => {
  const validRecords = (records || []).filter(
    (r) => isValidUuid(r.student_id) && isValidUuid(r.batch_id) && (!r.lecture_id || isValidUuid(r.lecture_id))
  )
  if (validRecords.length === 0) return records
  const { data, error } = await supabase
    .from('attendance')
    .upsert(validRecords, { onConflict: 'student_id,batch_id,date' })
    .select()
  if (error) throw error
  return data
}
