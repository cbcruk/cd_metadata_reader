# CD Metadata Reader

음악 CD 및 오디오 파일의 메타데이터를 읽고 관리하는 Node.js 라이브러리 및 CLI 도구입니다.

## 기능

- 오디오 파일 메타데이터 읽기 (MP3, FLAC, WAV, M4A, AAC, OGG, WMA, AIFF, APE)
- 물리적 CD 드라이브 감지 및 Audio CD 읽기 (macOS, Windows, Linux)
- MusicBrainz 온라인 데이터베이스 검색
- 메타데이터 내보내기 (JSON, CSV)
- 앨범아트 추출

## 설치

```bash
# pnpm
pnpm add cd-metadata-reader

# npm
npm install cd-metadata-reader

# yarn
yarn add cd-metadata-reader
```

## CLI 사용법

### 메타데이터 읽기

```bash
# 단일 파일
cd-metadata read ./song.mp3

# 디렉토리 (앨범)
cd-metadata read ./album/
```

### CD 드라이브 확인

```bash
cd-metadata cd
```

### 메타데이터 내보내기

```bash
# JSON으로 내보내기
cd-metadata export ./album/ -f json -o metadata.json

# CSV로 내보내기
cd-metadata export ./album/ -f csv -o metadata.csv
```

### 앨범아트 추출

```bash
cd-metadata artwork ./song.mp3 -o ./covers/
```

### CD 꺼내기

```bash
cd-metadata eject
```

## 라이브러리 사용법

```typescript
import {
  CDMetadataReader,
  PhysicalCDReader,
  OnlineDBService,
} from 'cd-metadata-reader'

// 메타데이터 읽기
const reader = new CDMetadataReader()

// 단일 파일
const metadata = await reader.readSingleFile('./song.mp3')
console.log(metadata.title, metadata.artist, metadata.album)

// 디렉토리 (앨범)
const tracks = await reader.readDirectory('./album/')
const albumInfo = reader.getAlbumInfo(tracks)
console.log(albumInfo.album, albumInfo.totalTracks)

// JSON/CSV 내보내기
reader.exportToJSON(tracks, { outputPath: './metadata.json' })
reader.exportToCSV(tracks, './metadata.csv')

// 앨범아트 추출
await reader.extractAlbumArt('./song.mp3', './artwork/')
```

### CD 드라이브

```typescript
const cdReader = new PhysicalCDReader()

// 드라이브 목록
const drives = await cdReader.listCDDrives()

// Audio CD 경로 가져오기
const audioPath = await cdReader.getAudioCDPath()

if (audioPath) {
  const tracks = await reader.readDirectory(audioPath)
}

// CD 꺼내기
await cdReader.ejectCD()
```

## 타입

```typescript
interface TrackMetadata {
  fileName: string
  filePath: string
  fileSize: string
  title: string
  artist: string
  album: string
  albumArtist: string
  date: string
  genre: string
  track: number | null
  totalTracks: number | null
  disc: number | null
  totalDiscs: number | null
  duration: string
  durationSeconds: number | null
  bitrate: string
  sampleRate: string
  channels: number | string
  codec: string
  container: string
  comment: string | null
  composer: string | null
  conductor: string | null
  lyricist: string | null
  hasArtwork: boolean
  artworkCount: number
}

interface AlbumInfo {
  album: string
  artist: string
  date: string
  genre: string
  totalTracks: number
  totalDuration: string
  totalDurationSeconds: number
  tracks: TrackMetadata[]
}
```

## 개발

```bash
# 의존성 설치
pnpm install

# 개발 모드
pnpm dev --help

# 빌드
pnpm build

# 테스트
pnpm test        # watch 모드
pnpm test:run    # 1회 실행
```

## 프로젝트 구조

```
src/
├── index.ts              # 라이브러리 export
├── cli.ts                # CLI (commander)
├── cd-metadata-reader.ts # 메타데이터 읽기/내보내기
├── online-db-service.ts  # MusicBrainz API
├── physical-cd-reader.ts # CD 드라이브 (macOS/Windows/Linux)
└── types.ts              # 타입 정의

test/
├── cd-metadata-reader.test.ts
├── online-db-service.test.ts
└── physical-cd-reader.test.ts
```

## 라이선스

ISC
