const DB_NAME = 'ticking-todo-db'
const DB_VERSION = 2

const STORE_ARCHIVES = 'archives'
const STORE_MONTHS = 'archive_months'

let dbPromise = null

function openDb() {
  if (dbPromise) return dbPromise

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment.'))
      return
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = () => {
      const db = req.result
      const oldVersion = req.oldVersion

      if (!db.objectStoreNames.contains(STORE_ARCHIVES)) {
        const store = db.createObjectStore(STORE_ARCHIVES, { keyPath: 'id' })
        store.createIndex('yearMonth', 'yearMonth', { unique: false })
        store.createIndex('status', 'status', { unique: false })
        // Compound indexes for paging/sorting.
        store.createIndex('ymAtId', 'ymAtId', { unique: false })
        store.createIndex('statusYmAtId', 'statusYmAtId', { unique: false })
        store.createIndex('archivedAtId', 'archivedAtId', { unique: false })
        store.createIndex('statusArchivedAtId', 'statusArchivedAtId', { unique: false })
        store.createIndex('dueDateId', 'dueDateId', { unique: false })
        store.createIndex('statusDueDateId', 'statusDueDateId', { unique: false })
      } else if (oldVersion < 2) {
        // Add new indexes for calendar queries by dueDate.
        const store = req.transaction.objectStore(STORE_ARCHIVES)
        if (!store.indexNames.contains('dueDateId')) {
          store.createIndex('dueDateId', 'dueDateId', { unique: false })
        }
        if (!store.indexNames.contains('statusDueDateId')) {
          store.createIndex('statusDueDateId', 'statusDueDateId', { unique: false })
        }
      }

      if (!db.objectStoreNames.contains(STORE_MONTHS)) {
        db.createObjectStore(STORE_MONTHS, { keyPath: 'yearMonth' })
      }
    }

    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'))
  })

  return dbPromise
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'))
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'))
  })
}

function deepClone(obj) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(obj)
    } catch {
      // Vue/Pinia reactive proxies can throw DataCloneError; fall back to JSON.
    }
  }
  try {
    return JSON.parse(JSON.stringify(obj))
  } catch {
    // As a last resort, clone shallowly. This is still safe for our use because
    // we only store plain task snapshots (strings/arrays/booleans/objects).
    return Array.isArray(obj) ? obj.slice() : { ...obj }
  }
}

export function formatLocalDateTime(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function toYearMonth(iso) {
  return String(iso).slice(0, 7) // YYYY-MM
}

function getMonthKeyParts(yearMonth) {
  const [yearStr, monthStr] = String(yearMonth).split('-')
  return { year: Number(yearStr), month: Number(monthStr) }
}

async function monthStatsApplyDelta(tx, yearMonth, delta) {
  const store = tx.objectStore(STORE_MONTHS)
  const existing = await new Promise((resolve, reject) => {
    const req = store.get(yearMonth)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })

  const { year, month } = getMonthKeyParts(yearMonth)
  const next = existing || {
    yearMonth,
    year,
    month,
    total: 0,
    completed: 0,
    deleted: 0,
    updatedAt: new Date().toISOString()
  }

  next.total = Math.max(0, (next.total || 0) + (delta.total || 0))
  next.completed = Math.max(0, (next.completed || 0) + (delta.completed || 0))
  next.deleted = Math.max(0, (next.deleted || 0) + (delta.deleted || 0))
  next.updatedAt = new Date().toISOString()

  if (next.total <= 0) {
    store.delete(yearMonth)
    return
  }

  store.put(next)
}

function normalizeArchivedAt(archivedAtISO) {
  // For sorting we rely on ISO strings.
  const d = archivedAtISO ? new Date(archivedAtISO) : new Date()
  if (Number.isNaN(d.getTime())) return new Date().toISOString()
  return d.toISOString()
}

export function createArchiveRecord(task, status, options = {}) {
  const archivedAt = normalizeArchivedAt(options.archivedAtISO)
  const yearMonth = toYearMonth(archivedAt)
  const id = String(task.id)

  const snapshot = deepClone(task)
  snapshot.id = id
  snapshot.archivedStatus = status

  if (status === 'deleted') {
    snapshot.deletedAt = snapshot.deletedAt || options.eventAtLocal || formatLocalDateTime()
  }
  if (status === 'completed') {
    snapshot.completed = true
    snapshot.completedAt = snapshot.completedAt || options.eventAtLocal || formatLocalDateTime()
  }

  const dueDate = snapshot.dueDate || null

  return {
    id,
    status, // 'completed' | 'deleted'
    archivedAt,
    yearMonth,
    dueDate,
    // For cursor paging.
    ymAtId: [yearMonth, archivedAt, id],
    statusYmAtId: [status, yearMonth, archivedAt, id],
    archivedAtId: [archivedAt, id],
    statusArchivedAtId: [status, archivedAt, id],
    dueDateId: dueDate ? [dueDate, id] : null,
    statusDueDateId: dueDate ? [status, dueDate, id] : null,
    snapshot
  }
}

export async function archivePut(record) {
  const db = await openDb()
  const tx = db.transaction([STORE_ARCHIVES, STORE_MONTHS], 'readwrite')
  const archiveStore = tx.objectStore(STORE_ARCHIVES)

  const existing = await new Promise((resolve, reject) => {
    const req = archiveStore.get(String(record.id))
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })

  archiveStore.put(record)

  if (existing) {
    const oldDelta = {
      total: -1,
      completed: existing.status === 'completed' ? -1 : 0,
      deleted: existing.status === 'deleted' ? -1 : 0
    }
    const newDelta = {
      total: 1,
      completed: record.status === 'completed' ? 1 : 0,
      deleted: record.status === 'deleted' ? 1 : 0
    }

    if (existing.yearMonth === record.yearMonth) {
      // Same month: only status changes need to be reflected.
      const net = {
        total: 0,
        completed: oldDelta.completed + newDelta.completed,
        deleted: oldDelta.deleted + newDelta.deleted
      }
      if (net.completed !== 0 || net.deleted !== 0) {
        await monthStatsApplyDelta(tx, record.yearMonth, net)
      }
    } else {
      await monthStatsApplyDelta(tx, existing.yearMonth, oldDelta)
      await monthStatsApplyDelta(tx, record.yearMonth, newDelta)
    }
  } else {
    const delta = {
      total: 1,
      completed: record.status === 'completed' ? 1 : 0,
      deleted: record.status === 'deleted' ? 1 : 0
    }
    await monthStatsApplyDelta(tx, record.yearMonth, delta)
  }

  await txDone(tx)
}

export async function archivePutMany(records) {
  if (!records || records.length === 0) return

  const db = await openDb()
  const tx = db.transaction([STORE_ARCHIVES, STORE_MONTHS], 'readwrite')
  const archiveStore = tx.objectStore(STORE_ARCHIVES)

  const deltasByMonth = new Map()

  for (const record of records) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await new Promise((resolve, reject) => {
      const req = archiveStore.get(String(record.id))
      req.onsuccess = () => resolve(req.result || null)
      req.onerror = () => reject(req.error)
    })

    archiveStore.put(record)

    if (existing) {
      const oldDelta = {
        total: -1,
        completed: existing.status === 'completed' ? -1 : 0,
        deleted: existing.status === 'deleted' ? -1 : 0
      }
      const newDelta = {
        total: 1,
        completed: record.status === 'completed' ? 1 : 0,
        deleted: record.status === 'deleted' ? 1 : 0
      }

      if (existing.yearMonth === record.yearMonth) {
        const net = {
          total: 0,
          completed: oldDelta.completed + newDelta.completed,
          deleted: oldDelta.deleted + newDelta.deleted
        }
        if (net.completed !== 0 || net.deleted !== 0) {
          const d = deltasByMonth.get(record.yearMonth) || { total: 0, completed: 0, deleted: 0 }
          d.completed += net.completed
          d.deleted += net.deleted
          deltasByMonth.set(record.yearMonth, d)
        }
      } else {
        const dOld = deltasByMonth.get(existing.yearMonth) || { total: 0, completed: 0, deleted: 0 }
        dOld.total += oldDelta.total
        dOld.completed += oldDelta.completed
        dOld.deleted += oldDelta.deleted
        deltasByMonth.set(existing.yearMonth, dOld)

        const dNew = deltasByMonth.get(record.yearMonth) || { total: 0, completed: 0, deleted: 0 }
        dNew.total += newDelta.total
        dNew.completed += newDelta.completed
        dNew.deleted += newDelta.deleted
        deltasByMonth.set(record.yearMonth, dNew)
      }
    } else {
      const delta = deltasByMonth.get(record.yearMonth) || { total: 0, completed: 0, deleted: 0 }
      delta.total += 1
      if (record.status === 'completed') delta.completed += 1
      if (record.status === 'deleted') delta.deleted += 1
      deltasByMonth.set(record.yearMonth, delta)
    }
  }

  for (const [yearMonth, delta] of deltasByMonth.entries()) {
    // eslint-disable-next-line no-await-in-loop
    await monthStatsApplyDelta(tx, yearMonth, delta)
  }

  await txDone(tx)
}

export async function archiveGet(id) {
  const db = await openDb()
  const tx = db.transaction(STORE_ARCHIVES, 'readonly')
  const store = tx.objectStore(STORE_ARCHIVES)
  const result = await new Promise((resolve, reject) => {
    const req = store.get(String(id))
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })
  await txDone(tx)
  return result
}

async function archiveDeleteWithDelta(id, mode) {
  const db = await openDb()
  const tx = db.transaction([STORE_ARCHIVES, STORE_MONTHS], 'readwrite')
  const store = tx.objectStore(STORE_ARCHIVES)

  const record = await new Promise((resolve, reject) => {
    const req = store.get(String(id))
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })

  if (!record) {
    await txDone(tx)
    return null
  }

  store.delete(String(id))
  const delta = {
    total: -1,
    completed: record.status === 'completed' ? -1 : 0,
    deleted: record.status === 'deleted' ? -1 : 0
  }
  await monthStatsApplyDelta(tx, record.yearMonth, delta)
  await txDone(tx)

  return record
}

export async function archiveRestore(id) {
  return archiveDeleteWithDelta(id, 'restore')
}

export async function archiveHardDelete(id) {
  return archiveDeleteWithDelta(id, 'hardDelete')
}

export async function listArchiveMonths() {
  const db = await openDb()
  const tx = db.transaction(STORE_MONTHS, 'readonly')
  const store = tx.objectStore(STORE_MONTHS)
  const items = await new Promise((resolve, reject) => {
    const req = store.getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
  await txDone(tx)

  items.sort((a, b) => String(b.yearMonth).localeCompare(String(a.yearMonth)))
  return items
}

function buildRange({ status, yearMonth, cursor }) {
  const maxStr = '\uffff'

  if (yearMonth) {
    const lower = status ? [status, yearMonth, '', ''] : [yearMonth, '', '']
    const upper = cursor
      ? (status
        ? [status, yearMonth, cursor.archivedAt, String(cursor.id)]
        : [yearMonth, cursor.archivedAt, String(cursor.id)])
      : (status
        ? [status, yearMonth, maxStr, maxStr]
        : [yearMonth, maxStr, maxStr])

    // Include lower bound, exclude upper bound when cursor provided.
    return {
      indexName: status ? 'statusYmAtId' : 'ymAtId',
      range: IDBKeyRange.bound(lower, upper, false, Boolean(cursor))
    }
  }

  const lower = status ? [status, '', ''] : ['', '']
  const upper = cursor
    ? (status ? [status, cursor.archivedAt, String(cursor.id)] : [cursor.archivedAt, String(cursor.id)])
    : (status ? [status, maxStr, maxStr] : [maxStr, maxStr])

  return {
    indexName: status ? 'statusArchivedAtId' : 'archivedAtId',
    range: IDBKeyRange.bound(lower, upper, false, Boolean(cursor))
  }
}

export async function listArchivedTasks({ yearMonth = null, status = null, limit = 50, cursor = null } = {}) {
  const db = await openDb()
  const tx = db.transaction(STORE_ARCHIVES, 'readonly')
  const store = tx.objectStore(STORE_ARCHIVES)

  const { indexName, range } = buildRange({ status, yearMonth, cursor })
  const index = store.index(indexName)

  const items = []
  let nextCursor = null

  await new Promise((resolve, reject) => {
    const req = index.openCursor(range, 'prev')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const cur = req.result
      if (!cur) {
        resolve()
        return
      }

      items.push(cur.value)
      if (items.length >= limit) {
        const v = cur.value
        nextCursor = { archivedAt: v.archivedAt, id: v.id }
        resolve()
        return
      }

      cur.continue()
    }
  })

  await txDone(tx)
  return { items, nextCursor }
}

export async function listArchivedTasksByDueMonth({ yearMonth, status = null } = {}) {
  if (!yearMonth) return []
  const db = await openDb()
  const tx = db.transaction(STORE_ARCHIVES, 'readonly')
  const store = tx.objectStore(STORE_ARCHIVES)

  const index = store.index(status ? 'statusDueDateId' : 'dueDateId')
  const lower = status ? [status, `${yearMonth}-00`, ''] : [`${yearMonth}-00`, '']
  const upper = status ? [status, `${yearMonth}-\uffff`, '\uffff'] : [`${yearMonth}-\uffff`, '\uffff']
  const range = IDBKeyRange.bound(lower, upper, false, false)

  const items = []
  await new Promise((resolve, reject) => {
    const req = index.openCursor(range, 'next')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const cur = req.result
      if (!cur) {
        resolve()
        return
      }
      items.push(cur.value)
      cur.continue()
    }
  })

  await txDone(tx)
  return items
}

export async function exportArchiveDump() {
  const db = await openDb()
  const tx = db.transaction([STORE_ARCHIVES, STORE_MONTHS], 'readonly')
  const archivesStore = tx.objectStore(STORE_ARCHIVES)
  const monthsStore = tx.objectStore(STORE_MONTHS)

  const [archives, months] = await Promise.all([
    new Promise((resolve, reject) => {
      const req = archivesStore.getAll()
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => reject(req.error)
    }),
    new Promise((resolve, reject) => {
      const req = monthsStore.getAll()
      req.onsuccess = () => resolve(req.result || [])
      req.onerror = () => reject(req.error)
    })
  ])

  await txDone(tx)
  return { archives, months }
}

function buildMonthsFromArchives(archives) {
  const byMonth = new Map()
  for (const r of archives || []) {
    const ym = r?.yearMonth
    if (!ym) continue
    const entry = byMonth.get(ym) || { yearMonth: ym, year: Number(String(ym).slice(0, 4)), month: Number(String(ym).slice(5, 7)), total: 0, completed: 0, deleted: 0, updatedAt: new Date().toISOString() }
    entry.total += 1
    if (r.status === 'completed') entry.completed += 1
    if (r.status === 'deleted') entry.deleted += 1
    entry.updatedAt = new Date().toISOString()
    byMonth.set(ym, entry)
  }
  return Array.from(byMonth.values()).sort((a, b) => String(b.yearMonth).localeCompare(String(a.yearMonth)))
}

export async function clearArchiveData() {
  const db = await openDb()
  const tx = db.transaction([STORE_ARCHIVES, STORE_MONTHS], 'readwrite')
  tx.objectStore(STORE_ARCHIVES).clear()
  tx.objectStore(STORE_MONTHS).clear()
  await txDone(tx)
}

export async function importArchiveDump(dump) {
  const archives = Array.isArray(dump?.archives) ? dump.archives : []
  const months = Array.isArray(dump?.months) && dump.months.length > 0 ? dump.months : buildMonthsFromArchives(archives)

  const db = await openDb()
  const tx = db.transaction([STORE_ARCHIVES, STORE_MONTHS], 'readwrite')
  const archivesStore = tx.objectStore(STORE_ARCHIVES)
  const monthsStore = tx.objectStore(STORE_MONTHS)

  archivesStore.clear()
  monthsStore.clear()

  for (const r of archives) {
    // eslint-disable-next-line no-await-in-loop
    archivesStore.put(r)
  }
  for (const m of months) {
    // eslint-disable-next-line no-await-in-loop
    monthsStore.put(m)
  }

  await txDone(tx)
}
