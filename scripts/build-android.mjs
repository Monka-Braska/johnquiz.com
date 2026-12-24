#!/usr/bin/env node
/**
 * Builds the Girma Android APK.
 *
 * 1. Builds the web app with the native custom-scheme Spotify redirect URI.
 * 2. Copies the build into the Capacitor Android project.
 * 3. Builds the debug APK with Gradle and copies it to releases/.
 *
 * Requirements: JDK 21, Android SDK (ANDROID_HOME or ~/Android/Sdk).
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const androidDir = path.join(root, 'android')
const releaseDir = path.join(root, 'releases')
const sdkDir =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  path.join(os.homedir(), 'Android', 'Sdk')

const env = {
  ...process.env,
  ANDROID_HOME: sdkDir,
  ANDROID_SDK_ROOT: sdkDir,
  // Spotify allows a custom scheme for mobile apps and rejects localhost / non-HTTPS web origins.
  VITE_SPOTIFY_REDIRECT_URI: 'girma://callback',
}

function run(command, args, cwd = root) {
  console.log(`\n$ ${command} ${args.join(' ')}`)
  const result = spawnSync(command, args, { cwd, env, stdio: 'inherit' })
  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

if (!fs.existsSync(androidDir)) {
  console.log('Android project is missing. Run: npx cap add android')
  process.exit(1)
}

run('npx', ['vite', 'build'], root)
run('npx', ['cap', 'sync', 'android'], root)
run('./gradlew', ['assembleDebug'], androidDir)

const apkSource = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')
if (!fs.existsSync(apkSource)) {
  console.error('APK was not created:', apkSource)
  process.exit(1)
}
fs.mkdirSync(releaseDir, { recursive: true })
const apkTarget = path.join(releaseDir, 'girma-debug.apk')
fs.copyFileSync(apkSource, apkTarget)
const sizeMb = (fs.statSync(apkTarget).size / 1024 / 1024).toFixed(1)
console.log(`\nAPK ready: ${apkTarget} (${sizeMb} MB)`)
