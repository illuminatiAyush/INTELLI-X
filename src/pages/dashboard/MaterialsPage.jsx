import { useState, useEffect, useRef } from 'react'
import { Upload, FileText, Trash2, Download, Search, BookOpen } from 'lucide-react'
import toast from 'react-hot-toast'
import { getMaterials, uploadMaterial, deleteMaterial } from '../../services/materialService'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabase'
import { useAppQuery } from '../../hooks/useAppQuery'
import { FALLBACK_MATERIALS, FALLBACK_BATCHES, mergeWithMock } from '../../demo/dashboardMockData'
import { isValidUuid } from '../../utils/uuid'

const MaterialsPage = () => {
  const { user, role } = useAuth()
  const fallbackBatches = FALLBACK_BATCHES.map((b) => ({ id: b.id, name: b.name }))
  const { data: initialData, loading: initialLoading, refetch: refetchInitial } = useAppQuery(`materials-init-${role}-${user?.id}`, async () => {
    if (!user) return { batches: fallbackBatches, materials: FALLBACK_MATERIALS }

    let batchData = []
    if (role === 'student') {
      const { data: enrolledBatches } = await supabase.from('batch_students').select('batch_id').eq('student_id', user.id)
      if (enrolledBatches && enrolledBatches.length > 0) {
        const batchIds = enrolledBatches.map(eb => eb.batch_id)
        const { data } = await supabase.from('batches').select('id, name').in('id', batchIds).order('name')
        batchData = data || []
      }
    } else {
      let query = supabase.from('batches').select('id, name').order('name')
      if (role === 'teacher') query = query.eq('teacher_id', user.id)
      const { data } = await query
      batchData = data || []
    }

    let mats = []
    if (role === 'student') {
      if (batchData.length > 0) {
        const batchIds = batchData.map(b => b.id)
        mats = await getMaterials(batchIds)
      }
    } else {
      mats = await getMaterials(undefined)
    }

    return {
      batches: mergeWithMock(batchData, fallbackBatches, (b) => b.name, 8),
      materials: mergeWithMock(mats, FALLBACK_MATERIALS, (m) => m.id || m.title, 12),
    }
  }, { enabled: !!user })

  useEffect(() => {
    if (initialData?.materials) {
      setMaterials(initialData.materials)
    }
    if (initialData?.batches) {
      setBatches(initialData.batches)
    }
  }, [initialData])

  const [batches, setBatches] = useState(initialData?.batches || fallbackBatches)
  const [materials, setMaterials] = useState(initialData?.materials || FALLBACK_MATERIALS)
  const [loading, setLoading] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState('')
  const [search, setSearch] = useState('')
  const [title, setTitle] = useState('')
  const [uploadBatch, setUploadBatch] = useState('')
  const [uploading, setUploading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const fileRef = useRef(null)
  const canUpload = role !== 'student'

  const isInitialLoading = initialLoading && !initialData

  const fetchData = async () => {
    setLoading(true)
    try {
      const mats = await getMaterials(selectedBatch || undefined)
      const mockFiltered = selectedBatch
        ? FALLBACK_MATERIALS.filter((m) => m.batch_id === selectedBatch)
        : FALLBACK_MATERIALS
      setMaterials(mergeWithMock(mats, mockFiltered, (m) => m.id || m.title, 4))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (selectedBatch) fetchData()
    else if (initialData?.materials) setMaterials(initialData.materials)
    else setMaterials(FALLBACK_MATERIALS)
  }, [selectedBatch])

  const handleUpload = async () => {
    const file = selectedFile || fileRef.current?.files?.[0]
    if (!file || !title.trim() || !uploadBatch) {
      alert('Please fill in title, select a batch, and choose a file.')
      return
    }
    if (!isValidUuid(uploadBatch)) {
      toast.error('Please pick a live batch created in Batches tab to upload files.')
      return
    }
    setUploading(true)
    try {
      await uploadMaterial(file, uploadBatch, title, user.id)
      toast.success(`📚 "${title}" published successfully!`)
      setTitle('')
      setUploadBatch('')
      setSelectedFile(null)
      if (fileRef.current) fileRef.current.value = ''
      refetchInitial()
    } catch (err) {
      console.error(err)
      alert('Upload failed: ' + err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (mat) => {
    if (!confirm(`Delete "${mat.title}"?`)) return
    if (mat.isMock || mat.file_url === '#mock-resource') {
      setMaterials((prev) => prev.filter((item) => item.id !== mat.id))
      toast.success('Sample resource removed.')
      return
    }
    try {
      await deleteMaterial(mat.id, mat.file_url)
      toast.success('Material deleted.')
      fetchData()
    } catch (err) {
      console.error(err)
    }
  }

  const handleOpenResource = (mat, e) => {
    if (mat.isMock || !mat.file_url || mat.file_url === '#mock-resource') {
      e.preventDefault()
      toast.success(`Opened preview for "${mat.title}"`, { duration: 2500 })
    }
  }

  const filtered = materials
    .filter((m) => m.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))

  const batchOptions = batches.map((b) => ({ value: b.id, label: b.name }))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-dashboard-text">Resources</h1>
      </div>

      {/* Upload Section */}
      {canUpload && (
        <div className="dashboard-card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-lime-400/15 text-lime-600 dark:text-lime-400 border border-lime-400/25">
              <Upload className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-dashboard-text">Upload Resource</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-dashboard-text-secondary mb-1.5">Title</label>
              <input
                type="text"
                placeholder="Enter document title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="dashboard-input"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-dashboard-text-secondary mb-1.5">Select Batch</label>
              <select
                className="dashboard-input"
                value={uploadBatch}
                onChange={(e) => setUploadBatch(e.target.value)}
                disabled={batchOptions.length === 0}
              >
                <option value="">
                  {batchOptions.length > 0 ? "Target batch" : "No batches available"}
                </option>
                {batchOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-dashboard-text-secondary mb-1.5">File (PDF/DOC)</label>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xlsx"
                onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-dashboard-text-secondary file:mr-4 file:py-2.5 file:px-5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-lime-400/15 file:text-lime-600 dark:file:text-lime-400 hover:file:bg-lime-400/25 file:cursor-pointer transition-all"
              />
              {selectedFile && (
                <p className="text-xs mt-1 text-emerald-500">✓ {selectedFile.name}</p>
              )}
            </div>
            <div className="flex items-end">
              <button
                onClick={handleUpload}
                disabled={uploading || !title.trim() || !uploadBatch || !selectedFile}
                className="dashboard-btn-primary w-full flex items-center justify-center gap-2"
              >
                {uploading ? (
                  <div className="w-5 h-5 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Upload className="w-5 h-5" />
                )}
                {uploading ? 'Uploading...' : 'Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 dashboard-card">
        <div>
          <label className="block text-sm font-medium text-dashboard-text-secondary mb-1.5">Filter by Batch</label>
          <select
            className="dashboard-input"
            value={selectedBatch}
            onChange={(e) => setSelectedBatch(e.target.value)}
          >
            <option value="">All Batches</option>
            {batchOptions.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-dashboard-text-secondary mb-1.5">Quick Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-dashboard-text-muted" />
            <input
              type="text"
              placeholder="Find resources by title..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="dashboard-input pl-10"
            />
          </div>
        </div>
      </div>

      {/* Materials Grid */}
      {isInitialLoading || loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="h-48 bg-dashboard-card rounded-xl border border-dashboard-border animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="dashboard-card text-center py-12">
          <FileText className="w-12 h-12 mx-auto mb-3 text-dashboard-text-muted opacity-40" />
          <p className="text-dashboard-text font-medium">No resources found</p>
          <p className="text-sm text-dashboard-text-muted mt-1">Try adjusting your filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((mat) => (
            <div
              key={mat.id}
              className="dashboard-card group hover:shadow-md transition-shadow"
            >
              <div className="flex items-start gap-3 mb-4">
                <div className="p-3 rounded-xl bg-lime-400/15 text-lime-600 dark:text-lime-400 group-hover:bg-lime-400 group-hover:text-zinc-950 transition-colors">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-dashboard-text truncate">{mat.title}</h3>
                  <p className="text-xs text-dashboard-text-secondary uppercase tracking-wide mt-0.5">
                    {mat.batches?.name || mat.batch_name || 'PUBLIC'}
                  </p>
                </div>
              </div>
              <div className="mb-4 flex-1 space-y-2">
                {(mat.file_type || mat.topic) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {mat.file_type && (
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded border border-dashboard-border bg-dashboard-border-light text-dashboard-text">
                        {mat.file_type}{mat.file_size ? ` · ${mat.file_size}` : ''}
                      </span>
                    )}
                    {mat.topic && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-lime-400/12 text-lime-700 dark:text-lime-400 border border-lime-500/25">
                        <BookOpen className="w-2.5 h-2.5" /> {mat.topic}
                      </span>
                    )}
                  </div>
                )}
                <p className="text-xs text-dashboard-text-muted">
                  Published {mat.profiles?.first_name ? `by ${mat.profiles.first_name} ${mat.profiles.last_name || ''} ` : ''}
                  on {new Date(mat.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              </div>
              <div className="flex items-center gap-2 pt-4 border-t border-dashboard-border">
                <a
                  href={mat.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => handleOpenResource(mat, e)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-dashboard-border-light border border-dashboard-border text-dashboard-text text-xs font-medium hover:bg-dashboard-border transition-colors"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
                {canUpload && (
                  <button
                    onClick={() => handleDelete(mat)}
                    className="p-2 rounded-lg bg-dashboard-border-light text-dashboard-text-secondary hover:bg-rose-500/15 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default MaterialsPage

