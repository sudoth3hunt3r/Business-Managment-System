/**
 * s3.js — S3 read/write helper
 *
 * In production:  reads/writes JSON files to AWS S3
 * In local dev:   falls back to ./local-data/ folder so you can run without AWS
 *
 * S3 key structure:
 *   sales/year=YYYY/month=MM/sale_{uuid}.json
 *   purchases/year=YYYY/month=MM/purchase_{uuid}.json
 *   customers/customer_{uuid}.json
 *   inventory/inventory_state.json
 */

import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'
import { readFile, writeFile, mkdir, readdir } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const LOCAL_DATA_DIR = path.join(__dirname, '../../local-data')

// ── Detect mode ────────────────────────────────────────────────────────────────
const IS_LOCAL = !process.env.S3_BUCKET || process.env.NODE_ENV === 'development'
const BUCKET   = process.env.S3_BUCKET
const REGION   = process.env.AWS_REGION || 'ap-southeast-1'

let s3Client
if (!IS_LOCAL) {
  s3Client = new S3Client({ region: REGION })
}

// ── Helpers ────────────────────────────────────────────────────────────────────

/** Build a partitioned S3 key for time-series records */
export function buildKey(collection, id) {
  const now   = new Date()
  const year  = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')

  if (collection === 'customers' || collection === 'inventory') {
    return `${collection}/${collection === 'inventory' ? 'inventory_state' : `customer_${id}`}.json`
  }
  return `${collection}/year=${year}/month=${month}/${collection.slice(0, -1)}_${id}.json`
}

// ── Write a single record ──────────────────────────────────────────────────────
export async function putRecord(collection, id, data) {
  const key     = buildKey(collection, id)
  const payload = JSON.stringify(data, null, 2)

  if (IS_LOCAL) {
    const localDir = path.join(LOCAL_DATA_DIR, path.dirname(key))
    await mkdir(localDir, { recursive: true })
    await writeFile(path.join(LOCAL_DATA_DIR, key), payload, 'utf8')
    console.log(`[local-s3] wrote → ${key}`)
    return key
  }

  await s3Client.send(new PutObjectCommand({
    Bucket:      BUCKET,
    Key:         key,
    Body:        payload,
    ContentType: 'application/json'
  }))
  console.log(`[s3] wrote → s3://${BUCKET}/${key}`)
  return key
}

// ── Read a single record ───────────────────────────────────────────────────────
export async function getRecord(key) {
  if (IS_LOCAL) {
    const localPath = path.join(LOCAL_DATA_DIR, key)
    if (!existsSync(localPath)) return null
    const raw = await readFile(localPath, 'utf8')
    return JSON.parse(raw)
  }

  try {
    const response = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }))
    const raw = await response.Body.transformToString()
    return JSON.parse(raw)
  } catch (err) {
    if (err.name === 'NoSuchKey') return null
    throw err
  }
}

// ── List all records in a collection ──────────────────────────────────────────
export async function listRecords(collection, { year, month } = {}) {
  let prefix = `${collection}/`
  if (year)  prefix += `year=${year}/`
  if (month) prefix += `month=${String(month).padStart(2, '0')}/`

  if (IS_LOCAL) {
    const localDir = path.join(LOCAL_DATA_DIR, prefix)
    if (!existsSync(localDir)) return []

    const files = await readdir(localDir, { recursive: true })
    const records = []
    for (const file of files) {
      if (!file.endsWith('.json')) continue
      const raw = await readFile(path.join(localDir, file), 'utf8')
      try { records.push(JSON.parse(raw)) } catch { /* skip malformed */ }
    }
    return records
  }

  // S3 — paginate through all matching keys
  const records = []
  let continuationToken

  do {
    const response = await s3Client.send(new ListObjectsV2Command({
      Bucket:            BUCKET,
      Prefix:            prefix,
      ContinuationToken: continuationToken
    }))

    for (const obj of response.Contents || []) {
      const record = await getRecord(obj.Key)
      if (record) records.push(record)
    }

    continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined
  } while (continuationToken)

  return records
}
