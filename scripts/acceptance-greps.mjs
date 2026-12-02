import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const sourceRoots = ['src/routes', 'src/components/console']
const dispatcherReviewerFiles = [
  'src/routes/ActiveCall.tsx',
  'src/routes/Calls.tsx',
  'src/routes/Review.tsx',
  'src/components/console/SuggestionCard.tsx',
  'src/components/console/DecisionBlock.tsx',
]
const matches = []

function filesUnder(dir) {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(dir, entry.name)
    if (entry.isDirectory()) return filesUnder(rel)
    return entry.isFile() && /\.tsx?$/.test(entry.name) ? [rel] : []
  })
}

function addMatches(file, source, regex, label) {
  for (const line of source.split(/\r?\n/).entries()) {
    if (regex.test(line[1])) matches.push(`${file}:${line[0] + 1}: ${label}`)
    regex.lastIndex = 0
  }
}

for (const file of sourceRoots.flatMap(filesUnder)) {
  const source = fs.readFileSync(path.join(root, file), 'utf8')
  addMatches(file, source, /\+91|Bengaluru|Kannada/i, 'hard-coded caller or language copy')
}

for (const file of dispatcherReviewerFiles) {
  const source = fs.readFileSync(path.join(root, file), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
  addMatches(file, source, /\bB[0-3]\b/g, 'system name in dispatcher/reviewer screen source')
}

if (matches.length) {
  process.stdout.write(`${matches.join('\n')}\n`)
  process.exitCode = 1
}
