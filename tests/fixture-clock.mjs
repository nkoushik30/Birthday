// Loaded only by the Playwright-managed Next.js process.
import { readFileSync } from 'node:fs'
import { clockFile } from './fixture-env.mjs'
const realNow = Date.now.bind(Date)
Date.now = () => {
  try {
    const offset = Number(readFileSync(clockFile, 'utf8'))
    return realNow() + (Number.isFinite(offset) ? offset : 0)
  } catch { return realNow() }
}
