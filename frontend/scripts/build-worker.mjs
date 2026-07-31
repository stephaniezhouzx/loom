import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outputPath = resolve(projectRoot, 'dist/server/index.js')

mkdirSync(dirname(outputPath), { recursive: true })
copyFileSync(resolve(projectRoot, 'worker/index.js'), outputPath)
