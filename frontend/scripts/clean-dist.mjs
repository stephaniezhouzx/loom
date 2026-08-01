import { rmSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const distPath = resolve(projectRoot, 'dist')

if (basename(distPath) !== 'dist' || dirname(distPath) !== projectRoot) {
  throw new Error('Refusing to clean an unexpected build directory.')
}

rmSync(distPath, { recursive: true, force: true })
