// This preload only runs in Playwright's Next.js process.
import { readFileSync } from 'node:fs'
import { Agent, Dispatcher, setGlobalDispatcher } from 'undici'
import { clockFile, fixtureOrigin, storeHost } from './fixture-env.mjs'
class FixtureDispatcher extends Dispatcher {
  #agent = new Agent()
  dispatch(options, handler) {
    if (String(options.origin) === storeHost) {
      return this.#agent.dispatch({ ...options, origin: fixtureOrigin, path: '/object' + options.path }, handler)
    }
    return this.#agent.dispatch(options, handler)
  }
  close(...args) { return this.#agent.close(...args) }
  destroy(...args) { return this.#agent.destroy(...args) }
}
setGlobalDispatcher(new FixtureDispatcher())
const realNow = Date.now.bind(Date)
Date.now = () => {
  try {
    const offset = Number(readFileSync(clockFile, 'utf8'))
    return realNow() + (Number.isFinite(offset) ? offset : 0)
  } catch { return realNow() }
}
