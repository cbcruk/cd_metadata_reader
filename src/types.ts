export interface TrackMetadata {
  // 파일 정보
  fileName: string
  filePath: string
  fileSize: string

  // 기본 정보
  title: string
  artist: string
  album: string
  albumArtist: string
  date: string
  genre: string

  // 트랙 정보
  track: number | null
  totalTracks: number | null
  disc: number | null
  totalDiscs: number | null

  // 오디오 포맷 정보
  duration: string
  durationSeconds: number | null
  bitrate: string
  sampleRate: string
  channels: number | string
  codec: string
  container: string

  // 추가 정보
  comment: string | null
  composer: string | null
  conductor: string | null
  lyricist: string | null

  // 앨범아트 정보
  hasArtwork: boolean
  artworkCount: number
}

export interface AlbumInfo {
  album: string
  artist: string
  date: string
  genre: string
  totalTracks: number
  totalDuration: string
  totalDurationSeconds: number
  tracks: TrackMetadata[]
}

export interface CDDriveInfo {
  drive: string
  mediaLoaded: boolean
  mediaType?: string
  volumeName?: string
  tracks?: number
}

export interface MusicBrainzResult {
  id: string
  title: string
  artist: string
  date?: string
  country?: string
  tracks?: Array<{
    position: number
    title: string
    duration?: number
  }>
}

export interface ExportOptions {
  format: 'json' | 'csv'
  outputPath: string
  includeArtwork?: boolean
  pretty?: boolean
}

export type Platform = 'darwin' | 'win32' | 'linux'
