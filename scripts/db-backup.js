/**
 * Automated Database Backup Script for PostgreSQL
 * Usage: node scripts/db-backup.js
 */
import 'dotenv/config'
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

// Read server .env if DATABASE_URL is not set in current process environment
const serverEnvPath = path.join(rootDir, 'server', '.env')
let dbUrl = process.env.DATABASE_URL
if (!dbUrl && fs.existsSync(serverEnvPath)) {
  const envContent = fs.readFileSync(serverEnvPath, 'utf8')
  const match = envContent.match(/^DATABASE_URL=(.*)$/m)
  if (match) {
    dbUrl = match[1].trim()
  }
}

if (!dbUrl) {
  console.error('DATABASE_URL is not set. Please check server/.env')
  process.exit(1)
}

const backupDir = path.join(rootDir, 'backups')
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true })
}

const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const backupFile = path.join(backupDir, `backup_${timestamp}.sql`)

console.log(`Starting PostgreSQL backup...`)
console.log(`Destination: ${backupFile}`)

try {
  // Execute pg_dump
  execSync(`pg_dump "${dbUrl}" --clean --if-exists --no-owner --no-privileges -f "${backupFile}"`, {
    stdio: 'inherit',
    windowsHide: true,
  })

  const stats = fs.statSync(backupFile)
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(2)
  console.log(`Backup completed successfully! Size: ${sizeMb} MB (${stats.size} bytes)`)
} catch (error) {
  console.error(`Backup failed: ${error.message}`)
  console.log(`Ensure 'pg_dump' is installed and in your system PATH, or provide host/port credentials.`)
  process.exit(1)
}
