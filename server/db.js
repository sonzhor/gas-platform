// Хранилище. Основной драйвер — SQLite (node:sqlite, Node 22.13+): транзакции, WAL, ограничения целостности.
// Если SQLite недоступен (старый Node) — запасной драйвер: JSON-файл с атомарной записью и проверкой при чтении.
// Оба драйвера дают один и тот же интерфейс, остальной код про них не знает.
import fs from 'node:fs'
import path from 'node:path'

const j = (v) => JSON.stringify(v)
const unj = (s) => { try { return JSON.parse(s) } catch { return null } }

export async function openStore(dir, want = process.env.GAS_DB) {
  fs.mkdirSync(path.join(dir, 'backups'), { recursive: true, mode: 0o700 })
  if (want !== 'json') {
    try {
      const { DatabaseSync } = await import('node:sqlite')
      return sqliteStore(DatabaseSync, dir)
    } catch (e) {
      if (want === 'sqlite') throw e
      console.warn('! SQLite недоступен (нужен Node 22.13+), используется JSON-хранилище.')
    }
  }
  return jsonStore(dir)
}

// ---------------- SQLite ----------------
function sqliteStore(DatabaseSync, dir) {
  const file = path.join(dir, 'gas.sqlite')
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, username TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL, hash TEXT NOT NULL, rsalt TEXT, rhash TEXT,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL DEFAULT 0, state TEXT, card TEXT);
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, exp INTEGER NOT NULL, created_at INTEGER NOT NULL, ua TEXT);
    CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);
    CREATE TABLE IF NOT EXISTS links (
      a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (a, b));
    CREATE INDEX IF NOT EXISTS links_b ON links(b);
    CREATE TABLE IF NOT EXISTS blocks (
      by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, target TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      at INTEGER NOT NULL, PRIMARY KEY (by, target));
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL, plan TEXT NOT NULL,
      amount INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL, ext_id TEXT, created_at INTEGER NOT NULL, paid_at INTEGER);
    CREATE INDEX IF NOT EXISTS orders_uid ON orders(uid, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS orders_ext ON orders(provider, ext_id) WHERE ext_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS duels (
      id TEXT PRIMARY KEY, a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      seed INTEGER NOT NULL, status TEXT NOT NULL, created_at INTEGER NOT NULL,
      a_score INTEGER, a_miss INTEGER, a_start INTEGER, a_at INTEGER, b_score INTEGER, b_miss INTEGER, b_start INTEGER, b_at INTEGER);
    CREATE INDEX IF NOT EXISTS duels_a ON duels(a, created_at);
    CREATE INDEX IF NOT EXISTS duels_b ON duels(b, created_at);
    CREATE TABLE IF NOT EXISTS identities (
      provider TEXT NOT NULL, sub TEXT NOT NULL, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      email TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (provider, sub));
    CREATE INDEX IF NOT EXISTS identities_uid ON identities(uid);
    CREATE TABLE IF NOT EXISTS entitlements (
      uid TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, pro_until INTEGER NOT NULL, plan TEXT);
  `)
  const q = (sql) => db.prepare(sql)
  const S = {
    byId: q('SELECT * FROM users WHERE id = ?'), byEmail: q('SELECT * FROM users WHERE email = ?'), byName: q('SELECT * FROM users WHERE username = ?'),
    create: q('INSERT INTO users (id, email, username, salt, hash, rsalt, rhash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    setPass: q('UPDATE users SET salt = ?, hash = ? WHERE id = ?'), setName: q('UPDATE users SET username = ? WHERE id = ?'), setMail: q('UPDATE users SET email = ? WHERE id = ?'), setRec: q('UPDATE users SET rsalt = ?, rhash = ? WHERE id = ?'),
    setState: q('UPDATE users SET state = ?, updated_at = ?, card = ? WHERE id = ?'), del: q('DELETE FROM users WHERE id = ?'),
    all: q('SELECT id, username, created_at, card FROM users'), count: q('SELECT COUNT(*) AS n FROM users'),
    sNew: q('INSERT INTO sessions (hash, uid, exp, created_at, ua) VALUES (?, ?, ?, ?, ?)'), sGet: q('SELECT * FROM sessions WHERE hash = ?'),
    sTouch: q('UPDATE sessions SET exp = ? WHERE hash = ?'), sDel: q('DELETE FROM sessions WHERE hash = ?'),
    sOthers: q('DELETE FROM sessions WHERE uid = ? AND hash != ?'), sAll: q('DELETE FROM sessions WHERE uid = ?'),
    sList: q('SELECT hash, created_at, exp, ua FROM sessions WHERE uid = ? AND exp > ? ORDER BY created_at DESC'), sPurge: q('DELETE FROM sessions WHERE exp < ?'),
    lGet: q('SELECT * FROM links WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)'), lNew: q('INSERT OR IGNORE INTO links (a, b, status, at) VALUES (?, ?, ?, ?)'),
    lAcc: q("UPDATE links SET status = 'accepted' WHERE a = ? AND b = ?"), lDel: q('DELETE FROM links WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)'),
    lOf: q('SELECT * FROM links WHERE a = ? OR b = ?'),
    bHas: q('SELECT 1 AS x FROM blocks WHERE (by = ? AND target = ?) OR (by = ? AND target = ?)'), bNew: q('INSERT OR IGNORE INTO blocks (by, target, at) VALUES (?, ?, ?)'),
    dNew: q('INSERT INTO duels (id, a, b, seed, status, created_at) VALUES (?, ?, ?, ?, ?, ?)'),
    dGet: q('SELECT * FROM duels WHERE id = ?'),
    dFor: q('SELECT * FROM duels WHERE a = ? OR b = ? ORDER BY created_at DESC LIMIT 300'),
    oNew: q('INSERT INTO orders (id, uid, provider, plan, amount, currency, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    oGet: q('SELECT * FROM orders WHERE id = ?'), oLatest: q('SELECT * FROM orders WHERE uid = ? ORDER BY created_at DESC LIMIT 1'),
    oStatus: q('UPDATE orders SET status = ? WHERE id = ?'),
    oPaid: q("UPDATE orders SET status = 'paid', ext_id = ?, paid_at = ? WHERE id = ? AND status != 'paid'"),
    eGet: q('SELECT * FROM entitlements WHERE uid = ?'),
    eSet: q('INSERT INTO entitlements (uid, pro_until, plan) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET pro_until = excluded.pro_until, plan = excluded.plan'),
    iGet: q('SELECT * FROM identities WHERE provider = ? AND sub = ?'), iNew: q('INSERT INTO identities (provider, sub, uid, email, created_at) VALUES (?, ?, ?, ?, ?)'),
    iOf: q('SELECT * FROM identities WHERE uid = ?'), iDel: q('DELETE FROM identities WHERE provider = ? AND uid = ?'),
    bDel: q('DELETE FROM blocks WHERE by = ? AND target = ?'), bList: q('SELECT target FROM blocks WHERE by = ?'), bOf: q('SELECT by, target FROM blocks WHERE by = ? OR target = ?'),
  }
  const user = (r) => r && { id: r.id, email: r.email, username: r.username, salt: r.salt, hash: r.hash, rsalt: r.rsalt, rhash: r.rhash, createdAt: r.created_at, updatedAt: r.updated_at, card: unj(r.card) }
  const DUEL_COLS = { status: 'status', aScore: 'a_score', aMiss: 'a_miss', aStart: 'a_start', aAt: 'a_at', bScore: 'b_score', bMiss: 'b_miss', bStart: 'b_start', bAt: 'b_at' }
  const dl = (r) => r && { id: r.id, a: r.a, b: r.b, seed: r.seed, status: r.status, createdAt: r.created_at, aScore: r.a_score, aMiss: r.a_miss, aStart: r.a_start, aAt: r.a_at, bScore: r.b_score, bMiss: r.b_miss, bStart: r.b_start, bAt: r.b_at }
  const idn = (r) => (r ? { provider: r.provider, sub: r.sub, uid: r.uid, email: r.email, createdAt: r.created_at } : null)
  const ord = (r) => r && { id: r.id, uid: r.uid, provider: r.provider, plan: r.plan, amount: r.amount, currency: r.currency, status: r.status, extId: r.ext_id, createdAt: r.created_at, paidAt: r.paid_at }
  const tx = (fn) => { db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e } }
  return {
    driver: 'sqlite', file, tx,
    user: {
      byId: (id) => user(S.byId.get(id)), byEmail: (e) => user(S.byEmail.get(e)), byName: (n) => user(S.byName.get(n)),
      create: (u) => S.create.run(u.id, u.email, u.username, u.salt, u.hash, u.rsalt, u.rhash, u.createdAt),
      setPassword: (id, salt, hash) => S.setPass.run(salt, hash, id), setRecovery: (id, salt, hash) => S.setRec.run(salt, hash, id),
      setUsername: (id, username) => S.setName.run(username, id), setEmail: (id, email) => S.setMail.run(email, id),
      setState: (id, state, at, card) => S.setState.run(j(state), at, j(card), id),
      getState: (id) => { const r = S.byId.get(id); return r && { state: unj(r.state), updatedAt: r.updated_at } },
      remove: (id) => S.del.run(id),
      all: () => S.all.all().map((r) => ({ id: r.id, username: r.username, createdAt: r.created_at, card: unj(r.card) ?? {} })),
      count: () => S.count.get().n,
    },
    session: {
      create: (hash, uid, exp, ua) => S.sNew.run(hash, uid, exp, Date.now(), ua ?? ''), get: (h) => S.sGet.get(h) ?? null,
      touch: (h, exp) => S.sTouch.run(exp, h), remove: (h) => S.sDel.run(h), removeOthers: (uid, keep) => S.sOthers.run(uid, keep), removeAll: (uid) => S.sAll.run(uid),
      list: (uid) => S.sList.all(uid, Date.now()).map((r) => ({ hash: r.hash, createdAt: r.created_at, exp: r.exp, ua: r.ua })), purge: () => S.sPurge.run(Date.now()),
    },
    link: {
      get: (a, b) => S.lGet.get(a, b, b, a) ?? null, create: (from, to) => S.lNew.run(from, to, 'pending', Date.now()),
      accept: (from, to) => S.lAcc.run(from, to), remove: (a, b) => S.lDel.run(a, b, b, a), of: (uid) => S.lOf.all(uid, uid),
    },
    block: {
      has: (a, b) => !!S.bHas.get(a, b, b, a), add: (by, target) => S.bNew.run(by, target, Date.now()), remove: (by, target) => S.bDel.run(by, target),
      list: (by) => S.bList.all(by).map((r) => r.target), of: (uid) => new Set(S.bOf.all(uid, uid).map((r) => (r.by === uid ? r.target : r.by))),
    },
    duel: {
      create: (d) => S.dNew.run(d.id, d.a, d.b, d.seed, d.status, d.createdAt),
      get: (id) => dl(S.dGet.get(id)),
      forUser: (uid) => S.dFor.all(uid, uid).map(dl),
      patch: (id, f) => {
        const ks = Object.keys(f).filter((k) => DUEL_COLS[k])
        if (ks.length) db.prepare(`UPDATE duels SET ${ks.map((k) => `${DUEL_COLS[k]} = ?`).join(', ')} WHERE id = ?`).run(...ks.map((k) => f[k]), id)
      },
    },
    order: {
      create: (o) => S.oNew.run(o.id, o.uid, o.provider, o.plan, o.amount, o.currency, o.status, o.createdAt),
      get: (id) => ord(S.oGet.get(id)), latest: (uid) => ord(S.oLatest.get(uid)),
      setStatus: (id, status) => S.oStatus.run(status, id),
      markPaid: (id, extId, at) => S.oPaid.run(extId, at, id).changes > 0, // false — уже оплачен (повторный колбэк)
    },
    identity: { // привязки внешних аккаунтов (Google). Удаляются каскадом вместе с пользователем
      get: (provider, sub) => idn(S.iGet.get(provider, sub)),
      add: (provider, sub, uid, email) => S.iNew.run(provider, sub, uid, email ?? null, Date.now()),
      of: (uid) => S.iOf.all(uid).map(idn),
      remove: (provider, uid) => S.iDel.run(provider, uid),
    },
    pro: {
      get: (uid) => { const r = S.eGet.get(uid); return r ? { until: r.pro_until, plan: r.plan } : null },
      set: (uid, until, plan) => S.eSet.run(uid, until, plan ?? null),
    },
    backup(to) { db.exec(`VACUUM INTO '${to.replace(/'/g, "''")}'`) },
    close() { try { db.exec('PRAGMA wal_checkpoint(TRUNCATE)') } catch {} db.close() },
  }
}

// ---------------- JSON (запасной) ----------------
function jsonStore(dir) {
  const file = path.join(dir, 'db.json'), bak = file + '.bak'
  const empty = () => ({ users: {}, sessions: {}, links: [], blocks: [], orders: {}, pro: {}, duels: {}, identities: {} })
  const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
  let d = empty()
  if (fs.existsSync(file)) {
    try { d = { ...empty(), ...read(file) } } catch (e) {
      console.warn('! db.json повреждён, пробуем резервную копию:', e.message)
      d = { ...empty(), ...read(bak) } // если и она битая — падаем, но ничего не затираем
    }
  }
  let timer = null
  const flush = () => {
    clearTimeout(timer); timer = null
    const tmp = file + '.tmp', fd = fs.openSync(tmp, 'w', 0o600)
    try { fs.writeSync(fd, JSON.stringify(d)); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
    if (fs.existsSync(file)) fs.copyFileSync(file, bak)
    fs.renameSync(tmp, file)
  }
  const save = () => { timer ??= setTimeout(flush, 200) }
  const byField = (f, v) => Object.values(d.users).find((u) => u[f] === v) ?? null
  const rm = (id) => { delete d.users[id]; for (const [k, i] of Object.entries(d.identities)) if (i.uid === id) delete d.identities[k]; d.links = d.links.filter((l) => l.a !== id && l.b !== id); d.blocks = d.blocks.filter((b) => b.by !== id && b.target !== id); for (const [h, s] of Object.entries(d.sessions)) if (s.uid === id) delete d.sessions[h]; delete d.pro[id]; for (const [k, o] of Object.entries(d.orders)) if (o.uid === id) delete d.orders[k]; for (const [k, x] of Object.entries(d.duels)) if (x.a === id || x.b === id) delete d.duels[k] }
  const pair = (l, a, b) => (l.a === a && l.b === b) || (l.a === b && l.b === a)
  return {
    driver: 'json', file, tx: (fn) => fn(),
    user: {
      byId: (id) => d.users[id] ?? null, byEmail: (e) => byField('email', e), byName: (n) => byField('username', n),
      create: (u) => { if (byField('email', u.email) || byField('username', u.username)) throw new Error('UNIQUE'); d.users[u.id] = { ...u, updatedAt: 0, state: null, card: null }; save() },
      setPassword: (id, salt, hash) => { Object.assign(d.users[id], { salt, hash }); save() }, setRecovery: (id, rsalt, rhash) => { Object.assign(d.users[id], { rsalt, rhash }); save() },
      setUsername: (id, username) => { d.users[id].username = username; save() }, setEmail: (id, email) => { d.users[id].email = email; save() },
      setState: (id, state, at, card) => { Object.assign(d.users[id], { state, updatedAt: at, card }); save() },
      getState: (id) => d.users[id] && { state: d.users[id].state, updatedAt: d.users[id].updatedAt },
      remove: (id) => { rm(id); save() },
      all: () => Object.values(d.users).map((u) => ({ id: u.id, username: u.username, createdAt: u.createdAt, card: u.card ?? {} })),
      count: () => Object.keys(d.users).length,
    },
    session: {
      create: (hash, uid, exp, ua) => { d.sessions[hash] = { hash, uid, exp, createdAt: Date.now(), ua: ua ?? '' }; save() }, get: (h) => d.sessions[h] ?? null,
      touch: (h, exp) => { d.sessions[h].exp = exp; save() }, remove: (h) => { delete d.sessions[h]; save() },
      removeOthers: (uid, keep) => { for (const [h, s] of Object.entries(d.sessions)) if (s.uid === uid && h !== keep) delete d.sessions[h]; save() },
      removeAll: (uid) => { for (const [h, s] of Object.entries(d.sessions)) if (s.uid === uid) delete d.sessions[h]; save() },
      list: (uid) => Object.values(d.sessions).filter((s) => s.uid === uid && s.exp > Date.now()).sort((a, b) => b.createdAt - a.createdAt),
      purge: () => { for (const [h, s] of Object.entries(d.sessions)) if (s.exp < Date.now()) delete d.sessions[h]; save() },
    },
    link: {
      get: (a, b) => d.links.find((l) => pair(l, a, b)) ?? null,
      create: (from, to) => { d.links.push({ a: from, b: to, status: 'pending', at: Date.now() }); save() },
      accept: (from, to) => { const l = d.links.find((x) => x.a === from && x.b === to); if (l) l.status = 'accepted'; save() },
      remove: (a, b) => { d.links = d.links.filter((l) => !pair(l, a, b)); save() }, of: (uid) => d.links.filter((l) => l.a === uid || l.b === uid),
    },
    block: {
      has: (a, b) => d.blocks.some((x) => (x.by === a && x.target === b) || (x.by === b && x.target === a)),
      add: (by, target) => { if (!d.blocks.some((x) => x.by === by && x.target === target)) d.blocks.push({ by, target, at: Date.now() }); save() },
      remove: (by, target) => { d.blocks = d.blocks.filter((x) => !(x.by === by && x.target === target)); save() },
      list: (by) => d.blocks.filter((x) => x.by === by).map((x) => x.target),
      of: (uid) => new Set(d.blocks.filter((x) => x.by === uid || x.target === uid).map((x) => (x.by === uid ? x.target : x.by))),
    },
    duel: {
      create: (x) => { d.duels[x.id] = { aScore: null, aMiss: null, aStart: null, aAt: null, bScore: null, bMiss: null, bStart: null, bAt: null, ...x }; save() },
      get: (id) => d.duels[id] ?? null,
      forUser: (uid) => Object.values(d.duels).filter((x) => x.a === uid || x.b === uid).sort((p, q) => q.createdAt - p.createdAt).slice(0, 300),
      patch: (id, f) => { if (d.duels[id]) Object.assign(d.duels[id], f); save() },
    },
    order: {
      create: (o) => { d.orders[o.id] = { ...o, extId: null, paidAt: null }; save() },
      get: (id) => d.orders[id] ?? null,
      latest: (uid) => Object.values(d.orders).filter((o) => o.uid === uid).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null,
      setStatus: (id, status) => { if (d.orders[id]) d.orders[id].status = status; save() },
      markPaid: (id, extId, at) => {
        const o = d.orders[id]
        if (!o || o.status === 'paid') return false
        if (Object.values(d.orders).some((x) => x.provider === o.provider && x.extId === extId)) throw new Error('UNIQUE')
        Object.assign(o, { status: 'paid', extId, paidAt: at }); save(); return true
      },
    },
    identity: {
      get: (provider, sub) => d.identities[`${provider}:${sub}`] ?? null,
      add: (provider, sub, uid, email) => {
        if (d.identities[`${provider}:${sub}`]) throw new Error('UNIQUE')
        d.identities[`${provider}:${sub}`] = { provider, sub, uid, email: email ?? null, createdAt: Date.now() }; save()
      },
      of: (uid) => Object.values(d.identities).filter((i) => i.uid === uid),
      remove: (provider, uid) => { for (const [k, i] of Object.entries(d.identities)) if (i.provider === provider && i.uid === uid) delete d.identities[k]; save() },
    },
    pro: {
      get: (uid) => d.pro[uid] ?? null,
      set: (uid, until, plan) => { d.pro[uid] = { until, plan: plan ?? null }; save() },
    },
    backup(to) { flush(); fs.copyFileSync(file, to) },
    close() { flush() },
  }
}
