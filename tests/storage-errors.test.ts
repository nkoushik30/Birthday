import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MongoNetworkError, MongoParseError, MongoServerError } from 'mongodb'
import { storageFailure } from '../lib/storage-errors'

test('publish diagnostics identify the Atlas problem without exposing provider details', async () => {
  const privateDetail = 'example-database-password'
  const cases = [
    [new MongoParseError(privateDetail), /connection string is invalid/],
    [new MongoServerError({ code: 8000, errmsg: `bad auth ${privateDetail}` }), /rejected the database login/],
    [new MongoServerError({ code: 13, errmsg: privateDetail }), /lacks permission/],
    [new MongoNetworkError(privateDetail), /Network Access/],
    [new MongoServerError({ code: 2, errmsg: privateDetail }), /temporarily unavailable/],
  ] as const

  for (const [error, expected] of cases) {
    const response = storageFailure(error)
    assert.equal(response.status, 503)
    const { error: message } = await response.json()
    assert.match(message, expected)
    assert.ok(!message.includes(privateDetail))
  }
})
