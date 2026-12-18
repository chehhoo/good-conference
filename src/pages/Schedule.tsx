import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Loader2, MapPin, User, Users, X, Clock, Star } from 'lucide-react'
import { scheduleApi, linkedSpeakerIds, type CampSession, type EventProgram } from '../api/client'
import { useAuth } from '../auth-context'
import { useLang } from '../lang-context'
import SpeakerSheet from '../components/SpeakerSheet'
import { ApiErrorCard } from '../components/ApiErrorCard'
import { usePageTitle } from '../hooks/usePageTitle'

type ViewMode = 'all' | 'mine'

const GOING_TYPES = new Set(['WORKSHOP', 'GENERAL', 'PLENARY', 'WORSHIP'])

const TYPE_COLOR: Record<string, string> = {
  PLENARY:  'var(--accent)',
  WORSHIP:  'var(--gold)',
  WORKSHOP: '#63B3ED',
  GENERAL:  'var(--green)',
  OTHER:    'var(--border2)',
}

const TYPE_LABEL_ZH: Record<string, string> = {
  PLENARY:  '全體大會',
  WORSHIP:  '敬拜',
  WORKSHOP: '工作坊',
  GENERAL:  '分組',
  OTHER:    '',
}
const TYPE_LABEL_EN: Record<string, string> = {
  PLENARY:  'Plenary',
  WORSHIP:  'Worship',
  WORKSHOP: 'Workshop',
  GENERAL:  'Session',
  OTHER:    '',
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false })
}

function fmtDayDate(iso: string) {
  return new Date(iso).toLocaleDateString('zh-TW', { month: 'short', day: 'numeric', weekday: 'short' })
}

interface RowProps {
  session: CampSession
  onSignup: (id: number) => void
  onUnsignup: (id: number) => void
  onSelect: (s: CampSession) => void
  loading: boolean
  isLast: boolean
  allSessions: CampSession[]
}

function overlaps(a: CampSession, b: CampSession) {
  return a.id !== b.id &&
    new Date(a.startTime) < new Date(b.endTime) &&
    new Date(a.endTime) > new Date(b.startTime)
}

export function SessionDetailSheet({ session: s, onClose, onSignup, onUnsignup, loading, allSessions, initialRating, initialComment, onRated }: {
  session: CampSession
  onClose: () => void
  onSignup: (id: number) => void
  onUnsignup: (id: number) => void
  loading: boolean
  allSessions: CampSession[]
  initialRating?: number
  initialComment?: string
  onRated?: (rating: number | null, comment?: string) => void
}) {
  const [speakerOpen, setSpeakerOpen] = useState(false)
  const [ratingHovered, setRatingHovered] = useState(0)
  const [ratingChosen, setRatingChosen] = useState(initialRating ?? 0)
  const [comment, setComment] = useState(initialComment ?? '')
  const [ratingError, setRatingError] = useState<string | null>(null)
  const [ratingSuccess, setRatingSuccess] = useState(false)
  const { t, primary, secondary } = useLang()

  const rateMutation = useMutation({
    mutationFn: ({ rating, comment }: { rating: number; comment: string }) =>
      scheduleApi.rate(s.id, rating, comment),
    onSuccess: (_, { rating, comment }) => {
      setRatingChosen(rating)
      setRatingSuccess(true)
      onRated?.(rating, comment)
      setTimeout(() => setRatingSuccess(false), 1500)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setRatingError(msg ?? t('提交失敗，請再試', 'Submit failed, please retry'))
    },
  })

  const unrateMutation = useMutation({
    mutationFn: () => scheduleApi.unrate(s.id),
    onSuccess: () => {
      setRatingChosen(0)
      setComment('')
      onRated?.(null)
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setRatingError(msg ?? t('提交失敗，請再試', 'Submit failed, please retry'))
    },
  })

  const ratingLabels: Record<number, [string, string]> = {
    1: ['很差', 'Poor'], 2: ['普通', 'Fair'], 3: ['還好', 'Good'], 4: ['很好', 'Great'], 5: ['非常好！', 'Excellent!'],
  }
  const ratingDisplay = ratingHovered || ratingChosen
  const ratingPending = rateMutation.isPending || unrateMutation.isPending
  const canGo = GOING_TYPES.has(s.sessionType)
  const atCapacity = s.capacity != null && s.signupCount >= s.capacity
  const typeColor = TYPE_COLOR[s.sessionType] ?? 'var(--text-dim)'
  const pct = s.capacity ? Math.min(100, Math.round((s.signupCount / s.capacity) * 100)) : null
  const speakerIds = linkedSpeakerIds(s)

  const conflictingSessions = !s.signedUp
    ? allSessions.filter(other => other.signedUp && overlaps(s, other))
    : []

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-[60]" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose} />

      {/* Sheet */}
      <div
        className="fixed bottom-0 left-0 right-0 z-[70] rounded-t-3xl max-h-[85vh] overflow-y-auto"
        style={{ background: 'var(--surface)', boxShadow: '0 -4px 40px rgba(0,0,0,0.4)' }}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: 'var(--border2)' }} />
        </div>

        <div className="px-5 pb-24 pt-2">
          {/* Close */}
          <div className="flex justify-end mb-2">
            <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-full" style={{ background: 'var(--surface2)', color: 'var(--text-dim)' }}>
              <X size={16} />
            </button>
          </div>

          {/* Type badge */}
          {(TYPE_LABEL_ZH[s.sessionType] || TYPE_LABEL_EN[s.sessionType]) && (
            <span className="text-[10px] font-bold tracking-wide px-2 py-0.5 rounded"
              style={{ background: `color-mix(in srgb, ${typeColor} 18%, transparent)`, color: typeColor }}>
              {t(TYPE_LABEL_ZH[s.sessionType] ?? '', TYPE_LABEL_EN[s.sessionType] ?? '')}
            </span>
          )}

          {/* Title */}
          <h2 className="text-xl font-black mt-2 leading-snug" style={{ color: 'var(--text)' }}>{primary(s.title, s.titleEng)}</h2>
          {secondary(s.title, s.titleEng) && <p className="text-sm mt-0.5" style={{ color: 'var(--text-dim)' }}>{secondary(s.title, s.titleEng)}</p>}

          {/* Time */}
          <div className="flex items-center gap-2 mt-4">
            <Clock size={13} style={{ color: 'var(--text-dim)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text-mid)' }}>
              {fmtTime(s.startTime)} – {fmtTime(s.endTime)}
            </span>
          </div>

          {/* Speaker */}
          {(s.speaker || s.speakerEng) && (
            speakerIds.length > 0 ? (
              <button
                onClick={() => setSpeakerOpen(true)}
                className="flex items-start gap-2 mt-2 hover:opacity-75 text-left w-full"
              >
                <User size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--text-dim)' }} />
                <div>
                  {primary(s.speaker, s.speakerEng) && <p className="text-sm font-semibold underline underline-offset-2" style={{ color: 'var(--text)' }}>{primary(s.speaker, s.speakerEng)}</p>}
                  {secondary(s.speaker, s.speakerEng) && <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{secondary(s.speaker, s.speakerEng)}</p>}
                </div>
              </button>
            ) : (
              <div className="flex items-start gap-2 mt-2">
                <User size={13} className="mt-0.5 shrink-0" style={{ color: 'var(--text-dim)' }} />
                <div>
                  {primary(s.speaker, s.speakerEng) && <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>{primary(s.speaker, s.speakerEng)}</p>}
                  {secondary(s.speaker, s.speakerEng) && <p className="text-xs" style={{ color: 'var(--text-dim)' }}>{secondary(s.speaker, s.speakerEng)}</p>}
                </div>
              </div>
            )
          )}
          {speakerOpen && (
            <SpeakerSheet
              speakerIds={speakerIds}
              fallbackName={[s.speaker, s.speakerEng].filter(Boolean).join(' · ')}
              onClose={() => setSpeakerOpen(false)}
            />
          )}

          {/* Location */}
          {s.location && (
            <Link
              to={`/map?room=${encodeURIComponent(s.location)}`}
              className="flex items-center gap-2 mt-2 w-fit"
              style={{ color: 'var(--accent)', textDecoration: 'none' }}
            >
              <MapPin size={13} style={{ flexShrink: 0 }} />
              <span className="text-sm font-semibold hover:underline">{s.location}</span>
            </Link>
          )}

          {/* Capacity */}
          {s.capacity != null && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--text-dim)' }}>
                <span className="flex items-center gap-1"><Users size={11} />{s.signupCount} / {s.capacity} 人</span>
                {atCapacity && <span style={{ color: 'var(--accent)' }} className="font-semibold">額滿</span>}
                {s.sessionType === 'WORKSHOP' && !atCapacity && (pct ?? 0) >= 80 && (
                  <span style={{ color: 'var(--amber)' }} className="font-semibold">剩 {s.capacity! - s.signupCount} 位</span>
                )}
                {s.sessionType !== 'WORKSHOP' && (pct ?? 0) >= 75 && !atCapacity && <span style={{ color: 'var(--amber)' }} className="font-semibold">剩餘少量</span>}
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border)' }}>
                <div className="h-full rounded-full" style={{
                  width: `${pct ?? 0}%`,
                  background: (pct ?? 0) >= 100 ? 'var(--accent)' : (pct ?? 0) >= 75 ? 'var(--amber)' : 'var(--green)'
                }} />
              </div>
            </div>
          )}

          {/* Description */}
          {(s.description || s.descriptionEng) && (
            <div className="mt-4 p-3 rounded-2xl" style={{ background: 'var(--surface2)' }}>
              <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-mid)' }}>{primary(s.description, s.descriptionEng)}</p>
              {secondary(s.description, s.descriptionEng) && (
                <p className="text-xs leading-relaxed whitespace-pre-line mt-2 pt-2 border-t" style={{ color: 'var(--text-dim)', borderColor: 'var(--border)' }}>{secondary(s.description, s.descriptionEng)}</p>
              )}
            </div>
          )}

          {/* Conflict warning */}
          {conflictingSessions.length > 0 && (
            <div className="mt-4 p-3 rounded-2xl" style={{ background: 'color-mix(in srgb, var(--amber) 15%, transparent)', border: '1px solid var(--amber)' }}>
              <p className="text-xs font-bold mb-1" style={{ color: 'var(--amber)' }}>⚠️ 時間衝突 · Schedule Conflict</p>
              {conflictingSessions.map(c => (
                <p key={c.id} className="text-xs" style={{ color: 'var(--text-mid)' }}>
                  與「{c.title}」時間重疊 ({fmtTime(c.startTime)}–{fmtTime(c.endTime)})
                </p>
              ))}
            </div>
          )}

          {/* Star Rating */}
          <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            {/* Label + stars inline */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--text-dim)' }}>
                {t('評分', 'Rate')}
              </span>
              <div className="flex items-center gap-1.5">
                {[1,2,3,4,5].map(i => (
                  <button
                    key={i}
                    onMouseEnter={() => setRatingHovered(i)}
                    onMouseLeave={() => setRatingHovered(0)}
                    onClick={() => { setRatingChosen(i); setRatingError(null) }}
                    disabled={ratingPending}
                    aria-label={`${i} star`}
                    className="active:scale-90 disabled:opacity-50"
                    style={{ transform: ratingHovered >= i ? 'scale(1.2)' : 'scale(1)', transition: 'transform 0.1s' }}
                  >
                    <Star
                      size={26}
                      fill={ratingDisplay >= i ? 'var(--gold)' : 'none'}
                      color={ratingDisplay >= i ? 'var(--gold)' : 'var(--border2)'}
                      strokeWidth={1.5}
                    />
                  </button>
                ))}
              </div>
              {ratingDisplay > 0 && (
                <span className="text-xs font-semibold" style={{ color: 'var(--gold)' }}>
                  {t(ratingLabels[ratingDisplay][0], ratingLabels[ratingDisplay][1])}
                </span>
              )}
            </div>

            {/* Expand comment + submit only after a star is chosen */}
            {ratingChosen > 0 && (
              <div className="mt-3">
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value.slice(0, 500))}
                  placeholder={t('留下評語（選填）', 'Leave a comment (optional)')}
                  rows={2}
                  className="w-full rounded-xl px-3 py-2 text-sm resize-none mb-2"
                  style={{ background: 'var(--surface2)', border: '1px solid var(--border)', color: 'var(--text)', outline: 'none' }}
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => { setRatingError(null); rateMutation.mutate({ rating: ratingChosen, comment }) }}
                    disabled={ratingPending}
                    className="px-5 py-1.5 rounded-full text-sm font-bold disabled:opacity-40"
                    style={{ background: ratingSuccess ? 'var(--green)' : 'var(--gold)', color: ratingSuccess ? '#fff' : '#1a0f00' }}
                  >
                    {ratingPending ? '…' : ratingSuccess ? t('已送出 ✓', 'Submitted ✓') : t('送出', 'Submit')}
                  </button>
                  {initialRating && (
                    <button
                      onClick={() => { setRatingError(null); unrateMutation.mutate() }}
                      disabled={ratingPending}
                      className="text-xs disabled:opacity-40"
                      style={{ color: 'var(--text-dim)' }}
                    >
                      {t('移除評分', 'Remove rating')}
                    </button>
                  )}
                </div>
                {ratingError && (
                  <p className="text-xs mt-2" style={{ color: 'var(--accent)' }}>{ratingError}</p>
                )}
              </div>
            )}
          </div>

          {/* Going toggle */}
          {canGo && (
            <div className="mt-5">
              {s.signedUp ? (
                <button
                  disabled={loading}
                  onClick={() => onUnsignup(s.id)}
                  className="w-full py-3 rounded-2xl text-sm font-bold transition-all disabled:opacity-50"
                  style={{ background: 'var(--green)', color: '#fff' }}
                >
                  🙋 {t('我去！ · 點擊取消', 'Going! · Tap to cancel')}
                </button>
              ) : atCapacity ? (
                <button disabled className="w-full py-3 rounded-2xl text-sm font-bold"
                  style={{ background: 'var(--border)', color: 'var(--text-dim)' }}>
                  {t('額滿 Full', 'Full')}
                </button>
              ) : (
                <button
                  disabled={loading}
                  onClick={() => onSignup(s.id)}
                  className="w-full py-3 rounded-2xl text-sm font-bold transition-all disabled:opacity-40"
                  style={{ background: 'var(--accent)', color: '#fff' }}
                >
                  {t('想去？標記我要參加！', 'Want to go? Sign up!')}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

function SessionRow({ session: s, onSignup, onUnsignup, onSelect, loading, isLast, allSessions }: RowProps) {
  const [speakerOpen, setSpeakerOpen] = useState(false)
  const [conflictPending, setConflictPending] = useState(false)
  const { t, primary, secondary } = useLang()
  const canGo = GOING_TYPES.has(s.sessionType)
  const speakerIds = linkedSpeakerIds(s)
  const isOther = s.sessionType === 'OTHER'
  const typeColor = TYPE_COLOR[s.sessionType] ?? 'var(--text-dim)'
  const atCapacity = s.capacity != null && s.signupCount >= s.capacity
  const pct = s.capacity ? Math.min(100, Math.round((s.signupCount / s.capacity) * 100)) : null

  return (
    <div className="flex gap-0" style={{ opacity: isOther ? 0.7 : 1 }}>
      {/* Time + timeline line */}
      <div className="flex flex-col items-center" style={{ width: 52, flexShrink: 0 }}>
        <span
          className="text-xs font-bold tabular-nums leading-none pt-0.5"
          style={{ color: isOther ? 'var(--text-dim)' : typeColor }}
        >
          {fmtTime(s.startTime)}
        </span>
        {!isLast && (
          <div className="flex-1 w-px mt-1.5" style={{ background: 'var(--border)', minHeight: 16 }} />
        )}
      </div>

      {/* Dot */}
      <div className="flex flex-col items-center mt-0.5" style={{ width: 20, flexShrink: 0 }}>
        <div
          className="rounded-full"
          style={{
            width: 8, height: 8, flexShrink: 0,
            background: isOther ? 'var(--border2)' : typeColor,
          }}
        />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 pb-5 cursor-pointer" onClick={() => onSelect(s)}>
        {/* Type badge */}
        {(TYPE_LABEL_ZH[s.sessionType] || TYPE_LABEL_EN[s.sessionType]) && (
          <span
            className="text-[10px] font-bold tracking-wide px-1.5 py-0.5 rounded"
            style={{ background: `color-mix(in srgb, ${typeColor} 18%, transparent)`, color: typeColor }}
          >
            {t(TYPE_LABEL_ZH[s.sessionType] ?? '', TYPE_LABEL_EN[s.sessionType] ?? '')}
          </span>
        )}

        {/* Title + going toggle inline */}
        <div className="flex items-start gap-2 mt-0.5">
          <span
            className="font-semibold leading-snug flex-1 min-w-0"
            style={{ color: isOther ? 'var(--text-dim)' : 'var(--text)', fontSize: 14 }}
          >
            {primary(s.title, s.titleEng)}
          </span>
          {canGo && !atCapacity && (
            s.signedUp ? (
              <button
                disabled={loading}
                onClick={e => { e.stopPropagation(); onUnsignup(s.id) }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all disabled:opacity-50 shrink-0"
                style={{ background: 'var(--green)', color: '#fff' }}
                title={t('取消', 'Cancel')}
              >
                🙋 {t('我去！', "Going!")}
              </button>
            ) : conflictPending ? (
              <button
                disabled={loading}
                onClick={e => { e.stopPropagation(); setConflictPending(false); onSignup(s.id) }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all disabled:opacity-40 shrink-0"
                style={{ background: 'var(--amber)', color: '#000', border: '1px solid var(--amber)' }}
              >
                ⚠️ {t('確定報名', 'Confirm')}
              </button>
            ) : (
              <button
                disabled={loading}
                onClick={e => {
                  e.stopPropagation()
                  const conflicts = allSessions.filter(other => other.signedUp && overlaps(s, other))
                  if (conflicts.length > 0) { setConflictPending(true); return }
                  onSignup(s.id)
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all disabled:opacity-40 shrink-0"
                style={{ background: 'var(--accent-dim)', color: 'var(--accent)', border: '1px solid var(--accent)' }}
              >
                {t('想去？', 'Sign up?')}
              </button>
            )
          )}
          {canGo && atCapacity && (
            <span className="text-[11px] px-2 py-0.5 rounded-full shrink-0"
              style={{ background: 'var(--border)', color: 'var(--text-dim)' }}>
              {t('額滿', 'Full')}
            </span>
          )}
        </div>

        {secondary(s.title, s.titleEng) && (
          <p className="text-xs mt-0.5 leading-snug" style={{ color: 'var(--text-dim)' }}>{secondary(s.title, s.titleEng)}</p>
        )}

        {/* Meta row: speaker, location */}
        {(s.speaker || s.location) && (
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
            {(s.speaker || s.speakerEng) && (
              speakerIds.length > 0 ? (
                <button
                  onClick={e => { e.stopPropagation(); setSpeakerOpen(true) }}
                  className="flex items-center gap-1 text-xs hover:underline text-left"
                  style={{ color: 'var(--text-dim)' }}
                >
                  <User size={10} className="shrink-0" />{primary(s.speaker, s.speakerEng)}{secondary(s.speaker, s.speakerEng) ? ` · ${secondary(s.speaker, s.speakerEng)}` : ''}
                </button>
              ) : (
                <span className="flex items-center gap-1 text-xs" style={{ color: 'var(--text-dim)' }}>
                  <User size={10} className="shrink-0" />{primary(s.speaker, s.speakerEng)}
                </span>
              )
            )}
            {speakerOpen && (
              <SpeakerSheet
                speakerIds={speakerIds}
                fallbackName={[s.speaker, s.speakerEng].filter(Boolean).join(' · ')}
                onClose={() => setSpeakerOpen(false)}
              />
            )}
            {s.location && (
              <Link
                to={`/map?room=${encodeURIComponent(s.location)}`}
                onClick={e => e.stopPropagation()}
                className="flex items-center gap-1 text-xs hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <MapPin size={10} className="shrink-0" />{s.location}
              </Link>
            )}
          </div>
        )}

        {/* Capacity bar (workshop/general only) */}
        {canGo && s.capacity != null && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'var(--border)', maxWidth: 80 }}>
              <div className="h-full rounded-full" style={{
                width: `${pct ?? 0}%`,
                background: (pct ?? 0) >= 100 ? 'var(--accent)' : (pct ?? 0) >= 75 ? 'var(--amber)' : 'var(--green)'
              }} />
            </div>
            <span className="text-[10px] flex items-center gap-0.5" style={{ color: 'var(--text-dim)' }}>
              <Users size={9} />{s.signupCount}/{s.capacity}
            </span>
            {s.sessionType === 'WORKSHOP' && !atCapacity && (pct ?? 0) >= 80 && (
              <span className="text-[10px] font-bold shrink-0" style={{ color: 'var(--amber)' }}>
                剩 {s.capacity - s.signupCount} 位
              </span>
            )}
            {s.sessionType === 'WORKSHOP' && atCapacity && (
              <span className="text-[10px] font-bold shrink-0" style={{ color: 'var(--accent)' }}>額滿</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}


export default function Schedule() {
  usePageTitle('大會行程', 'Conference Schedule')
  const qc = useQueryClient()
  const { person } = useAuth()
  const { t } = useLang()
  const personId = person?.id ?? null

  const [selectedDay, setSelectedDay] = useState<number | null>(null)
  const [selectedProgram, setSelectedProgram] = useState<string | null>(person?.programCode ?? null)
  const [viewMode, setViewMode] = useState<ViewMode>('all')
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [detailSession, setDetailSession] = useState<CampSession | null>(null)
  const [localRatings, setLocalRatings] = useState<Record<number, { rating: number; comment?: string } | null>>({})

  const { data: myRatingsData } = useQuery({
    queryKey: ['my-ratings', personId],
    queryFn: scheduleApi.myRatings,
    staleTime: 60_000,
  })
  // Merge server ratings with local overrides
  const mergedRatings: Record<number, { rating: number; comment?: string } | null> = {}
  for (const r of myRatingsData ?? []) mergedRatings[r.sessionId] = { rating: r.rating, comment: r.comment }
  for (const [id, v] of Object.entries(localRatings)) mergedRatings[Number(id)] = v

  const { data: sessions = [], isLoading, isError, refetch } = useQuery<CampSession[]>({
    queryKey: ['schedule', personId],
    queryFn: scheduleApi.getAll,
  })

  const { data: programs = [] } = useQuery<EventProgram[]>({
    queryKey: ['schedule-programs'],
    queryFn: scheduleApi.programs,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const signup = useMutation({
    mutationFn: (id: number) => scheduleApi.signup(id),
    onMutate: (id) => { setPendingId(id); setMutationError(null) },
    onError: () => setMutationError('報名失敗，請再試一次。 Sign up failed, please try again.'),
    onSettled: () => {
      setPendingId(null)
      qc.invalidateQueries({ queryKey: ['schedule', personId] })
      qc.invalidateQueries({ queryKey: ['my-signups', personId] })
    },
  })

  const unsignup = useMutation({
    mutationFn: (id: number) => scheduleApi.unsignup(id),
    onMutate: (id) => { setPendingId(id); setMutationError(null) },
    onError: () => setMutationError('取消報名失敗，請再試一次。 Cancel failed, please try again.'),
    onSettled: () => {
      setPendingId(null)
      qc.invalidateQueries({ queryKey: ['schedule', personId] })
      qc.invalidateQueries({ queryKey: ['my-signups', personId] })
    },
  })

  // Filter by program first, then by day
  const programFiltered = selectedProgram != null
    ? sessions.filter(s => s.programCode === selectedProgram)
    : sessions

  const days = [...new Set(programFiltered.map(s => s.day).filter((d): d is number => d != null))].sort()

  const firstByDay = new Map<number, CampSession>()
  for (const s of programFiltered) {
    if (s.day != null && !firstByDay.has(s.day)) firstByDay.set(s.day, s)
  }

  const byDay = selectedDay != null ? programFiltered.filter(s => s.day === selectedDay) : programFiltered
  const preFilter = viewMode === 'mine' ? byDay.filter(s => s.signedUp) : byDay
  const visible = [...preFilter].sort((a, b) => a.startTime.localeCompare(b.startTime))

  // Group by day for the "全部" view
  const groupedByDay: { day: number; label: string; sessions: CampSession[] }[] = []
  if (selectedDay === null && visible.length > 0) {
    const dayMap = new Map<number, CampSession[]>()
    for (const s of visible) {
      const d = s.day ?? 0
      const bucket = dayMap.get(d) ?? []
      bucket.push(s)
      dayMap.set(d, bucket)
    }
    for (const [d, ss] of [...dayMap.entries()].sort(([a], [b]) => a - b)) {
      const first = ss[0]
      const dateLabel = new Date(first.startTime).toLocaleDateString('zh-TW', {
        month: 'long', day: 'numeric', weekday: 'short',
      })
      groupedByDay.push({ day: d, label: `${t(`第 ${d} 天`, `Day ${d}`)} · ${dateLabel}`, sessions: ss })
    }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Sticky header */}
      {(days.length > 0 || programs.length > 0) && (
        <div className="sticky top-0 z-10 border-b" style={{ background: 'var(--nav)', borderColor: 'var(--border)' }}>
          <div className="max-w-4xl mx-auto px-4 pt-3 pb-2 flex gap-2 items-center">
            <div className="flex rounded-xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
              {(['all', 'mine'] as ViewMode[]).map(m => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className="px-4 py-1.5 text-xs font-bold transition-colors"
                  style={{
                    background: viewMode === m ? 'var(--accent)' : 'var(--surface)',
                    color: viewMode === m ? '#fff' : 'var(--text-dim)',
                  }}
                >
                  {m === 'all' ? t('全部場次', 'All Sessions') : t('我的報名 ✓', 'My Sign-ups ✓')}
                </button>
              ))}
            </div>
          </div>

          {/* Program chips — only shown when multiple programs exist */}
          {programs.length > 1 && (
            <div className="max-w-4xl mx-auto px-4 pb-2 flex gap-1.5 overflow-x-auto scrollbar-hide">
              <button
                onClick={() => { setSelectedProgram(null); setSelectedDay(null) }}
                className="shrink-0 text-xs font-bold px-3 py-1 rounded-full transition-colors"
                style={{
                  background: selectedProgram === null ? 'var(--gold)' : 'var(--surface)',
                  color: selectedProgram === null ? '#fff' : 'var(--text-dim)',
                  border: `1px solid ${selectedProgram === null ? 'transparent' : 'var(--border)'}`,
                }}
              >
                全部 All
              </button>
              {programs.map(p => (
                <button
                  key={p.code}
                  onClick={() => { setSelectedProgram(p.code); setSelectedDay(null) }}
                  className="shrink-0 text-xs font-bold px-3 py-1 rounded-full transition-colors whitespace-nowrap"
                  style={{
                    background: selectedProgram === p.code ? 'var(--gold)' : 'var(--surface)',
                    color: selectedProgram === p.code ? '#fff' : 'var(--text-dim)',
                    border: `1px solid ${selectedProgram === p.code ? 'transparent' : 'var(--border)'}`,
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}

          {/* Day tabs */}
          <div className="max-w-4xl mx-auto px-4 flex gap-0.5 overflow-x-auto scrollbar-hide">
            <button
              onClick={() => setSelectedDay(null)}
              className="shrink-0 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap relative"
              style={{ color: selectedDay === null ? 'var(--accent)' : 'var(--text-dim)' }}
            >
              {t('全部', 'All')}
              {selectedDay === null && <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: 'var(--accent)' }} />}
            </button>
            {days.map(d => {
              const first = firstByDay.get(d)
              const isActive = selectedDay === d
              return (
                <button
                  key={d}
                  onClick={() => setSelectedDay(d)}
                  className="shrink-0 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap relative"
                  style={{ color: isActive ? 'var(--accent)' : 'var(--text-dim)' }}
                >
                  {t(`第 ${d} 天`, `Day ${d}`)}
                  {first && (
                    <span className="hidden sm:inline ml-1 text-xs opacity-60">
                      {fmtDayDate(first.startTime)}
                    </span>
                  )}
                  {isActive && <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full" style={{ background: 'var(--accent)' }} />}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <main className="max-w-4xl mx-auto px-4 pt-5 pb-safe">
        {mutationError && (
          <div className="mb-4 text-sm rounded-xl px-3 py-2 flex justify-between items-center"
            style={{ background: 'rgba(200,52,26,0.12)', color: 'var(--accent)' }}>
            <span>{mutationError}</span>
            <button onClick={() => setMutationError(null)} className="ml-3 opacity-70">✕</button>
          </div>
        )}

        {isLoading && (
          <div className="flex justify-center py-20">
            <Loader2 size={32} className="animate-spin" style={{ color: 'var(--text-dim)' }} />
          </div>
        )}

        {isError && (
          <div className="px-1 py-6">
            <ApiErrorCard onRetry={() => refetch()} />
          </div>
        )}

        {!isLoading && !isError && visible.length === 0 && (
          <div className="text-center py-20 text-sm" style={{ color: 'var(--text-dim)' }}>
            {viewMode === 'mine'
              ? <p>{t('尚未報名任何場次。', 'No sign-ups yet.')}</p>
              : <p>{t('尚未排定行程。', 'No sessions scheduled yet.')}</p>
            }
          </div>
        )}

        {visible.length > 0 && selectedDay !== null && (
          <div>
            {visible.map((s, i) => (
              <SessionRow
                key={s.id}
                session={s}
                onSignup={id => signup.mutate(id)}
                onUnsignup={id => unsignup.mutate(id)}
                onSelect={setDetailSession}
                loading={pendingId === s.id}
                isLast={i === visible.length - 1}
                allSessions={sessions}
              />
            ))}
          </div>
        )}

        {visible.length > 0 && selectedDay === null && (
          <div>
            {groupedByDay.map(({ day, label, sessions: daySessions }) => (
              <div key={day} className="mb-6">
                <div className="flex items-center gap-3 mb-3 sticky top-0 py-2 -mx-4 px-4"
                  style={{ background: 'var(--bg)', zIndex: 1 }}>
                  <span className="text-xs font-black tracking-widest uppercase"
                    style={{ color: 'var(--accent)' }}>
                    {label}
                  </span>
                  <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
                </div>
                {daySessions.map((s, i) => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    onSignup={id => signup.mutate(id)}
                    onUnsignup={id => unsignup.mutate(id)}
                    onSelect={setDetailSession}
                    loading={pendingId === s.id}
                    isLast={i === daySessions.length - 1}
                    allSessions={sessions}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </main>

      {detailSession && (
        <SessionDetailSheet
          session={detailSession}
          onClose={() => setDetailSession(null)}
          onSignup={id => { signup.mutate(id); setDetailSession(s => s?.id === id ? { ...s, signedUp: true } : s) }}
          onUnsignup={id => { unsignup.mutate(id); setDetailSession(s => s?.id === id ? { ...s, signedUp: false } : s) }}
          loading={pendingId === detailSession.id}
          allSessions={sessions}
          initialRating={mergedRatings[detailSession.id]?.rating}
          initialComment={mergedRatings[detailSession.id]?.comment}
          onRated={(rating, comment) => setLocalRatings(prev => ({
            ...prev,
            [detailSession.id]: rating != null ? { rating, comment } : null,
          }))}
        />
      )}
    </div>
  )
}
