import { describe, expect, it } from 'vitest'
import { readServerEnv } from '../../src/utils/env.server'

describe('readServerEnv', () => {
  it('normalizes trailing slashes and keeps the token build-only and optional', () => {
    expect(readServerEnv({ PB_URL: 'https://pb.example.test/', R2_URL: 'https://assets.example.test/cdn/' })).toEqual({
      pbUrl: 'https://pb.example.test',
      r2Url: 'https://assets.example.test/cdn',
      pbToken: undefined,
    })
    expect(
      readServerEnv({
        PB_URL: 'https://pb.example.test',
        R2_URL: 'https://assets.example.test',
        PB_TOKEN: 'secret-value-that-must-not-leak',
      }).pbToken
    ).toBe('secret-value-that-must-not-leak')
  })

  it('rejects missing, placeholder and insecure values with variable names only', () => {
    expect(() => readServerEnv({ R2_URL: 'https://assets.example.test' })).toThrow(/PB_URL/)
    expect(() => readServerEnv({ PB_URL: 'https://pb.example.test' })).toThrow(/R2_URL/)
    expect(() =>
      readServerEnv({ PB_URL: 'https://your-pocketbase.example', R2_URL: 'https://assets.example.test' })
    ).toThrow(/PB_URL/)
    expect(() =>
      readServerEnv({
        PB_URL: 'https://pb.example.test',
        R2_URL: 'https://assets.example.test',
        PB_TOKEN: 'replace-with-a-build-only-token',
      })
    ).toThrow(/PB_TOKEN/)

    let message = ''
    try {
      readServerEnv({
        PB_URL: 'http://pb.example.test',
        R2_URL: 'https://assets.example.test',
        PB_TOKEN: 'very-private-token',
      })
    } catch (error) {
      message = error instanceof Error ? error.message : ''
    }
    expect(message).toContain('PB_URL')
    expect(message).not.toContain('very-private-token')
  })
})
