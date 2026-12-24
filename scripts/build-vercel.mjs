#!/usr/bin/env node
/**
 * Vercel production build script.
 *
 * 1. Builds the web app with Vite into dist/.
 * 2. Copies releases/girma-debug.apk to dist/girma.apk so Vercel serves the
 *    downloadable Android APK without putting it inside public/ (which would
 *    bundle the APK inside itself during Capacitor Android builds).
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const distDir = path.join(root, 'dist')
const apkSource = path.join(root, 'releases', 'girma-debug.apk')
const apkTarget = path.join(distDir, 'girma.apk')

const result = spawnSync('npx', ['vite', 'build'], { cwd: root, stdio: 'inherit' })
if (result.status !== 0) {
  process.exit(result.status ?? 1)
}

if (fs.existsSync(apkSource)) {
  fs.copyFileSync(apkSource, apkTarget)
  const sizeMb = (fs.statSync(apkTarget).size / 1024 / 1024).toFixed(1)
  console.log(`\nCopied APK for Vercel download: ${apkTarget} (${sizeMb} MB)`)
} else {
  console.warn(`\nWarning: ${apkSource} not found; skipping dist/girma.apk`)
}
