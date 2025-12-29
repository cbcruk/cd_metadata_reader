import { exec } from 'node:child_process'
import { promisify } from 'node:util'
import os from 'node:os'
import type { CDDriveInfo, Platform } from './types.js'

const execAsync = promisify(exec)

export class PhysicalCDReader {
  private platform: Platform

  constructor() {
    this.platform = os.platform() as Platform
  }

  async listCDDrives(): Promise<CDDriveInfo[]> {
    switch (this.platform) {
      case 'darwin':
        return this.listMacOSDrives()
      case 'win32':
        return this.listWindowsDrives()
      case 'linux':
        return this.listLinuxDrives()
      default:
        throw new Error(`지원하지 않는 플랫폼: ${this.platform}`)
    }
  }

  async getCDInfo(drive?: string): Promise<CDDriveInfo | null> {
    switch (this.platform) {
      case 'darwin':
        return this.getMacOSCDInfo(drive)
      case 'win32':
        return this.getWindowsCDInfo(drive || 'D:')
      case 'linux':
        return this.getLinuxCDInfo(drive || '/dev/cdrom')
      default:
        throw new Error(`지원하지 않는 플랫폼: ${this.platform}`)
    }
  }

  async ejectCD(drive?: string): Promise<boolean> {
    try {
      switch (this.platform) {
        case 'darwin':
          await execAsync(`drutil eject`)
          break
        case 'win32':
          await execAsync(
            `powershell "(New-Object -ComObject Shell.Application).Namespace(17).ParseName('${
              drive || 'D:'
            }').InvokeVerb('Eject')"`
          )
          break
        case 'linux':
          await execAsync(`eject ${drive || '/dev/cdrom'}`)
          break
      }
      console.log('CD가 꺼내졌습니다.')
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('CD 꺼내기 실패:', message)
      return false
    }
  }

  private async listMacOSDrives(): Promise<CDDriveInfo[]> {
    const drives: CDDriveInfo[] = []

    try {
      const { stdout } = await execAsync('diskutil list')
      const lines = stdout.split('\n')

      for (const line of lines) {
        if (
          line.includes('CD') ||
          line.includes('DVD') ||
          line.includes('optical')
        ) {
          const match = line.match(/\/dev\/disk\d+/)

          if (match) {
            const info = await this.getMacOSCDInfo(match[0])

            if (info) drives.push(info)
          }
        }
      }

      const { stdout: volumeOut } = await execAsync('ls /Volumes')
      const volumes = volumeOut.trim().split('\n')

      for (const volume of volumes) {
        if (volume) {
          try {
            const { stdout: infoOut } = await execAsync(
              `diskutil info "/Volumes/${volume}" 2>/dev/null || true`
            )

            if (
              infoOut.includes('CD') ||
              infoOut.includes('DVD') ||
              infoOut.includes('Audio')
            ) {
              drives.push({
                drive: `/Volumes/${volume}`,
                mediaLoaded: true,
                volumeName: volume,
              })
            }
          } catch {}
        }
      }
    } catch (error) {
      console.error('macOS 드라이브 목록 조회 실패:', error)
    }

    return drives
  }

  private async getMacOSCDInfo(drive?: string): Promise<CDDriveInfo | null> {
    try {
      const { stdout: statusOut } = await execAsync(
        'drutil status 2>&1 || true'
      )

      if (statusOut.includes('No Media Inserted')) {
        return {
          drive: drive || '/dev/disk',
          mediaLoaded: false,
        }
      }

      let tracks: number | undefined
      try {
        const { stdout: trayOut } = await execAsync(
          'drutil tray info 2>&1 || true'
        )
        const trackMatch = trayOut.match(/(\d+)\s+track/i)

        if (trackMatch) {
          tracks = parseInt(trackMatch[1], 10)
        }
      } catch {}

      let volumeName: string | undefined

      try {
        const { stdout: mountOut } = await execAsync(
          'mount | grep -E "cd|dvd|cddafs" || true'
        )
        const volumeMatch = mountOut.match(/\/Volumes\/([^\s]+)/)
        if (volumeMatch) {
          volumeName = volumeMatch[1]
        }
      } catch {}

      const mediaType = statusOut.includes('Audio')
        ? 'Audio CD'
        : statusOut.includes('DVD')
        ? 'DVD'
        : 'CD'

      return {
        drive: drive || '/dev/disk',
        mediaLoaded: true,
        mediaType,
        volumeName,
        tracks,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('macOS CD 정보 읽기 실패:', message)
      return null
    }
  }

  private async listWindowsDrives(): Promise<CDDriveInfo[]> {
    const drives: CDDriveInfo[] = []

    try {
      const { stdout } = await execAsync(
        'powershell "Get-WmiObject -Class Win32_CDROMDrive | Select-Object Drive, MediaLoaded, VolumeName | ConvertTo-Json"'
      )

      const parsed = JSON.parse(stdout)
      const driveList = Array.isArray(parsed) ? parsed : [parsed]

      for (const drive of driveList) {
        if (drive?.Drive) {
          drives.push({
            drive: drive.Drive,
            mediaLoaded: drive.MediaLoaded === true,
            volumeName: drive.VolumeName || undefined,
          })
        }
      }
    } catch (error) {
      console.error('Windows 드라이브 목록 조회 실패:', error)
    }

    return drives
  }

  private async getWindowsCDInfo(drive: string): Promise<CDDriveInfo | null> {
    try {
      const { stdout } = await execAsync(
        `powershell "Get-WmiObject -Class Win32_CDROMDrive | Where-Object {$_.Drive -eq '${drive}'} | Select-Object Drive, MediaLoaded, VolumeName, MediaType | ConvertTo-Json"`
      )

      const info = JSON.parse(stdout)

      if (!info) return null

      return {
        drive: info.Drive,
        mediaLoaded: info.MediaLoaded === true,
        mediaType: info.MediaType || undefined,
        volumeName: info.VolumeName || undefined,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('Windows CD 정보 읽기 실패:', message)
      return null
    }
  }

  private async listLinuxDrives(): Promise<CDDriveInfo[]> {
    const drives: CDDriveInfo[] = []

    try {
      const { stdout } = await execAsync(
        'ls /dev/sr* /dev/cdrom 2>/dev/null || true'
      )
      const deviceList = stdout.trim().split('\n').filter(Boolean)

      for (const device of deviceList) {
        const info = await this.getLinuxCDInfo(device)
        if (info) drives.push(info)
      }
    } catch (error) {
      console.error('Linux 드라이브 목록 조회 실패:', error)
    }

    return drives
  }

  private async getLinuxCDInfo(device: string): Promise<CDDriveInfo | null> {
    try {
      const { stdout } = await execAsync(
        `udevadm info --query=property --name=${device} 2>/dev/null || true`
      )

      const mediaLoaded = !stdout.includes('ID_CDROM_MEDIA=0')

      let volumeName: string | undefined

      try {
        const { stdout: mountOut } = await execAsync(
          `mount | grep ${device} || true`
        )
        const match = mountOut.match(/on\s+(\S+)/)
        if (match) {
          volumeName = match[1].split('/').pop()
        }
      } catch {
        // 무시
      }

      return {
        drive: device,
        mediaLoaded,
        volumeName,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('Linux CD 정보 읽기 실패:', message)
      return null
    }
  }

  async getAudioCDPath(): Promise<string | null> {
    switch (this.platform) {
      case 'darwin': {
        try {
          const { stdout } = await execAsync('ls /Volumes 2>/dev/null || true')
          const volumes = stdout.trim().split('\n')

          for (const volume of volumes) {
            try {
              const { stdout: infoOut } = await execAsync(
                `diskutil info "/Volumes/${volume}" 2>/dev/null || true`
              )
              if (infoOut.toLowerCase().includes('audio')) {
                return `/Volumes/${volume}`
              }
            } catch {}
          }

          for (const volume of volumes) {
            try {
              const { stdout: filesOut } = await execAsync(
                `ls "/Volumes/${volume}"/*.aiff 2>/dev/null || true`
              )
              if (filesOut.trim()) {
                return `/Volumes/${volume}`
              }
            } catch {
              // 무시
            }
          }
        } catch {}

        return null
      }
      case 'win32': {
        const drives = await this.listWindowsDrives()
        const loaded = drives.find((d) => d.mediaLoaded)
        return loaded ? loaded.drive : null
      }
      case 'linux': {
        try {
          const { stdout } = await execAsync(
            'mount | grep -E "iso9660|udf|cdda" || true'
          )
          const match = stdout.match(/on\s+(\/\S+)/)
          return match ? match[1] : null
        } catch {
          return null
        }
      }
      default:
        return null
    }
  }

  printCDInfo(info: CDDriveInfo): void {
    console.log('\n' + '-'.repeat(40))
    console.log('CD 드라이브 정보')
    console.log('-'.repeat(40))
    console.log(`드라이브: ${info.drive}`)
    console.log(`미디어 삽입됨: ${info.mediaLoaded ? '예' : '아니오'}`)

    if (info.mediaType) {
      console.log(`미디어 타입: ${info.mediaType}`)
    }

    if (info.volumeName) {
      console.log(`볼륨 이름: ${info.volumeName}`)
    }

    if (info.tracks) {
      console.log(`트랙 수: ${info.tracks}`)
    }
  }
}
