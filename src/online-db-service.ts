import { MusicBrainzApi } from 'musicbrainz-api'
import type { MusicBrainzResult } from './types.js'

export class OnlineDBService {
  private mbApi: MusicBrainzApi

  constructor(
    appName = 'CDMetadataReader',
    appVersion = '1.0.0',
    contact?: string
  ) {
    this.mbApi = new MusicBrainzApi({
      appName,
      appVersion,
      appContactInfo: contact || 'https://github.com/user/cd-metadata-reader',
    })
  }

  async searchByArtistAndAlbum(
    artist: string,
    album: string
  ): Promise<MusicBrainzResult[]> {
    try {
      const query = `artist:"${artist}" AND release:"${album}"`
      const result = await this.mbApi.search('release', { query, limit: 5 })

      return result.releases.map((release) => ({
        id: release.id,
        title: release.title,
        artist: release['artist-credit']?.[0]?.name || '알 수 없음',
        date: release.date,
        country: release.country,
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('MusicBrainz 검색 실패:', message)
      return []
    }
  }

  async searchByAlbum(album: string): Promise<MusicBrainzResult[]> {
    try {
      const result = await this.mbApi.search('release', {
        query: `release:"${album}"`,
        limit: 10,
      })

      return result.releases.map((release) => ({
        id: release.id,
        title: release.title,
        artist: release['artist-credit']?.[0]?.name || '알 수 없음',
        date: release.date,
        country: release.country,
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('MusicBrainz 앨범 검색 실패:', message)
      return []
    }
  }

  async searchByArtist(artist: string): Promise<MusicBrainzResult[]> {
    try {
      const result = await this.mbApi.search('release', {
        query: `artist:"${artist}"`,
        limit: 20,
      })

      return result.releases.map((release) => ({
        id: release.id,
        title: release.title,
        artist: release['artist-credit']?.[0]?.name || '알 수 없음',
        date: release.date,
        country: release.country,
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('MusicBrainz 아티스트 검색 실패:', message)
      return []
    }
  }

  async getReleaseDetails(
    releaseId: string
  ): Promise<MusicBrainzResult | null> {
    try {
      const release = await this.mbApi.lookup('release', releaseId, [
        'recordings',
        'artist-credits',
      ])

      const tracks = release.media?.[0]?.tracks?.map((track) => ({
        position: track.position,
        title: track.title,
        duration: track.length ? Math.round(track.length / 1000) : undefined,
      }))

      return {
        id: release.id,
        title: release.title,
        artist: release['artist-credit']?.[0]?.name || '알 수 없음',
        date: release.date,
        country: release.country,
        tracks,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('MusicBrainz 상세 정보 조회 실패:', message)
      return null
    }
  }

  async searchByBarcode(barcode: string): Promise<MusicBrainzResult[]> {
    try {
      const result = await this.mbApi.search('release', {
        query: `barcode:${barcode}`,
        limit: 5,
      })

      return result.releases.map((release) => ({
        id: release.id,
        title: release.title,
        artist: release['artist-credit']?.[0]?.name || '알 수 없음',
        date: release.date,
        country: release.country,
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('MusicBrainz 바코드 검색 실패:', message)
      return []
    }
  }

  async searchByCatalogNumber(
    catalogNumber: string
  ): Promise<MusicBrainzResult[]> {
    try {
      const result = await this.mbApi.search('release', {
        query: `catno:${catalogNumber}`,
        limit: 5,
      })

      return result.releases.map((release) => ({
        id: release.id,
        title: release.title,
        artist: release['artist-credit']?.[0]?.name || '알 수 없음',
        date: release.date,
        country: release.country,
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('MusicBrainz 카탈로그 번호 검색 실패:', message)
      return []
    }
  }

  printSearchResults(results: MusicBrainzResult[]): void {
    if (results.length === 0) {
      console.log('검색 결과가 없습니다.')
      return
    }

    console.log('\n' + '='.repeat(60))
    console.log(`MusicBrainz 검색 결과 (${results.length}건)`)
    console.log('='.repeat(60))

    results.forEach((result, index) => {
      console.log(`\n[${index + 1}] ${result.title}`)
      console.log(`    아티스트: ${result.artist}`)
      if (result.date) console.log(`    발매일: ${result.date}`)
      if (result.country) console.log(`    국가: ${result.country}`)
      console.log(`    MusicBrainz ID: ${result.id}`)
    })
  }

  printReleaseDetails(result: MusicBrainzResult): void {
    console.log('\n' + '*'.repeat(60))
    console.log(`앨범: ${result.title}`)
    console.log('*'.repeat(60))
    console.log(`아티스트: ${result.artist}`)

    if (result.date) console.log(`발매일: ${result.date}`)
    if (result.country) console.log(`국가: ${result.country}`)

    console.log(`MusicBrainz ID: ${result.id}`)

    if (result.tracks && result.tracks.length > 0) {
      console.log('\n트랙 목록:')

      result.tracks.forEach((track) => {
        const duration = track.duration
          ? ` (${Math.floor(track.duration / 60)}:${(track.duration % 60)
              .toString()
              .padStart(2, '0')})`
          : ''
        console.log(
          `  ${track.position.toString().padStart(2, '0')}. ${
            track.title
          }${duration}`
        )
      })
    }
  }
}
