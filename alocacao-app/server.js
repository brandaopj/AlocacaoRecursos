const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Database setup ──
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data.db');
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#185fa5',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS allocations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    hours_per_day REAL NOT NULL DEFAULT 4,
    priority TEXT NOT NULL DEFAULT 'normal',
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );
`);

// Seed demo data if empty
const count = db.prepare('SELECT COUNT(*) as c FROM resources').get();
if (count.c === 0) {
  const today = new Date();
  const dt = (n) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d.toISOString().split('T')[0];
  };

  const insertResource = db.prepare('INSERT INTO resources (name, color) VALUES (?, ?)');
  const r1 = insertResource.run('Ana Silva', '#185fa5');
  const r2 = insertResource.run('Bruno Costa', '#0f6e56');
  const r3 = insertResource.run('Carla Mendes', '#854f0b');

  const insertAlloc = db.prepare(`
    INSERT INTO allocations (resource_id, title, start_date, end_date, hours_per_day, priority, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertAlloc.run(r1.lastInsertRowid, 'Projeto Alpha – Testes UAT', dt(-2), dt(11), 4, 'high', 'Acompanhamento diário');
  insertAlloc.run(r1.lastInsertRowid, 'Projeto Beta – Revisão QA', dt(3), dt(3), 2, 'normal', 'Reunião de revisão');
  insertAlloc.run(r2.lastInsertRowid, 'Projeto Gamma – Sanity Check', dt(7), dt(18), 4, 'normal', '50% alocação');
  insertAlloc.run(r2.lastInsertRowid, 'Projeto Delta – Smoke Tests', dt(1), dt(1), 1, 'low', 'Verificação rápida');
  insertAlloc.run(r3.lastInsertRowid, 'Projeto Epsilon – Load Tests', dt(5), dt(14), 6, 'high', 'Testes de carga');
}

// ── Middleware ──
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── API: Resources ──
app.get('/api/resources', (req, res) => {
  const resources = db.prepare('SELECT * FROM resources ORDER BY name').all();
  res.json(resources);
});

app.post('/api/resources', (req, res) => {
  const { name, color } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nome obrigatório' });
  const result = db.prepare('INSERT INTO resources (name, color) VALUES (?, ?)').run(name.trim(), color || '#185fa5');
  const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(result.lastInsertRowid);
  res.json(resource);
});

app.put('/api/resources/:id', (req, res) => {
  const { name, color } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nome obrigatório' });
  db.prepare('UPDATE resources SET name = ?, color = ? WHERE id = ?').run(name.trim(), color || '#185fa5', req.params.id);
  const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(req.params.id);
  if (!resource) return res.status(404).json({ error: 'Não encontrado' });
  res.json(resource);
});

app.delete('/api/resources/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM resources WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Não encontrado' });
  db.prepare('DELETE FROM resources WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── API: Allocations ──
app.get('/api/allocations', (req, res) => {
  const { resource_id, from, to } = req.query;
  let q = 'SELECT * FROM allocations WHERE 1=1';
  const params = [];
  if (resource_id) { q += ' AND resource_id = ?'; params.push(resource_id); }
  if (from) { q += ' AND end_date >= ?'; params.push(from); }
  if (to) { q += ' AND start_date <= ?'; params.push(to); }
  q += ' ORDER BY start_date';
  res.json(db.prepare(q).all(...params));
});

app.post('/api/allocations', (req, res) => {
  const { resource_id, title, start_date, end_date, hours_per_day, priority, notes } = req.body;
  if (!resource_id || !title?.trim() || !start_date || !end_date || !hours_per_day)
    return res.status(400).json({ error: 'Campos obrigatórios em falta' });
  const result = db.prepare(`
    INSERT INTO allocations (resource_id, title, start_date, end_date, hours_per_day, priority, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(resource_id, title.trim(), start_date, end_date, hours_per_day, priority || 'normal', notes || '');
  res.json(db.prepare('SELECT * FROM allocations WHERE id = ?').get(result.lastInsertRowid));
});

app.put('/api/allocations/:id', (req, res) => {
  const { title, start_date, end_date, hours_per_day, priority, notes, resource_id } = req.body;
  const existing = db.prepare('SELECT * FROM allocations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Não encontrado' });
  db.prepare(`
    UPDATE allocations SET title=?, start_date=?, end_date=?, hours_per_day=?, priority=?, notes=?, resource_id=?, updated_at=datetime('now')
    WHERE id=?
  `).run(title, start_date, end_date, hours_per_day, priority, notes || '', resource_id || existing.resource_id, req.params.id);
  res.json(db.prepare('SELECT * FROM allocations WHERE id = ?').get(req.params.id));
});

app.delete('/api/allocations/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM allocations WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Não encontrado' });
  db.prepare('DELETE FROM allocations WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// ── API: Export ──
app.get('/api/export/csv', (req, res) => {
  const rows = db.prepare(`
    SELECT a.*, r.name as resource_name
    FROM allocations a JOIN resources r ON a.resource_id = r.id
    ORDER BY r.name, a.start_date
  `).all();
  const header = 'ID,Recurso,Projeto,Início,Fim,Horas/dia,%,Prioridade,Notas,Total dias,Total horas\n';
  const csv = rows.map(a => {
    const days = Math.round((new Date(a.end_date) - new Date(a.start_date)) / 86400000) + 1;
    const pct = Math.round(a.hours_per_day / 8 * 100);
    const pLabel = a.priority === 'high' ? 'Alta' : a.priority === 'normal' ? 'Normal' : 'Baixa';
    return [a.id, `"${a.resource_name}"`, `"${a.title.replace(/"/g,'""')}"`, a.start_date, a.end_date,
            a.hours_per_day, pct+'%', pLabel, `"${(a.notes||'').replace(/"/g,'""')}"`, days, days*a.hours_per_day].join(',');
  }).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="alocacoes.csv"');
  res.send('\uFEFF' + header + csv);
});

// ── Catch-all → index.html ──
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`✅ Servidor a correr em http://localhost:${PORT}`));
