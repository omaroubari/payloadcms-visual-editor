import assert from 'node:assert/strict'

export function verifyManifest(pkg, files) {
  assert.equal(pkg.name, 'payloadcms-visual-editor')
  assert.equal(pkg.main, pkg.exports['.'].import)
  assert.equal(pkg.types, pkg.exports['.'].types)
  assert(!pkg.engines, 'engines would constrain consumers; use devEngines')
  for (const path of ['.', './client']) {
    const entry = pkg.exports[path]
    assert.equal(Object.keys(entry)[0], 'types')
    for (const key of ['types', 'import', 'default']) {
      const target = entry[key]
      assert.match(target, key === 'types' ? /^\.\/dist\/.+\.d\.ts$/ : /^\.\/dist\/.+\.js$/)
      assert(files.includes(target.slice(2)), 'Missing ' + target)
    }
  }
  for (const file of files) {
    assert(
      !/(^|\/)(__tests__|tests?|specs?)(\/|$)|\.(test|spec)\./i.test(file),
      'Test artifact ' + file,
    )
    assert(!file.endsWith('.scss'), 'Uncompiled Sass ' + file)
  }
}
