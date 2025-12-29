import { describe, it, expect, beforeAll } from 'vitest'
import path from 'node:path'
import fs from 'node:fs'
import { CDMetadataReader } from '../src/cd-metadata-reader.js'

const TEST_MUSIC_DIR = path.join(process.cwd(), 'test_music')
const TEST_FILE = path.join(TEST_MUSIC_DIR, 'test_song.mp3')
const TEST_FILE_WITH_ARTWORK = path.join(
  TEST_MUSIC_DIR,
  'test_with_artwork.mp3'
)

describe('CDMetadataReader', () => {
  let reader: CDMetadataReader

  beforeAll(() => {
    reader = new CDMetadataReader()
  })

  describe('readSingleFile', () => {
    it('단일 파일의 메타데이터를 읽을 수 있다', async () => {
      const metadata = await reader.readSingleFile(TEST_FILE)

      expect(metadata).not.toBeNull()
      expect(metadata?.title).toBe('Test Song')
      expect(metadata?.artist).toBe('Test Artist')
      expect(metadata?.album).toBe('Test Album')
      expect(metadata?.genre).toBe('Electronic')
      expect(metadata?.track).toBe(1)
      expect(metadata?.totalTracks).toBe(10)
    })

    it('존재하지 않는 파일은 null을 반환한다', async () => {
      const metadata = await reader.readSingleFile('/nonexistent/file.mp3')

      expect(metadata).toBeNull()
    })

    it('앨범아트가 있는 파일을 감지한다', async () => {
      const metadata = await reader.readSingleFile(TEST_FILE_WITH_ARTWORK)

      expect(metadata).not.toBeNull()
      expect(metadata?.hasArtwork).toBe(true)
      expect(metadata?.artworkCount).toBeGreaterThan(0)
    })
  })

  describe('readDirectory', () => {
    it('디렉토리의 모든 오디오 파일을 읽을 수 있다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)

      expect(tracks.length).toBeGreaterThan(0)
      expect(tracks[0].title).toBeDefined()
    })

    it('트랙 번호로 정렬된다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)

      for (let i = 1; i < tracks.length; i++) {
        const prevTrack = tracks[i - 1].track || 0
        const currTrack = tracks[i].track || 0
        expect(currTrack).toBeGreaterThanOrEqual(prevTrack)
      }
    })

    it('존재하지 않는 디렉토리는 빈 배열을 반환한다', async () => {
      const tracks = await reader.readDirectory('/nonexistent/directory')

      expect(tracks).toEqual([])
    })
  })

  describe('getAlbumInfo', () => {
    it('트랙 목록에서 앨범 정보를 생성한다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)
      const albumInfo = reader.getAlbumInfo(tracks)

      expect(albumInfo).not.toBeNull()
      expect(albumInfo?.album).toBeDefined()
      expect(albumInfo?.artist).toBeDefined()
      expect(albumInfo?.totalTracks).toBe(tracks.length)
      expect(albumInfo?.tracks).toEqual(tracks)
    })

    it('빈 트랙 목록은 null을 반환한다', () => {
      const albumInfo = reader.getAlbumInfo([])

      expect(albumInfo).toBeNull()
    })
  })

  describe('extractAlbumArt', () => {
    const OUTPUT_DIR = path.join(TEST_MUSIC_DIR, 'test_artwork_output')

    it('앨범아트를 추출하여 저장한다', async () => {
      const savedPaths = await reader.extractAlbumArt(
        TEST_FILE_WITH_ARTWORK,
        OUTPUT_DIR
      )

      expect(savedPaths.length).toBeGreaterThan(0)
      expect(fs.existsSync(savedPaths[0])).toBe(true)

      // cleanup
      fs.rmSync(OUTPUT_DIR, { recursive: true, force: true })
    })

    it('앨범아트가 없는 파일은 빈 배열을 반환한다', async () => {
      const savedPaths = await reader.extractAlbumArt(TEST_FILE, OUTPUT_DIR)

      expect(savedPaths).toEqual([])
    })
  })

  describe('exportToJSON', () => {
    it('JSON 문자열을 반환한다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)
      const json = reader.exportToJSON(tracks)

      expect(() => JSON.parse(json)).not.toThrow()

      const parsed = JSON.parse(json)
      expect(Array.isArray(parsed)).toBe(true)
    })

    it('파일로 저장할 수 있다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)
      const outputPath = path.join(TEST_MUSIC_DIR, 'test_output.json')

      reader.exportToJSON(tracks, { outputPath })

      expect(fs.existsSync(outputPath)).toBe(true)

      // cleanup
      fs.unlinkSync(outputPath)
    })
  })

  describe('exportToCSV', () => {
    it('CSV 문자열을 반환한다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)
      const csv = reader.exportToCSV(tracks)

      expect(csv).toContain('Track,Title,Artist')
      expect(csv.split('\n').length).toBeGreaterThan(1)
    })

    it('파일로 저장할 수 있다', async () => {
      const tracks = await reader.readDirectory(TEST_MUSIC_DIR)
      const outputPath = path.join(TEST_MUSIC_DIR, 'test_output.csv')

      reader.exportToCSV(tracks, outputPath)

      expect(fs.existsSync(outputPath)).toBe(true)

      // cleanup
      fs.unlinkSync(outputPath)
    })
  })
})
