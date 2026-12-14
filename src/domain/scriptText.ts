import type { DailyScript } from './types'

export type ScriptSections = Pick<DailyScript, 'ayer' | 'hoy' | 'necesito'>

type SectionKey = keyof ScriptSections

const SECTIONS: { key: SectionKey; title: string }[] = [
  { key: 'ayer', title: 'Ayer' },
  { key: 'hoy', title: 'Hoy' },
  { key: 'necesito', title: 'Necesito' },
]

const BULLET = /^[-*•]\s*/

export const scriptToText = (script: ScriptSections & Partial<Pick<DailyScript, 'source'>>): string =>
  SECTIONS.filter(({ key }) => script[key].length > 0)
    .map(({ key, title }) => [title, ...script[key].map((line) => `- ${line}`)].join('\n'))
    .join('\n\n')

const sectionFor = (line: string): SectionKey | null => SECTIONS.find(({ title }) => title.toLowerCase() === line.toLowerCase())?.key ?? null

export const textToScript = (text: string): ScriptSections => {
  const sections: ScriptSections = { ayer: [], hoy: [], necesito: [] }
  let current: SectionKey = 'ayer'
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const heading = sectionFor(line.replace(/:$/, ''))
    if (heading) {
      current = heading
    } else if (line.length > 0) {
      sections[current].push(line.replace(BULLET, ''))
    }
  }
  return sections
}

export const keyedLines = (lines: string[]): { key: string; text: string }[] => {
  const seen = new Map<string, number>()
  return lines.map((text) => {
    const occurrence = (seen.get(text) ?? 0) + 1
    seen.set(text, occurrence)
    return { key: `${occurrence}:${text}`, text }
  })
}
