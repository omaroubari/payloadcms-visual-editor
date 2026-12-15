import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { build } from 'esbuild'
import { compile } from 'sass'
import { verifyManifest } from './manifest.mjs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const temp = mkdtempSync(join(tmpdir(), 'editor-consumer-'))
const file = pkg.name + '-' + pkg.version + '.tgz'
const run = (cmd, args, cwd = process.cwd()) => execFileSync(cmd, args, { cwd, stdio: 'inherit' })

try {
  for (const tool of ['npm', 'pnpm']) {
    const dir = join(temp, tool)
    mkdirSync(dir)
    run(tool, ['pack', '--pack-destination', dir])
    const archive = join(dir, file)
    const files = execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' })
      .trim()
      .split('\n')
      .map((path) => path.replace(/^package\//, ''))
    const packed = JSON.parse(
      execFileSync('tar', ['-xOzf', archive, 'package/package.json'], { encoding: 'utf8' }),
    )
    assert.equal(packed.version, pkg.version)
    verifyManifest(packed, files)
  }

  const archive = join(temp, 'npm', file)
  writeFileSync(join(temp, 'package.json'), JSON.stringify({ private: true, type: 'module' }))
  const peers = [
    'payload',
    'react',
    'react-dom',
    '@types/react',
    '@payloadcms/richtext-lexical',
    'next',
  ].map((name) => name + '@' + pkg.devDependencies[name])
  run(
    'npm',
    [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--prefer-offline',
      archive,
      ...peers,
    ],
    temp,
  )
  writeFileSync(
    join(temp, 'smoke.mjs'),
    `
    import assert from 'node:assert/strict'
    import { registerHooks } from 'node:module'
    const guard = registerHooks({
      resolve(specifier, context, next) {
        assert(!specifier.startsWith('@payloadcms/richtext-lexical'), 'Root import eagerly loaded optional Lexical peer')
        return next(specifier, context)
      }
    })
    const root = await import('payloadcms-visual-editor')
    guard.deregister()
    const { payloadVisualEditor, createEditableAttrs, editable, RichText } = root
    assert.equal(typeof payloadVisualEditor({}), 'function')
    assert.equal(typeof createEditableAttrs, 'function')
    assert.deepEqual(editable({ title: 'Home' }, 'title'), {})
    assert.equal(typeof RichText, 'function')
    for (const name of ['VisualEditorToolbar', 'withVisualEditing', 'useRichTextPreview']) {
      assert(!(name in root), name + ' should only be exported from /client')
    }
    const { createElement } = await import('react')
    const { renderToReadableStream } = await import('react-dom/server')
    const data = { root: { type: 'root', children: [
      { type: 'paragraph', children: [{ type: 'text', text: 'Hello', format: 1 }] }
    ] } }
    const stream = await renderToReadableStream(createElement(RichText, { data }))
    assert((await new Response(stream).text()).includes("<strong>Hello</strong>"))
    assert(import.meta.resolve('payloadcms-visual-editor/client').includes('/node_modules/payloadcms-visual-editor/dist/'))
  `,
  )
  run('node', ['smoke.mjs'], temp)
  writeFileSync(
    join(temp, 'consumer.ts'),
    `
    import { payloadVisualEditor, createEditableAttrs, editable, RichText, type RichTextProps } from 'payloadcms-visual-editor'
    import { VisualEditorToolbar, withVisualEditing, useRichTextPreview } from 'payloadcms-visual-editor/client'
    const render = (props: RichTextProps) => RichText(props)
    export { payloadVisualEditor, createEditableAttrs, editable, VisualEditorToolbar, withVisualEditing, useRichTextPreview, render }
  `,
  )
  run(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      '--module',
      'NodeNext',
      '--target',
      'ES2022',
      'consumer.ts',
    ],
    temp,
  )

  const result = await build({
    absWorkingDir: temp,
    stdin: {
      contents:
        "export { VisualEditorToolbar, withVisualEditing, useRichTextPreview } from 'payloadcms-visual-editor/client'",
      resolveDir: temp,
    },
    bundle: true,
    write: false,
    outfile: 'client.js',
    plugins: [
      {
        name: 'sass',
        setup(builder) {
          builder.onLoad({ filter: /\.module\.scss$/ }, ({ path }) => ({
            contents: compile(path).css,
            loader: 'local-css',
          }))
        },
      },
    ],
  })
  assert(
    result.outputFiles.some((output) => output.path.endsWith('.css') && output.contents.length),
  )
  mkdirSync('artifacts', { recursive: true })
  copyFileSync(archive, resolve('artifacts/package.tgz'))
} finally {
  rmSync(temp, { force: true, recursive: true })
}
