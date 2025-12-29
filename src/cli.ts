#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import { Command } from 'commander'
import { CDMetadataReader } from './cd-metadata-reader.js'
import { PhysicalCDReader } from './physical-cd-reader.js'
import { OnlineDBService } from './online-db-service.js'

const reader = new CDMetadataReader()
const cdReader = new PhysicalCDReader()
const onlineDB = new OnlineDBService()

const program = new Command()

program
  .name('cd-metadata')
  .description('음악 CD 메타데이터 리더')
  .version('1.0.0')

program
  .command('read')
  .description('파일 또는 디렉토리의 메타데이터 읽기')
  .argument('<path>', '파일 또는 디렉토리 경로')
  .action(async (targetPath: string) => {
    if (!fs.existsSync(targetPath)) {
      console.error(`경로를 찾을 수 없습니다: ${targetPath}`)
      process.exit(1)
    }

    const stats = fs.statSync(targetPath)

    if (stats.isFile()) {
      console.log('단일 파일 메타데이터 읽기...\n')

      const metadata = await reader.readSingleFile(targetPath)

      if (metadata) {
        reader.printMetadata(metadata)
      }
    } else if (stats.isDirectory()) {
      console.log('앨범 메타데이터 읽기...\n')

      const tracks = await reader.readDirectory(targetPath)
      const albumInfo = reader.getAlbumInfo(tracks)

      if (albumInfo) {
        reader.printAlbumSummary(albumInfo)
      } else {
        console.log('오디오 파일을 찾을 수 없습니다.')
      }
    }
  })

program
  .command('cd')
  .description('CD 드라이브 정보 확인 및 Audio CD 읽기')
  .action(async () => {
    console.log('CD 드라이브 확인 중...\n')

    const drives = await cdReader.listCDDrives()

    if (drives.length === 0) {
      console.log('CD 드라이브를 찾을 수 없습니다.')
      return
    }

    for (const drive of drives) {
      cdReader.printCDInfo(drive)
    }

    const audioPath = await cdReader.getAudioCDPath()
    if (audioPath) {
      console.log(`\nAudio CD 발견: ${audioPath}`)
      console.log('메타데이터 읽기 중...\n')

      const tracks = await reader.readDirectory(audioPath)
      const albumInfo = reader.getAlbumInfo(tracks)

      if (albumInfo) {
        reader.printAlbumSummary(albumInfo)
      }
    }
  })

program
  .command('search')
  .description('MusicBrainz에서 검색')
  .argument('<type>', '검색 타입 (artist, album, barcode)')
  .argument('<query...>', '검색어')
  .action(async (type: string, queryParts: string[]) => {
    const query = queryParts.join(' ')

    console.log(`MusicBrainz에서 검색 중: ${query}\n`)

    let results

    switch (type) {
      case 'artist':
        results = await onlineDB.searchByArtist(query)
        break
      case 'album':
        results = await onlineDB.searchByAlbum(query)
        break
      case 'barcode':
        results = await onlineDB.searchByBarcode(query)
        break
      default:
        console.error(`알 수 없는 검색 타입: ${type}`)
        console.log('지원: artist, album, barcode')
        process.exit(1)
    }

    onlineDB.printSearchResults(results)
  })

program
  .command('lookup')
  .description('MusicBrainz Release ID로 상세 정보 조회')
  .argument('<id>', 'MusicBrainz Release ID')
  .action(async (releaseId: string) => {
    console.log('MusicBrainz에서 상세 정보 조회 중...\n')

    const details = await onlineDB.getReleaseDetails(releaseId)

    if (details) {
      onlineDB.printReleaseDetails(details)
    } else {
      console.log('릴리스를 찾을 수 없습니다.')
    }
  })

program
  .command('export')
  .description('메타데이터 내보내기')
  .argument('<path>', '파일 또는 디렉토리 경로')
  .option('-f, --format <format>', '출력 포맷 (json, csv)', 'json')
  .option('-o, --output <file>', '출력 파일 경로')
  .action(
    async (
      targetPath: string,
      options: { format: string; output?: string }
    ) => {
      if (!fs.existsSync(targetPath)) {
        console.error(`경로를 찾을 수 없습니다: ${targetPath}`)
        process.exit(1)
      }

      const stats = fs.statSync(targetPath)

      let tracks

      if (stats.isFile()) {
        const metadata = await reader.readSingleFile(targetPath)
        tracks = metadata ? [metadata] : []
      } else {
        tracks = await reader.readDirectory(targetPath)
      }

      if (tracks.length === 0) {
        console.log('내보낼 데이터가 없습니다.')
        return
      }

      const albumInfo = reader.getAlbumInfo(tracks)
      const defaultOutput = `${path.basename(targetPath)}_metadata.${
        options.format
      }`
      const finalOutput = options.output || defaultOutput

      if (options.format === 'json') {
        reader.exportToJSON(albumInfo || tracks, { outputPath: finalOutput })
      } else if (options.format === 'csv') {
        reader.exportToCSV(tracks, finalOutput)
      } else {
        console.error(`지원하지 않는 포맷: ${options.format}`)
        console.log('지원: json, csv')
        process.exit(1)
      }
    }
  )

program
  .command('artwork')
  .description('앨범아트 추출')
  .argument('<file>', '오디오 파일 경로')
  .option('-o, --output <dir>', '출력 디렉토리', './artwork')
  .action(async (filePath: string, options: { output: string }) => {
    console.log('앨범아트 추출 중...\n')

    const saved = await reader.extractAlbumArt(filePath, options.output)

    if (saved.length > 0) {
      console.log(`\n총 ${saved.length}개의 앨범아트가 저장되었습니다.`)
    }
  })

program
  .command('eject')
  .description('CD 꺼내기')
  .argument('[drive]', '드라이브 경로')
  .action(async (drive?: string) => {
    await cdReader.ejectCD(drive)
  })

program.parse()
