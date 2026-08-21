import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import ExportButton from '../components/ExportButton.tsx'
import ListPagination from '../components/ListPagination.tsx'
import { exportCsv } from '../lib/csvExport.ts'
import {
  createSample,
  performSampleAction,
  useSamples,
  type SampleAction,
  type SampleRecord,
  type SampleWorkflowStage,
  type SnapshotWindow,
} from '../lib/sampleStore.ts'
import './SampleManagementPage.css'

const stageLabels: Record<SampleWorkflowStage, string> = {
  registered: '待收货',
  in_transit: '待收货',
  delivery_issue: '物流异常',
  received: '待发布',
  video_published: '待检查出单',
  bd_follow_up: '待检查出单',
  archive_review: '待入库确认',
  archived: '已入达人库',
  closed: '本次合作结束',
  cancelled: '已取消',
}

const windowLabels: Record<SnapshotWindow, string> = {
  '7d': '近 7 天',
  '30d': '近 30 天',
  custom: '自定义周期',
}

const today = () => new Date().toISOString().slice(0, 10)
const recordsPerPage = 50

type ViewStage = 'all' | 'waiting_receipt' | 'waiting_publish' | 'waiting_performance' | 'archive_review' | 'archived'

const stages: Array<{ value: ViewStage; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'waiting_receipt', label: '待收货' },
  { value: 'waiting_publish', label: '待发布' },
  { value: 'waiting_performance', label: '待检查出单' },
  { value: 'archive_review', label: '待入库确认' },
  { value: 'archived', label: '已入达人库' },
]

type SampleFormState = {
  creatorUsername: string
  creatorName: string
  creatorAvatarUrl: string
  store: 'CRDC' | 'FINE' | 'NORA'
  product: string
  contactBdName: string
  registeredAt: string
  notes: string
}

const emptySampleForm: SampleFormState = {
  creatorUsername: '',
  creatorName: '',
  creatorAvatarUrl: '',
  store: 'FINE',
  product: '',
  contactBdName: '',
  registeredAt: today(),
  notes: '',
}

type ActionDialog =
  | { sample: SampleRecord; action: Exclude<SampleAction['action'], 'record_snapshot'> }
  | null

function formatCurrency(value: number | null) {
  return value === null
    ? '—'
    : new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      }).format(value)
}

function formatDate(value: string | null) {
  return value?.slice(0, 10) ?? '—'
}

function matchesViewStage(sample: SampleRecord, stage: ViewStage) {
  if (stage === 'all') return true
  if (stage === 'waiting_receipt') return ['registered', 'in_transit', 'delivery_issue'].includes(sample.workflowStage)
  if (stage === 'waiting_publish') return sample.workflowStage === 'received'
  if (stage === 'waiting_performance') return ['video_published', 'bd_follow_up'].includes(sample.workflowStage)
  return sample.workflowStage === stage
}

function SampleManagementPage() {
  const samples = useSamples()
  const [stage, setStage] = useState<ViewStage>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const listRef = useRef<HTMLElement | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [sampleForm, setSampleForm] = useState<SampleFormState>(emptySampleForm)
  const [actionDialog, setActionDialog] = useState<ActionDialog>(null)
  const [snapshotSample, setSnapshotSample] = useState<SampleRecord | null>(null)
  const [actionDate, setActionDate] = useState(today())
  const [videoCount, setVideoCount] = useState('1')
  const [creatorLevel, setCreatorLevel] = useState<'S' | 'A' | 'B' | 'C'>('B')
  const [actionNote, setActionNote] = useState('')
  const [snapshotWindow, setSnapshotWindow] = useState<SnapshotWindow>('7d')
  const [orderCount, setOrderCount] = useState('')
  const [gmv, setGmv] = useState('')
  const [periodStart, setPeriodStart] = useState('')
  const [periodEnd, setPeriodEnd] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const visibleSamples = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()

    return samples.filter((sample) => {
      const matchesStage = matchesViewStage(sample, stage)
      const matchesQuery =
        normalizedQuery.length === 0 ||
        [
          sample.creatorName,
          sample.creatorUsername,
          sample.product,
          sample.contactBdName,
          sample.store,
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(normalizedQuery)

      return matchesStage && matchesQuery
    })
  }, [query, samples, stage])

  const countForStage = (value: ViewStage) =>
    samples.filter((sample) => matchesViewStage(sample, value)).length

  const totalPages = Math.max(1, Math.ceil(visibleSamples.length / recordsPerPage))
  const currentPage = Math.min(page, totalPages)
  const firstRecordIndex = (currentPage - 1) * recordsPerPage
  const paginatedSamples = visibleSamples.slice(
    firstRecordIndex,
    firstRecordIndex + recordsPerPage,
  )

  useEffect(() => {
    setPage(1)
  }, [query, stage])

  const changePage = (nextPage: number) => {
    setPage(nextPage)
    window.requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const resetSampleForm = () => {
    setSampleForm({ ...emptySampleForm, registeredAt: today() })
    setError('')
  }

  const openSampleForm = () => {
    resetSampleForm()
    setFormOpen(true)
  }

  const submitSample = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsSaving(true)

    try {
      await createSample({
        creatorUsername: sampleForm.creatorUsername,
        creatorName: sampleForm.creatorName || undefined,
        creatorAvatarUrl: sampleForm.creatorAvatarUrl || undefined,
        store: sampleForm.store,
        product: sampleForm.product,
        contactBdName: sampleForm.contactBdName,
        registeredAt: sampleForm.registeredAt,
        notes: sampleForm.notes || undefined,
      })
      setFormOpen(false)
      resetSampleForm()
    } catch {
      setError('暂时无法登记合作，请检查信息后重试。')
    } finally {
      setIsSaving(false)
    }
  }

  const openAction = (
    sample: SampleRecord,
    action: Exclude<SampleAction['action'], 'record_snapshot'>,
  ) => {
    setActionDialog({ sample, action })
    setActionDate(today())
    setVideoCount('1')
    setCreatorLevel('B')
    setActionNote('')
    setError('')
  }

  const submitAction = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!actionDialog) return

    setError('')
    setIsSaving(true)

    try {
      const action =
        actionDialog.action === 'mark_video_published'
          ? {
              action: 'mark_video_published' as const,
              date: actionDate,
              videoCount: Number(videoCount),
            }
          : actionDialog.action === 'approve_archive'
            ? { action: 'approve_archive' as const, date: actionDate, level: creatorLevel }
            : { action: actionDialog.action, date: actionDate, note: actionNote || undefined }
      await performSampleAction(actionDialog.sample.id, action)
      setActionDialog(null)
    } catch {
      setError('状态更新失败，请确认当前流程阶段后重试。')
    } finally {
      setIsSaving(false)
    }
  }

  const openSnapshot = (sample: SampleRecord) => {
    setSnapshotSample(sample)
    setActionDate(today())
    setSnapshotWindow('7d')
    setOrderCount('')
    setGmv('')
    setPeriodStart('')
    setPeriodEnd('')
    setError('')
  }

  const submitSnapshot = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!snapshotSample) return

    setError('')
    setIsSaving(true)

    try {
      await performSampleAction(snapshotSample.id, {
        action: 'record_snapshot',
        date: actionDate,
        windowType: snapshotWindow,
        orderCount: Number(orderCount),
        gmv: Number(gmv),
        periodStart: snapshotWindow === 'custom' ? periodStart : undefined,
        periodEnd: snapshotWindow === 'custom' ? periodEnd : undefined,
      })
      setSnapshotSample(null)
    } catch {
      setError('业绩核验保存失败，请检查订单数、GMV 与统计周期。')
    } finally {
      setIsSaving(false)
    }
  }

  const actionButton = (sample: SampleRecord) => {
    switch (sample.workflowStage) {
      case 'registered':
      case 'in_transit':
        return <div className="sample-card__review-actions"><button onClick={() => openAction(sample, 'mark_received')}>助理：确认收货</button><button onClick={() => openAction(sample, 'mark_delivery_issue')}>标记物流异常</button></div>
      case 'delivery_issue':
        return <div className="sample-card__review-actions"><button onClick={() => openAction(sample, 'resend_sample')}>负责人：重新寄样</button><button onClick={() => openAction(sample, 'mark_received')}>助理：确认收货</button><button onClick={() => openAction(sample, 'close_collaboration')}>本次合作结束</button></div>
      case 'received':
        return <button onClick={() => openAction(sample, 'mark_video_published')}>助理：登记视频</button>
      case 'video_published':
        return <button onClick={() => openSnapshot(sample)}>助理：核验出单</button>
      case 'archive_review':
        return <div className="sample-card__review-actions"><button onClick={() => openAction(sample, 'approve_archive')}>负责人：确认入库</button><button onClick={() => openAction(sample, 'close_collaboration')}>本次合作结束</button></div>
      default:
        return null
    }
  }

  return (
    <main className="sample-page">
      <section className="sample-shell">
        <header className="sample-header">
          <div className="sample-heading">
            <p>Loom · Collaboration Center</p>
            <h1>合作管理</h1>
            <span>一次寄样即一次合作，助理推进关键节点，BD 完成沟通动作。</span>
          </div>
          <div className="sample-tools">
            <label className="sample-search">
              <span>搜索合作</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="达人、产品、店铺或对接 BD"
              />
            </label>
            <button className="sample-add" type="button" onClick={openSampleForm}>
              ＋ 登记合作
            </button>
          </div>
        </header>

        <nav className="sample-stage-nav" aria-label="合作流程筛选">
          {stages.map((item) => (
            <button
              type="button"
              className={stage === item.value ? 'is-active' : ''}
              onClick={() => setStage(item.value)}
              key={item.value}
            >
              <span>{item.label}</span>
              <small>{countForStage(item.value)}</small>
            </button>
          ))}
        </nav>

        <section className="sample-list-section" ref={listRef}>
          <div className="sample-list-heading">
            <div>
              <p>Collaboration queue</p>
              <h2>合作推进</h2>
            </div>
            <div className="sample-list-heading__meta">
              <span>{visibleSamples.length} 条合作记录</span>
              <ExportButton
                disabled={visibleSamples.length === 0}
                onExport={() =>
                  exportCsv('Loom_合作管理', visibleSamples, [
                    { header: '达人账号', value: (sample) => sample.creatorUsername },
                    { header: '达人昵称', value: (sample) => sample.creatorName },
                    { header: '合作次数', value: (sample) => sample.collaborationNumber },
                    { header: '达人主页', value: (sample) => sample.creatorProfileUrl },
                    { header: '类目', value: (sample) => sample.creatorCategory },
                    { header: '店铺', value: (sample) => sample.store },
                    { header: '产品', value: (sample) => sample.product },
                    { header: '对接 BD', value: (sample) => sample.contactBdName },
                    { header: '登记日期', value: (sample) => formatDate(sample.registeredAt) },
                    { header: '发货日期', value: (sample) => formatDate(sample.shippedAt) },
                    { header: '收货日期', value: (sample) => formatDate(sample.receivedAt) },
                    { header: '视频发布日期', value: (sample) => formatDate(sample.videoPublishedAt) },
                    { header: '视频数量', value: (sample) => sample.videoCount },
                    { header: '当前状态', value: (sample) => stageLabels[sample.workflowStage] },
                    { header: '订单数', value: (sample) => sample.latestOrderCount },
                    { header: 'GMV', value: (sample) => sample.latestGmv },
                    { header: '统计周期', value: (sample) => sample.latestWindowType ? windowLabels[sample.latestWindowType] : '' },
                    { header: '核验日期', value: (sample) => formatDate(sample.latestVerifiedAt) },
                    { header: '备注', value: (sample) => sample.notes },
                    { header: '合作编号', value: (sample) => sample.id },
                    { header: '达人编号', value: (sample) => sample.creatorId },
                  ])
                }
              />
            </div>
          </div>

          <div className="sample-list">
            {paginatedSamples.map((sample) => (
              <article className="sample-card" key={sample.id}>
                <div className="sample-card__identity">
                  {sample.creatorAvatarUrl ? <img className="sample-card__avatar sample-card__avatar--image" src={sample.creatorAvatarUrl} alt="" /> : <div className="sample-card__avatar" aria-hidden="true">{sample.creatorName.slice(0, 1).toLocaleUpperCase()}</div>}
                  <div>
                    <h3>{sample.creatorName}</h3>
                    <span>@{sample.creatorUsername}</span>
                    <small>第 {sample.collaborationNumber} 次合作</small>
                    <small>对接 BD：{sample.contactBdName}</small>
                  </div>
                </div>

                <div className="sample-card__details">
                  <div>
                    <span>样品 / 店铺</span>
                    <strong>{sample.product}</strong>
                    <small>{sample.store}</small>
                  </div>
                  <div>
                    <span>当前阶段</span>
                    <strong className={`sample-stage sample-stage--${sample.workflowStage}`}>
                      {stageLabels[sample.workflowStage]}
                    </strong>
                    <small>登记 {formatDate(sample.registeredAt)}</small>
                  </div>
                  <div>
                    <span>最近核验 GMV</span>
                    <strong>{formatCurrency(sample.latestGmv)}</strong>
                    <small>{sample.latestOrderCount === null ? '尚未核验' : `${sample.latestOrderCount} 单`}</small>
                  </div>
                  <div>
                    <span>统计周期 / 日期</span>
                    <strong>{sample.latestWindowType ? windowLabels[sample.latestWindowType] : '—'}</strong>
                    <small>{formatDate(sample.latestVerifiedAt)}</small>
                  </div>
                </div>

                <div className="sample-card__actions">{actionButton(sample)}</div>
              </article>
            ))}
          </div>

          {visibleSamples.length === 0 && (
            <div className="sample-empty">
               <p>当前没有匹配的合作记录。</p>
               <button type="button" onClick={openSampleForm}>登记第一条合作</button>
            </div>
          )}
          <ListPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onChange={changePage}
            label="合作管理分页"
          />
        </section>
      </section>

      {formOpen && (
        <div className="sample-dialog-backdrop" role="presentation">
          <section className="sample-dialog" role="dialog" aria-modal="true" aria-labelledby="sample-form-title">
            <header>
              <div>
                <p>Sampling record</p>
                <h2 id="sample-form-title">登记合作</h2>
                <span>相同账号会复用现有达人档案，并自动记录为下一次合作。</span>
              </div>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="关闭登记合作">×</button>
            </header>
            <form onSubmit={(event) => void submitSample(event)}>
              <div className="sample-form-grid">
                <label><span>TikTok 达人账号 *</span><input required value={sampleForm.creatorUsername} onChange={(event) => setSampleForm((current) => ({ ...current, creatorUsername: event.target.value }))} placeholder="@creator" /></label>
                <label><span>达人昵称</span><input value={sampleForm.creatorName} onChange={(event) => setSampleForm((current) => ({ ...current, creatorName: event.target.value }))} placeholder="可选，未填则使用账号" /></label>
                <label><span>头像地址</span><input type="url" value={sampleForm.creatorAvatarUrl} onChange={(event) => setSampleForm((current) => ({ ...current, creatorAvatarUrl: event.target.value }))} placeholder="可选，粘贴头像图片地址" /></label>
                <label><span>店铺 *</span><select value={sampleForm.store} onChange={(event) => setSampleForm((current) => ({ ...current, store: event.target.value as SampleFormState['store'] }))}><option value="CRDC">CRDC</option><option value="FINE">FINE</option><option value="NORA">NORA</option></select></label>
                <label><span>样品 / 产品 *</span><input required value={sampleForm.product} onChange={(event) => setSampleForm((current) => ({ ...current, product: event.target.value }))} placeholder="输入产品名称" /></label>
                <label><span>对接 BD *</span><input required value={sampleForm.contactBdName} onChange={(event) => setSampleForm((current) => ({ ...current, contactBdName: event.target.value }))} placeholder="输入对接 BD 姓名" /></label>
                <label><span>登记日期 *</span><input required type="date" value={sampleForm.registeredAt} onChange={(event) => setSampleForm((current) => ({ ...current, registeredAt: event.target.value }))} /></label>
              </div>
              <label className="sample-form-notes"><span>备注</span><textarea rows={3} value={sampleForm.notes} onChange={(event) => setSampleForm((current) => ({ ...current, notes: event.target.value }))} placeholder="可记录样品规格、特殊约定等" /></label>
              {error && <p className="sample-form-error" role="alert">{error}</p>}
               <footer><button type="button" onClick={() => setFormOpen(false)}>取消</button><button type="submit" disabled={isSaving}>{isSaving ? '保存中…' : '登记合作'}</button></footer>
            </form>
          </section>
        </div>
      )}

      {actionDialog && (
        <div className="sample-dialog-backdrop" role="presentation">
          <section className="sample-dialog sample-dialog--compact" role="dialog" aria-modal="true">
             <header><div><p>Workflow update</p><h2>{actionDialog.action === 'mark_received' ? '确认达人收货' : actionDialog.action === 'mark_delivery_issue' ? '标记物流异常' : actionDialog.action === 'resend_sample' ? '登记重新寄样' : actionDialog.action === 'mark_video_published' ? '登记视频发布' : actionDialog.action === 'close_collaboration' ? '结束本次合作' : '确认进入达人库'}</h2></div><button type="button" onClick={() => setActionDialog(null)} aria-label="关闭">×</button></header>
            <form onSubmit={(event) => void submitAction(event)}>
              <label><span>日期 *</span><input required type="date" value={actionDate} onChange={(event) => setActionDate(event.target.value)} /></label>
               {actionDialog.action === 'mark_video_published' && <label><span>视频数量</span><input min="0" type="number" value={videoCount} onChange={(event) => setVideoCount(event.target.value)} /></label>}
               {actionDialog.action === 'approve_archive' && <label><span>达人等级 *</span><select value={creatorLevel} onChange={(event) => setCreatorLevel(event.target.value as 'S' | 'A' | 'B' | 'C')}><option value="S">S 级</option><option value="A">A 级</option><option value="B">B 级</option><option value="C">C 级</option></select></label>}
               {['mark_delivery_issue', 'resend_sample', 'close_collaboration'].includes(actionDialog.action) && <label><span>{actionDialog.action === 'mark_delivery_issue' ? '异常情况' : '备注'}</span><textarea rows={3} value={actionNote} onChange={(event) => setActionNote(event.target.value)} placeholder={actionDialog.action === 'mark_delivery_issue' ? '例如：物流停滞、丢件、地址异常' : '可选，记录本次处理说明'} /></label>}
              {error && <p className="sample-form-error" role="alert">{error}</p>}
              <footer><button type="button" onClick={() => setActionDialog(null)}>取消</button><button type="submit" disabled={isSaving}>{isSaving ? '保存中…' : '确认'}</button></footer>
            </form>
          </section>
        </div>
      )}

      {snapshotSample && (
        <div className="sample-dialog-backdrop" role="presentation">
          <section className="sample-dialog sample-dialog--compact" role="dialog" aria-modal="true">
            <header><div><p>TikTok Shop check</p><h2>登记业绩核验</h2><span>每次核验保存为独立快照，不与旧周期累加。</span></div><button type="button" onClick={() => setSnapshotSample(null)} aria-label="关闭">×</button></header>
            <form onSubmit={(event) => void submitSnapshot(event)}>
              <div className="sample-form-grid"><label><span>核验日期 *</span><input required type="date" value={actionDate} onChange={(event) => setActionDate(event.target.value)} /></label><label><span>统计周期 *</span><select value={snapshotWindow} onChange={(event) => setSnapshotWindow(event.target.value as SnapshotWindow)}><option value="7d">近 7 天</option><option value="30d">近 30 天</option><option value="custom">自定义周期</option></select></label><label><span>订单数 *</span><input required min="0" type="number" value={orderCount} onChange={(event) => setOrderCount(event.target.value)} /></label><label><span>GMV (USD) *</span><input required min="0" step="0.01" type="number" value={gmv} onChange={(event) => setGmv(event.target.value)} /></label>{snapshotWindow === 'custom' && <><label><span>开始日期 *</span><input required type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></label><label><span>结束日期 *</span><input required type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></label></>}</div>
              {error && <p className="sample-form-error" role="alert">{error}</p>}
              <footer><button type="button" onClick={() => setSnapshotSample(null)}>取消</button><button type="submit" disabled={isSaving}>{isSaving ? '保存中…' : '保存核验'}</button></footer>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default SampleManagementPage
