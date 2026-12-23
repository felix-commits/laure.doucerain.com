import { describe, expect, it } from 'vitest'
import { AssetUrlError, resolveR2AssetUrl } from '../../src/utils/assetUrl'

const bases = {
  pbUrl: 'https://pb.example.test',
  r2Url: 'https://assets.example.test',
  collectionId: 'pbc_123',
  recordId: 'AC00001234',
}

describe('resolveR2AssetUrl', () => {
  it('maps a PocketBase file URL to the configured R2 host and normalizes trailing slashes', () => {
    expect(
      resolveR2AssetUrl({
        ...bases,
        pbUrl: 'https://pb.example.test/',
        r2Url: 'https://assets.example.test/cdn/',
        imageUrl: 'https://pb.example.test/api/files/photos/AC00001234/photo_abc123.jpg',
      })
    ).toBe('https://assets.example.test/cdn/pbc_123/AC00001234/photo_abc123.jpg')
  })

  it('supports a PocketBase base path', () => {
    expect(
      resolveR2AssetUrl({
        ...bases,
        pbUrl: 'https://pb.example.test/base/',
        imageUrl: 'https://pb.example.test/base/api/files/photos/AC00001234/photo_abc123.jpg',
      })
    ).toBe('https://assets.example.test/pbc_123/AC00001234/photo_abc123.jpg')
  })

  it.each([
    ['unexpected origin', 'https://evil.example.test/api/files/photos/AC00001234/photo_abc123.jpg'],
    ['traversal', 'https://pb.example.test/api/files/photos/AC00001234/../secret.jpg'],
    ['encoded traversal', 'https://pb.example.test/api/files/photos/AC00001234/%2e%2e/secret.jpg'],
    ['encoded slash', 'https://pb.example.test/api/files/photos/AC00001234/photo%2Fabc.jpg'],
    ['backslash', 'https://pb.example.test/api/files/photos/AC00001234/photo\\abc.jpg'],
    ['missing filename', 'https://pb.example.test/api/files/photos/AC00001234/'],
    ['extra segment', 'https://pb.example.test/api/files/photos/AC00001234/sub/photo_abc123.jpg'],
    ['query string', 'https://pb.example.test/api/files/photos/AC00001234/photo_abc123.jpg?download=1'],
    ['wrong collection', 'https://pb.example.test/api/files/other/AC00001234/photo_abc123.jpg'],
    ['malformed percent encoding', 'https://pb.example.test/api/files/photos/AC00001234/%ZZ.jpg'],
  ])('rejects %s', (_label, imageUrl) => {
    expect(() => resolveR2AssetUrl({ ...bases, imageUrl })).toThrow(AssetUrlError)
  })

  it('rejects a record id mismatch', () => {
    expect(() =>
      resolveR2AssetUrl({ ...bases, imageUrl: 'https://pb.example.test/api/files/photos/OTHER/photo_abc123.jpg' })
    ).toThrow(/ne correspond pas/)
  })

  it('rejects unsafe collection or record identifiers', () => {
    expect(() =>
      resolveR2AssetUrl({
        ...bases,
        collectionId: '../bad',
        imageUrl: 'https://pb.example.test/api/files/photos/AC00001234/photo_abc123.jpg',
      })
    ).toThrow(AssetUrlError)
  })
})
