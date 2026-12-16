require('dotenv').config()

const path = require('node:path')
const { spawnSync } = require('node:child_process')

const configuredUrl = process.env.DIRECT_URL || process.env.DATABASE_URL

if (configuredUrl && configuredUrl.includes('.neon.tech')) {
  process.env.DATABASE_URL = configuredUrl.replace('-pooler.', '.')
}

const prismaCli = path.join(__dirname, '..', 'node_modules', 'prisma', 'build', 'index.js')
const result = spawnSync(process.execPath, [prismaCli, ...process.argv.slice(2)], {
  cwd: path.join(__dirname, '..'),
  env: process.env,
  stdio: 'inherit',
})

if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}

process.exit(result.status ?? 1)
