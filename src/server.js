require('dotenv').config();
const express = require('express');
const path = require('path');
const bodyParser = require('express').json;
const cors = require('cors');
const { query, pool } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

app.use(cors());
app.use(bodyParser());
app.use(express.static(path.join(__dirname, '..', 'public')));

// initialize table
async function initDb() {
  await query(`
    CREATE TABLE IF NOT EXISTS links (
      code VARCHAR(8) PRIMARY KEY,
      url TEXT NOT NULL,
      clicks INTEGER DEFAULT 0,
      last_clicked TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT now(),
      deleted BOOLEAN DEFAULT false
    )
  `);
}

function validateCode(code) {
  return /^[A-Za-z0-9]{6,8}$/.test(code);
}

function validateUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

function generateCode(len = 6) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

// Health check
app.get('/healthz', (req, res) => {
  res.json({ ok: true, version: '1.0' });
});

// API: Create link
app.post('/api/links', async (req, res) => {
  const { url, code } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url is required' });
  if (!validateUrl(url)) return res.status(400).json({ error: 'invalid url' });

  let useCode = code;
  if (useCode) {
    if (!validateCode(useCode)) return res.status(400).json({ error: 'code must match [A-Za-z0-9]{6,8}' });
  } else {
    // generate until unique
    let tries = 0;
    do {
      useCode = generateCode();
      const { rowCount } = await query('SELECT 1 FROM links WHERE code = $1', [useCode]);
      if (rowCount === 0) break;
      tries++;
    } while (tries < 5);
  }

  try {
    // Enforce global uniqueness across all records (including deleted)
    const exists = await query('SELECT 1 FROM links WHERE code = $1', [useCode]);
    if (exists.rowCount > 0) return res.status(409).json({ error: 'code already exists' });

    const insert = await query(
      'INSERT INTO links(code, url) VALUES($1, $2) RETURNING code, url, clicks, last_clicked, created_at',
      [useCode, url]
    );

    const row = insert.rows[0];
    return res.status(201).json(row);
  } catch (err) {
    console.error('create link error', err);
    return res.status(500).json({ error: 'internal' });
  }
});

// List all links (exclude deleted)
app.get('/api/links', async (req, res) => {
  try {
    const q = await query('SELECT code, url, clicks, last_clicked, created_at FROM links WHERE deleted = false ORDER BY created_at DESC');
    res.json(q.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

// Get stats for single code
app.get('/api/links/:code', async (req, res) => {
  const code = req.params.code;
  try {
    const q = await query('SELECT code, url, clicks, last_clicked, created_at, deleted FROM links WHERE code = $1', [code]);
    if (q.rowCount === 0) return res.status(404).json({ error: 'not found' });
    const row = q.rows[0];
    if (row.deleted) return res.status(404).json({ error: 'not found' });
    res.json({ code: row.code, url: row.url, clicks: row.clicks, last_clicked: row.last_clicked, created_at: row.created_at });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

// Delete link (soft delete)
app.delete('/api/links/:code', async (req, res) => {
  const code = req.params.code;
  try {
    const q = await query('SELECT code, deleted FROM links WHERE code = $1', [code]);
    if (q.rowCount === 0) return res.status(404).json({ error: 'not found' });
    if (q.rows[0].deleted) return res.status(404).json({ error: 'not found' });

    await query('UPDATE links SET deleted = true WHERE code = $1', [code]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'internal' });
  }
});

// Serve stats page file
app.get('/code/:code', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'code.html'));
});

// Redirect route
app.get('/:code', async (req, res, next) => {
  const code = req.params.code;
  // avoid capturing known paths
  if (['api', 'healthz', 'code'].includes(code)) return next();
  try {
    const q = await query('SELECT code, url, clicks, deleted FROM links WHERE code = $1', [code]);
    if (q.rowCount === 0) return res.status(404).send('Not found');
    const row = q.rows[0];
    if (row.deleted) return res.status(404).send('Not found');

    await query('UPDATE links SET clicks = clicks + 1, last_clicked = now() WHERE code = $1', [code]);
    res.redirect(302, row.url);
  } catch (err) {
    console.error(err);
    res.status(500).send('internal error');
  }
});

// start
initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`TinyLink listening on port ${PORT} - BASE_URL=${BASE_URL}`);
    });
  })
  .catch((err) => {
    console.error('Failed to init DB', err);
    process.exit(1);
  });
