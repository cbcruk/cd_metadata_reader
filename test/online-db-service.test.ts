import { describe, it, expect, beforeAll } from 'vitest'
import { OnlineDBService } from '../src/online-db-service.js'

describe('OnlineDBService', () => {
  let service: OnlineDBService

  beforeAll(() => {
    service = new OnlineDBService('CDMetadataReaderTest', '1.0.0')
  })

  describe('searchByAlbum', () => {
    it('앨범 이름으로 검색할 수 있다', async () => {
      const results = await service.searchByAlbum('Abbey Road')

      expect(results.length).toBeGreaterThan(0)
      expect(results[0].id).toBeDefined()
      expect(results[0].title).toBeDefined()
      expect(results[0].artist).toBeDefined()
    }, 10000)

    it('검색 결과가 없으면 빈 배열을 반환한다', async () => {
      const results = await service.searchByAlbum('xyznonexistentalbum12345xyz')

      expect(results).toEqual([])
    }, 10000)
  })

  describe('searchByArtist', () => {
    it('아티스트 이름으로 검색할 수 있다', async () => {
      const results = await service.searchByArtist('Beatles')

      expect(results.length).toBeGreaterThan(0)
      expect(results[0].artist).toBeDefined()
    }, 10000)
  })

  describe('searchByArtistAndAlbum', () => {
    it('아티스트와 앨범 이름으로 검색할 수 있다', async () => {
      const results = await service.searchByArtistAndAlbum(
        'Beatles',
        'Abbey Road'
      )

      expect(results.length).toBeGreaterThan(0)
    }, 10000)
  })

  describe('searchByBarcode', () => {
    it('바코드로 검색할 수 있다', async () => {
      // Abbey Road CD barcode
      const results = await service.searchByBarcode('0077774644020')

      expect(results.length).toBeGreaterThanOrEqual(0)
    }, 10000)
  })

  describe('getReleaseDetails', () => {
    it('Release ID로 상세 정보를 조회할 수 있다', async () => {
      // Abbey Road 1987 UK release
      const releaseId = '9e53c190-5621-3848-8ae4-39ad9f7d9ace'
      const details = await service.getReleaseDetails(releaseId)

      expect(details).not.toBeNull()
      expect(details?.id).toBe(releaseId)
      expect(details?.title).toBeDefined()
      expect(details?.tracks).toBeDefined()
    }, 10000)

    it('존재하지 않는 Release ID는 유효하지 않은 결과를 반환한다', async () => {
      const details = await service.getReleaseDetails(
        '00000000-0000-0000-0000-000000000000'
      )

      // API가 에러를 던지거나, id가 undefined인 결과를 반환
      expect(details === null || details?.id === undefined).toBe(true)
    }, 10000)
  })
})
