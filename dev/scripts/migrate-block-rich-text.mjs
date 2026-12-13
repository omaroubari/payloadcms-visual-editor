// Run with Node 24 before starting Next against an older SQLite demo database.
import { DatabaseSync, backup } from 'node:sqlite'
import { blockRichText } from '../helpers/blockRichText.ts'

const path = new URL('../payload.db', import.meta.url)
const db = new DatabaseSync(path, { open: true })
try {
  const tables = []
  for (const prefix of ['pages_blocks_', '_pages_v_blocks_']) {
    for (const block of ['content', 'content_items', 'cta', 'faqs', 'features', 'testimonials']) {
      const table = prefix + block
      const item = block === 'content_items'
      const old = item ? 'title' : 'heading'
      const field = item ? 'rich_text' : 'header'
      const columns = db
        .prepare('PRAGMA table_info(' + table + ')')
        .all()
        .map((c) => c.name)
      if (columns.includes(old) && columns.includes('description')) {
        tables.push({ table, old, field, item })
      }
    }
  }
  if (tables.length) {
    const destination = new URL('payload-before-rich-text-' + Date.now() + '.db', path)
    await backup(db, destination.pathname)
    console.log('Created SQLite backup', destination.pathname)
    db.exec('BEGIN IMMEDIATE')
    for (const { table, old, field, item } of tables) {
      const rows = db.prepare('SELECT id, ' + old + ' AS heading, description FROM ' + table).all()
      db.exec('ALTER TABLE ' + table + ' RENAME COLUMN ' + old + ' TO ' + field)
      const update = db.prepare('UPDATE ' + table + ' SET ' + field + ' = ? WHERE id = ?')
      for (const { heading, description, id } of rows) {
        const data = blockRichText(heading, description, item ? 'h3' : 'h2')
        update.run(JSON.stringify(data), id)
      }
      db.exec('ALTER TABLE ' + table + ' DROP COLUMN description')
    }
    db.exec('COMMIT')
    console.log('Migrated', tables.length, 'block tables')
  }
} finally {
  db.close()
}
