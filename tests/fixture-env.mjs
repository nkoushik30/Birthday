export const fixturePort = 3102
export const appPort = 3101
export const dbPort = 3103
export const appOrigin = `http://localhost:${appPort}`
export const fixtureOrigin = `http://127.0.0.1:${fixturePort}`
export const mongoBase = `mongodb://127.0.0.1:${dbPort}/?directConnection=true`
export const mongoUri = mongoBase + '&replicaSet=wishwithme'
export const mongoDatabase = 'wishwithme_e2e'
export const password = 'fixture-password-for-tests'
export const sessionSecret = 'local-fixture-session-secret-never-use-in-production'
export const cronSecret = 'local-fixture-cleanup-secret'
export const clockFile = '.mongodb-test/clock'
