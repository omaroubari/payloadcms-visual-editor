// Compiles src/**/*.scss into dist/**/*.css and points the built JS at the CSS,
// so consumers don't need `sass` installed to bundle the package.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { compile } from 'sass'

const src = 'src'
const dist = 'dist'

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  )

for (const file of walk(src)) {
  if (!file.endsWith('.scss') || file.split('/').pop().startsWith('_')) {
    continue
  }
  const out = join(dist, relative(src, file)).replace(/\.scss$/, '.css')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, compile(file, { style: 'expanded' }).css + '\n')
}

const specifier = /(['"])(\.{1,2}\/[^'"]+)\.scss\1/g
for (const file of walk(dist)) {
  if (!file.endsWith('.js')) {
    continue
  }
  const code = readFileSync(file, 'utf8')
  const next = code.replace(specifier, '$1$2.css$1')
  if (next !== code) {
    writeFileSync(file, next)
  }
}
