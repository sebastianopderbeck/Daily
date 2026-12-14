import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const ROOT = join(import.meta.dir, '..', 'src')
const CLASS_NAME = /\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g

const selectorsOf = (css: string): string[] => {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const selectors: string[] = []
  let segment = ''
  for (const char of withoutComments) {
    if (char === '{') {
      selectors.push(segment)
      segment = ''
    } else if (char === '}' || char === ';') {
      segment = ''
    } else {
      segment += char
    }
  }
  return selectors
}

const classNamesOf = (css: string): string[] =>
  [...new Set(selectorsOf(css).flatMap((selector) => [...selector.matchAll(CLASS_NAME)].map((match) => match[1] ?? '')))].filter(Boolean).sort()

const declarationFor = (classNames: string[]): string =>
  ['declare const styles: {', ...classNames.map((name) => `  readonly ${JSON.stringify(name)}: string`), '}', 'export default styles', ''].join('\n')

const moduleFiles = async (): Promise<string[]> => {
  const entries = await readdir(ROOT, { recursive: true })
  return entries.filter((entry) => entry.endsWith('.module.css')).map((entry) => join(ROOT, entry))
}

const files = await moduleFiles()
await Promise.all(
  files.map(async (file) => {
    const target = file.replace(/\.module\.css$/, '.module.d.css.ts')
    await writeFile(target, declarationFor(classNamesOf(await readFile(file, 'utf8'))))
  }),
)
console.log(`css-types: ${files.length} módulos`)
