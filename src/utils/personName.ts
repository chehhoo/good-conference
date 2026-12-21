import type { Lang } from '../lang-context'

type Named = { firstName?: string | null; lastName?: string | null; chineseName?: string | null; programCode?: string | null }

// Grace Conference and the under-12 children's program
const ENGLISH_NAME_PROGRAMS = ['2', '3']

/**
 * A person's name to show large, and the other one to show under it. For someone in an English-name program the
 * English name always leads; for everyone else it follows the language. Either stands in when the other is missing.
 *
 * Elements showing these must carry translate="no": a phone's page translator otherwise turns a Chinese name into
 * pinyin.
 */
export function personNames(p: Named | null | undefined, lang: Lang): { name: string; otherName: string | null } {
  const english = `${p?.firstName ?? ''} ${p?.lastName ?? ''}`.trim()
  const chinese = p?.chineseName?.trim() ?? ''
  const [preferred, other] = lang === 'en' || ENGLISH_NAME_PROGRAMS.includes(p?.programCode ?? '') ? [english, chinese] : [chinese, english]
  const name = preferred || other
  // Some people typed their English name in the Chinese name field: don't show it twice.
  const otherName = preferred && other && preferred.toLowerCase() !== other.toLowerCase() ? other : null
  return { name, otherName }
}
