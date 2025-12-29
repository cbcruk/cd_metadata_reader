import { describe, it, expect, beforeAll } from 'vitest'
import os from 'node:os'
import { PhysicalCDReader } from '../src/physical-cd-reader.js'

describe('PhysicalCDReader', () => {
  let cdReader: PhysicalCDReader

  beforeAll(() => {
    cdReader = new PhysicalCDReader()
  })

  describe('listCDDrives', () => {
    it('CD 드라이브 목록을 반환한다 (빈 배열 포함)', async () => {
      const drives = await cdReader.listCDDrives()

      expect(Array.isArray(drives)).toBe(true)
    })

    it('드라이브 정보 형식이 올바르다', async () => {
      const drives = await cdReader.listCDDrives()

      for (const drive of drives) {
        expect(drive).toHaveProperty('drive')
        expect(drive).toHaveProperty('mediaLoaded')
        expect(typeof drive.drive).toBe('string')
        expect(typeof drive.mediaLoaded).toBe('boolean')
      }
    })
  })

  describe('getCDInfo', () => {
    it('CD 정보를 조회할 수 있다', async () => {
      const platform = os.platform()

      let drive: string | undefined
      if (platform === 'win32') {
        drive = 'D:'
      } else if (platform === 'linux') {
        drive = '/dev/cdrom'
      }

      const info = await cdReader.getCDInfo(drive)

      // CD가 없어도 null 또는 객체를 반환해야 함
      if (info !== null) {
        expect(info).toHaveProperty('drive')
        expect(info).toHaveProperty('mediaLoaded')
      }
    })
  })

  describe('getAudioCDPath', () => {
    it('Audio CD 경로를 반환한다 (없으면 null)', async () => {
      const path = await cdReader.getAudioCDPath()

      // CD가 없을 수 있으므로 null도 허용
      expect(path === null || typeof path === 'string').toBe(true)
    })
  })

  describe('platform detection', () => {
    it('현재 플랫폼을 올바르게 감지한다', () => {
      const platform = os.platform()
      const supportedPlatforms = ['darwin', 'win32', 'linux']

      // 지원하는 플랫폼이면 에러 없이 동작해야 함
      if (supportedPlatforms.includes(platform)) {
        expect(() => new PhysicalCDReader()).not.toThrow()
      }
    })
  })
})
