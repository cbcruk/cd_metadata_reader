import fs from 'node:fs'
import path from 'node:path'
import * as mm from 'music-metadata'
import type { TrackMetadata, AlbumInfo, ExportOptions } from './types.js'

export class CDMetadataReader {
  private supportedFormats = [
    '.mp3',
    '.flac',
    '.wav',
    '.m4a',
    '.aac',
    '.ogg',
    '.wma',
    '.aiff',
    '.ape',
  ]

  async readSingleFile(filePath: string): Promise<TrackMetadata | null> {
    try {
      if (!fs.existsSync(filePath)) {
        throw new Error(`파일을 찾을 수 없습니다: ${filePath}`)
      }

      const metadata = await mm.parseFile(filePath)

      return this.formatMetadata(metadata, filePath)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)

      console.error(`메타데이터 읽기 실패: ${filePath}`, message)

      return null
    }
  }

  async readDirectory(dirPath: string): Promise<TrackMetadata[]> {
    try {
      if (!fs.existsSync(dirPath)) {
        throw new Error(`디렉토리를 찾을 수 없습니다: ${dirPath}`)
      }

      const files = fs.readdirSync(dirPath)
      const audioFiles = files.filter((file) =>
        this.supportedFormats.includes(path.extname(file).toLowerCase())
      )

      const results: TrackMetadata[] = []

      for (const file of audioFiles) {
        const filePath = path.join(dirPath, file)
        const metadata = await this.readSingleFile(filePath)
        if (metadata) {
          results.push(metadata)
        }
      }

      return results.sort((a, b) => {
        const trackA = a.track || 0
        const trackB = b.track || 0
        return trackA - trackB
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('디렉토리 읽기 실패:', message)
      return []
    }
  }

  getAlbumInfo(tracks: TrackMetadata[]): AlbumInfo | null {
    if (tracks.length === 0) return null

    const firstTrack = tracks[0]
    const totalSeconds = tracks.reduce((total, track) => {
      return total + (track.durationSeconds || 0)
    }, 0)

    return {
      album: firstTrack.album,
      artist: firstTrack.albumArtist,
      date: firstTrack.date,
      genre: firstTrack.genre,
      totalTracks: tracks.length,
      totalDuration: this.formatDuration(totalSeconds),
      totalDurationSeconds: totalSeconds,
      tracks,
    }
  }

  private formatMetadata(
    metadata: mm.IAudioMetadata,
    filePath: string
  ): TrackMetadata {
    const common = metadata.common
    const format = metadata.format

    return {
      fileName: path.basename(filePath),
      filePath: filePath,
      fileSize: this.formatFileSize(fs.statSync(filePath).size),

      title: common.title || '제목 없음',
      artist: common.artist || '아티스트 없음',
      album: common.album || '앨범 없음',
      albumArtist: common.albumartist || common.artist || '앨범 아티스트 없음',
      date: common.date || common.year?.toString() || '날짜 없음',
      genre: common.genre ? common.genre.join(', ') : '장르 없음',

      track: common.track?.no || null,
      totalTracks: common.track?.of || null,
      disc: common.disk?.no || null,
      totalDiscs: common.disk?.of || null,

      duration: this.formatDuration(format.duration),
      durationSeconds: format.duration || null,
      bitrate: format.bitrate
        ? `${Math.round(format.bitrate / 1000)} kbps`
        : '알 수 없음',
      sampleRate: format.sampleRate ? `${format.sampleRate} Hz` : '알 수 없음',
      channels: format.numberOfChannels || '알 수 없음',
      codec: format.codec || '알 수 없음',
      container: format.container || '알 수 없음',

      comment: common.comment ? common.comment.join(' ') : null,
      composer: common.composer ? common.composer.join(', ') : null,
      conductor: common.conductor?.[0] || null,
      lyricist: common.lyricist ? common.lyricist.join(', ') : null,

      hasArtwork: !!(common.picture && common.picture.length > 0),
      artworkCount: common.picture?.length || 0,
    }
  }

  private formatDuration(seconds?: number): string {
    if (!seconds) return '알 수 없음'

    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)

    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes'

    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
  }

  async extractAlbumArt(
    filePath: string,
    outputDir = './artwork'
  ): Promise<string[]> {
    const savedPaths: string[] = []

    try {
      const metadata = await mm.parseFile(filePath)
      const pictures = metadata.common.picture

      if (!pictures || pictures.length === 0) {
        console.log('앨범아트를 찾을 수 없습니다.')
        return savedPaths
      }

      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true })
      }

      pictures.forEach((picture, index) => {
        const ext = picture.format.split('/')[1] || 'jpg'
        const fileName = `album_art_${index + 1}.${ext}`
        const outputPath = path.join(outputDir, fileName)

        fs.writeFileSync(outputPath, picture.data)
        savedPaths.push(outputPath)
        console.log(`앨범아트 저장됨: ${outputPath}`)
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('앨범아트 추출 실패:', message)
    }

    return savedPaths
  }

  exportToJSON(
    data: TrackMetadata[] | AlbumInfo,
    options: Partial<ExportOptions> = {}
  ): string {
    const { outputPath, pretty = true } = options

    const json = pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data)

    if (outputPath) {
      fs.writeFileSync(outputPath, json, 'utf-8')
      console.log(`JSON 파일 저장됨: ${outputPath}`)
    }

    return json
  }

  exportToCSV(tracks: TrackMetadata[], outputPath?: string): string {
    const headers = [
      'Track',
      'Title',
      'Artist',
      'Album',
      'Album Artist',
      'Duration',
      'Genre',
      'Date',
      'Codec',
      'Bitrate',
      'File Name',
    ]

    const rows = tracks.map((track) => [
      track.track?.toString() || '',
      `"${track.title.replace(/"/g, '""')}"`,
      `"${track.artist.replace(/"/g, '""')}"`,
      `"${track.album.replace(/"/g, '""')}"`,
      `"${track.albumArtist.replace(/"/g, '""')}"`,
      track.duration,
      `"${track.genre.replace(/"/g, '""')}"`,
      track.date,
      track.codec,
      track.bitrate,
      `"${track.fileName.replace(/"/g, '""')}"`,
    ])

    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join(
      '\n'
    )

    if (outputPath) {
      fs.writeFileSync(outputPath, csv, 'utf-8')
      console.log(`CSV 파일 저장됨: ${outputPath}`)
    }

    return csv
  }

  printMetadata(metadata: TrackMetadata): void {
    console.log('\n' + '='.repeat(60))
    console.log(`${metadata.title}`)
    console.log('='.repeat(60))
    console.log(`파일명: ${metadata.fileName}`)
    console.log(`경로: ${metadata.filePath}`)
    console.log(`크기: ${metadata.fileSize}`)
    console.log('')
    console.log(`아티스트: ${metadata.artist}`)
    console.log(`앨범: ${metadata.album}`)
    console.log(`앨범 아티스트: ${metadata.albumArtist}`)
    console.log(`날짜: ${metadata.date}`)
    console.log(`장르: ${metadata.genre}`)

    if (metadata.track) {
      const trackInfo = metadata.totalTracks
        ? `${metadata.track}/${metadata.totalTracks}`
        : metadata.track.toString()

      console.log(`트랙: ${trackInfo}`)
    }

    if (metadata.disc && metadata.disc > 1) {
      const discInfo = metadata.totalDiscs
        ? `${metadata.disc}/${metadata.totalDiscs}`
        : metadata.disc.toString()

      console.log(`디스크: ${discInfo}`)
    }

    console.log('')
    console.log(`재생시간: ${metadata.duration}`)
    console.log(`비트레이트: ${metadata.bitrate}`)
    console.log(`샘플레이트: ${metadata.sampleRate}`)
    console.log(`채널: ${metadata.channels}`)
    console.log(`코덱: ${metadata.codec}`)
    console.log(`컨테이너: ${metadata.container}`)

    if (metadata.hasArtwork) {
      console.log(`앨범아트: ${metadata.artworkCount}개`)
    }

    if (metadata.composer) {
      console.log(`작곡가: ${metadata.composer}`)
    }

    if (metadata.conductor) {
      console.log(`지휘자: ${metadata.conductor}`)
    }

    if (metadata.comment) {
      console.log(`코멘트: ${metadata.comment}`)
    }
  }

  printAlbumSummary(albumInfo: AlbumInfo): void {
    console.log('\n' + '*'.repeat(60))
    console.log(`앨범 정보: ${albumInfo.album}`)
    console.log('*'.repeat(60))
    console.log(`아티스트: ${albumInfo.artist}`)
    console.log(`발매일: ${albumInfo.date}`)
    console.log(`장르: ${albumInfo.genre}`)
    console.log(`총 트랙 수: ${albumInfo.totalTracks}곡`)
    console.log(`총 재생시간: ${albumInfo.totalDuration}`)
    console.log('')

    console.log('트랙 목록:')
    albumInfo.tracks.forEach((track) => {
      const trackNum = track.track
        ? `${track.track.toString().padStart(2, '0')}. `
        : ''
      console.log(`  ${trackNum}${track.title} (${track.duration})`)
    })
  }
}
