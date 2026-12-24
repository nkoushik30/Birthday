import { MongoNetworkError, MongoParseError, MongoServerError, MongoServerSelectionError } from 'mongodb'
import { AppError, fail } from './access'

function databaseMessage(error: unknown): string | undefined {
  if (error instanceof MongoParseError) {
    return 'The MongoDB connection string is invalid. Copy it from Atlas → Connect → Drivers, URL-encode the database password, and redeploy.'
  }
  if (error instanceof MongoServerError) {
    if (error.code === 18 || (error.code === 8000 && /auth/i.test(error.message))) {
      return 'Atlas rejected the database login. Check the database username and password in MONGODB_URI, then redeploy.'
    }
    if (error.code === 13) {
      return 'The Atlas database user lacks permission. Grant readWrite access to the database in MONGODB_DATABASE.'
    }
  }
  if (error instanceof Error && 'syscall' in error && error.syscall === 'querySrv') {
    return 'The MongoDB cluster hostname could not be resolved. Check that MONGODB_URI uses the hostname shown in Atlas → Connect → Drivers.'
  }
  if (error instanceof MongoServerSelectionError || error instanceof MongoNetworkError) {
    return 'WishWithMe could not reach Atlas. Check that the cluster is active and Atlas Network Access allows your Vercel deployment to connect.'
  }
  return undefined
}

export function storageFailure(error: unknown) {
  const message = databaseMessage(error)
  if (!message) return fail(error)
  // MongoDB can include connection details in its raw errors. Log only a class and numeric code.
  const code = error instanceof MongoServerError && typeof error.code === 'number' ? error.code : undefined
  console.error('WishWithMe MongoDB operation failed:', error instanceof Error ? error.name : 'error', code ?? '')
  return fail(new AppError(503, message))
}
