import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MapPin, Navigation } from 'lucide-react'
import { usePageTitle } from '../hooks/usePageTitle'
import { useLang } from '../lang-context'

const HOTEL_NAME = 'Renaissance Schaumburg Convention Center Hotel'
const HOTEL_ADDRESS = '1551 N Thoreau Dr, Schaumburg, IL 60173'
const MAPS_EMBED_URL = 'https://maps.google.com/maps?q=Renaissance+Schaumburg+Convention+Center+Hotel,+1551+N+Thoreau+Dr,+Schaumburg,+IL+60173&output=embed&z=16'
const DIRECTIONS_URL = 'https://maps.google.com/maps?daddr=1551+N+Thoreau+Dr,+Schaumburg,+IL+60173'

// Floor tabs — 1F, 2F, Parking
const FLOORS = [
  { id: '1F', zh: '一樓', en: '1st Floor' },
  { id: '2F', zh: '二樓', en: '2nd Floor' },
  { id: 'P',  zh: '停車場', en: 'Parking' },
]

// hotel-0.png covers both 1F and 2F in one tall image; parking has its own.
const FLOOR_IMG: Record<string, string> = {
  '1F': '/maps/hotel-0.png',
  '2F': '/maps/hotel-0.png',
  'P':  '/maps/parking-0.png',
}

interface Room {
  name: string
  zh: string
  floor: string
  group: string
  groupZh: string
  x: number
  y: number
}

// x/y are % positions in the full hotel-0.png image (top-left origin).
// Only rooms that actually appear as session locations in the schedule are included.
const ALL_ROOMS: Room[] = [
  // ── 1F · Main Hall (Schaumburg) ──
  { name: 'Schaumburg Ballroom',    zh: '肖姆堡宴會廳',  floor: '1F', group: 'Main Hall',      groupZh: '主會場',   x: 52, y: 31 },
  { name: 'Schaumburg AB',          zh: '肖姆堡 AB',     floor: '1F', group: 'Main Hall',      groupZh: '主會場',   x: 58, y: 35 },
  { name: 'Schaumburg CD',          zh: '肖姆堡 CD',     floor: '1F', group: 'Main Hall',      groupZh: '主會場',   x: 58, y: 29 },
  { name: 'Schaumburg EF',          zh: '肖姆堡 EF',     floor: '1F', group: 'Main Hall',      groupZh: '主會場',   x: 46, y: 35 },
  { name: 'Schaumburg GH',          zh: '肖姆堡 GH',     floor: '1F', group: 'Main Hall',      groupZh: '主會場',   x: 46, y: 29 },
  { name: 'Schaumburg North Foyer', zh: '肖姆堡北廳',    floor: '1F', group: 'Main Hall',      groupZh: '主會場',   x: 52, y: 40 },
  // ── 1F · Convention Center ──
  { name: 'Adventure Hall',         zh: '探險廳',        floor: '1F', group: 'Convention Ctr', groupZh: '會議中心', x: 20, y: 18 },
  { name: 'Discovery Hall',         zh: '發現廳',        floor: '1F', group: 'Convention Ctr', groupZh: '會議中心', x: 20, y: 28 },
  // ── 1F · Other ──
  { name: 'Perfection Boardroom',   zh: '祷告室',        floor: '1F', group: 'Other 1F',       groupZh: '一樓其他', x: 88, y: 36 },
  // ── 2F · Utopia ──
  { name: 'Utopia',                 zh: '烏托邦廳',      floor: '2F', group: 'Utopia',         groupZh: '烏托邦廳', x: 22, y: 65 },
  { name: 'Utopia Ballroom',        zh: '烏托邦宴會廳',  floor: '2F', group: 'Utopia',         groupZh: '烏托邦廳', x: 22, y: 65 },
  // ── 2F · Nirvana ──
  { name: 'Nirvana A',              zh: '涅槃廳 A',      floor: '2F', group: 'Nirvana',        groupZh: '涅槃廳',   x: 29, y: 84 },
  { name: 'Nirvana ABC',            zh: '涅槃廳 ABC',    floor: '2F', group: 'Nirvana',        groupZh: '涅槃廳',   x: 22, y: 87 },
  // ── 2F · Other ──
  { name: 'Euphoria',               zh: '歡樂廳',        floor: '2F', group: 'Other 2F',       groupZh: '二樓其他', x: 26, y: 71 },
]

// Rooms whose y coordinates are in the full-image space (hotel-0.png covers 1F+2F).

function findRoom(query: string): Room | undefined {
  const q = query.toLowerCase()
  return (
    ALL_ROOMS.find(r => r.name.toLowerCase() === q) ??
    ALL_ROOMS.find(r => r.name.toLowerCase().includes(q) || q.includes(r.name.toLowerCase()))
  )
}

// Group rooms for a given floor, in display order.
function groupsForFloor(floor: string): { group: string; groupZh: string; rooms: Room[] }[] {
  const floorRooms = ALL_ROOMS.filter(r => r.floor === floor)
  const order: string[] = []
  const bucket: Record<string, Room[]> = {}
  for (const r of floorRooms) {
    if (!bucket[r.group]) { bucket[r.group] = []; order.push(r.group) }
    bucket[r.group].push(r)
  }
  return order.map(g => ({ group: g, groupZh: bucket[g][0].groupZh, rooms: bucket[g] }))
}

export default function Map() {
  usePageTitle('場地地圖', 'Venue Map')
  const [searchParams] = useSearchParams()
  const [floor, setFloor] = useState<string>('1F')
  const [selectedRoom, setSelectedRoom] = useState<string>('')
  const { t, primary } = useLang()
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const room = searchParams.get('room')
    if (room) {
      const matched = findRoom(room)
      if (matched) {
        setFloor(matched.floor)
        setSelectedRoom(matched.name)
      }
    }
  }, [searchParams])

  // Scroll pin into view when room selected
  useEffect(() => {
    if (!pinRef.current || !mapContainerRef.current) return
    const container = mapContainerRef.current
    const pin = pinRef.current
    const pinTop = pin.offsetTop
    const containerH = container.clientHeight
    container.scrollTop = Math.max(0, pinTop - containerH / 2)
  }, [selectedRoom])

  function handleChip(name: string) {
    if (selectedRoom === name) { setSelectedRoom(''); return }
    const room = ALL_ROOMS.find(r => r.name === name)!
    setFloor(room.floor)
    setSelectedRoom(name)
  }

  const pinRoom = ALL_ROOMS.find(r => r.name === selectedRoom && r.floor === floor)
  const groups = groupsForFloor(floor)

  return (
    <div className="max-w-lg mx-auto px-4 py-5">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{ background: 'rgba(99,179,237,0.15)' }}>
          <MapPin size={17} style={{ color: '#63B3ED' }} />
        </div>
        <div>
          <h1 className="text-base font-black" style={{ color: 'var(--text)' }}>
            {t('場地地圖', 'Venue Map')}
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
            {t('Venue Map', '場地地圖')}
          </p>
        </div>
      </div>

      {/* Google Maps embed */}
      <div className="rounded-3xl overflow-hidden border mb-3" style={{ borderColor: 'var(--border)' }}>
        <iframe
          title="Venue location"
          src={MAPS_EMBED_URL}
          width="100%"
          height="200"
          style={{ border: 0, display: 'block' }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
        <div className="flex items-center justify-between px-4 py-3"
          style={{ background: 'var(--surface)' }}>
          <div className="min-w-0">
            <p className="text-sm font-bold truncate" style={{ color: 'var(--text)' }}>{HOTEL_NAME}</p>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-dim)' }}>{HOTEL_ADDRESS}</p>
          </div>
          <a
            href={DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold ml-3 shrink-0"
            style={{ background: 'var(--accent)', color: '#fff' }}
          >
            <Navigation size={12} />
            {t('導航', 'Directions')}
          </a>
        </div>
      </div>

      {/* Divider */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
        <span className="text-[10px] font-bold tracking-widest uppercase" style={{ color: 'var(--text-dim)' }}>
          室內地圖 · Floor Plan
        </span>
        <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
      </div>

      {/* Floor tabs */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        {FLOORS.map(f => (
          <button
            key={f.id}
            onClick={() => { setFloor(f.id); setSelectedRoom('') }}
            className="py-2 px-3 rounded-xl text-left transition-all border"
            style={{
              background: floor === f.id ? 'var(--accent)' : 'var(--surface)',
              color: floor === f.id ? '#fff' : 'var(--text-dim)',
              borderColor: floor === f.id ? 'transparent' : 'var(--border)',
            }}
          >
            <div className="text-xs font-bold leading-snug">{primary(f.zh, f.en)}</div>
            <div className="text-[10px] opacity-70 leading-snug">{f.id !== 'P' ? f.id : ''}</div>
          </button>
        ))}
      </div>

      {/* Floor plan image with pin overlay */}
      <div className="rounded-3xl border overflow-hidden mb-3"
        style={{ background: '#fff', borderColor: 'var(--border)' }}>
        <div
          ref={mapContainerRef}
          className="relative overflow-auto"
          style={{ height: '280px' }}
        >
          <div className="relative" style={{ width: '100%', minWidth: 320 }}>
            <img
              src={FLOOR_IMG[floor]}
              alt={floor}
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />

          {pinRoom && (
            <div
              ref={pinRef}
              className="absolute"
              style={{
                left: `${pinRoom.x}%`,
                top: `${pinRoom.y}%`,
                transform: 'translate(-50%, -100%)',
                pointerEvents: 'none',
                zIndex: 10,
              }}
            >
              <span
                className="absolute rounded-full"
                style={{
                  width: 28, height: 28,
                  left: '50%', top: '50%',
                  transform: 'translate(-50%, -50%)',
                  background: 'rgba(200,52,26,0.5)',
                  opacity: 0.3,
                  animation: 'map-pulse 1.6s ease-out infinite',
                }}
              />
              <div
                className="relative flex flex-col items-center"
                style={{ filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.5))' }}
              >
                <div
                  className="rounded-xl px-2 py-1 flex items-center gap-1"
                  style={{ background: 'rgba(200,52,26,0.3)', backdropFilter: 'blur(6px)', whiteSpace: 'nowrap' }}
                >
                  <MapPin size={10} color="#fff" />
                  <span className="text-[10px] font-bold text-white">{pinRoom.name}</span>
                  <span className="text-[9px] text-white opacity-75">·</span>
                  <span className="text-[10px] font-bold text-white">{pinRoom.zh}</span>
                  <span
                    className="text-[9px] rounded px-1 font-bold ml-0.5"
                    style={{ background: 'rgba(0,0,0,0.3)', color: '#fff' }}
                  >{pinRoom.floor}</span>
                </div>
                <div style={{
                  width: 0, height: 0,
                  borderLeft: '5px solid transparent',
                  borderRight: '5px solid transparent',
                  borderTop: '6px solid rgba(200,52,26,0.3)',
                }} />
                <div style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: 'rgba(200,52,26,0.3)',
                  marginTop: -1,
                }} />
              </div>
            </div>
          )}
          </div>{/* end inner relative wrapper */}
        </div>{/* end scroll container */}

        {selectedRoom && (
          <div className="px-4 py-2.5 border-t flex items-center gap-2" style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}>
            <MapPin size={11} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span className="text-xs font-bold" style={{ color: 'var(--text)' }}>{selectedRoom}</span>
            <span className="text-xs" style={{ color: 'var(--text-dim)' }}>· {ALL_ROOMS.find(r => r.name === selectedRoom)?.zh}</span>
            {ALL_ROOMS.find(r => r.name === selectedRoom)?.floor !== floor && (
              <span className="text-[10px] ml-1" style={{ color: 'var(--text-dim)' }}>
                {t('（請切換樓層）', '(switch floor above)')}
              </span>
            )}
            <button onClick={() => setSelectedRoom('')} className="ml-auto text-[11px]" style={{ color: 'var(--text-dim)' }}>✕</button>
          </div>
        )}
      </div>

      {/* Room chips — grouped by area */}
      {floor !== 'P' && groups.map(({ group, groupZh, rooms }) => (
        <div key={group} className="mb-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-bold tracking-wide uppercase" style={{ color: 'var(--text-dim)' }}>
              {primary(groupZh, group)}
            </span>
            <div className="flex-1 h-px" style={{ background: 'var(--border)' }} />
          </div>
          <div className="flex flex-wrap gap-2">
            {rooms.map(r => (
              <button
                key={r.name}
                onClick={() => handleChip(r.name)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all border"
                style={{
                  background: selectedRoom === r.name
                    ? 'rgba(200,52,26,0.15)'
                    : 'var(--surface)',
                  color: selectedRoom === r.name ? 'var(--accent)' : 'var(--text-mid)',
                  borderColor: selectedRoom === r.name ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {r.name}
                <span className="ml-1 text-[9px]" style={{ color: 'var(--text-dim)' }}>{r.zh}</span>
              </button>
            ))}
          </div>
        </div>
      ))}

      {floor === 'P' && (
        <p className="text-xs text-center py-4" style={{ color: 'var(--text-dim)' }}>
          {t('請參閱停車場地圖', 'See parking map above')}
        </p>
      )}

      <style>{`
        @keyframes map-pulse {
          0%   { transform: translate(-50%,-50%) scale(1);   opacity: 0.4; }
          70%  { transform: translate(-50%,-50%) scale(2.5); opacity: 0; }
          100% { transform: translate(-50%,-50%) scale(2.5); opacity: 0; }
        }
      `}</style>
    </div>
  )
}
