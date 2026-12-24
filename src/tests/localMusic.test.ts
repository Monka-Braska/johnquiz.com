import { describe, expect, it } from 'vitest'
import {
  formatAudioTime,
  formatFileSize,
  nextRepeatMode,
  parseTrackMeta,
  pickNextTrackId,
  pickPreviousTrackId,
} from '@/lib/localMusic'
import {
  clearLocalTracks,
  deleteLocalTrack,
  getLocalTrackBlob,
  listLocalTracks,
  saveLocalTrack,
  updateLocalTrackDuration,
} from '@/services/localMusicDb'

describe('local music helpers', () => {
  it('parses artist and title from common filenames', () => {
    expect(parseTrackMeta('Elevation Worship - O Come to the Altar.mp3')).toEqual({
      artist: 'Elevation Worship',
      title: 'O Come to the Altar',
    })
    expect(parseTrackMeta('01 - Amazing_Grace.m4a')).toEqual({
      title: 'Amazing Grace',
      artist: 'Local audio',
    })
    expect(parseTrackMeta('Be_Still_My_Soul.wav')).toEqual({
      title: 'Be Still My Soul',
      artist: 'Local audio',
    })
    expect(parseTrackMeta('.mp3')).toEqual({
      title: 'Untitled track',
      artist: 'Local audio',
    })
  })

  it('formats durations and file sizes', () => {
    expect(formatAudioTime(0)).toBe('0:00')
    expect(formatAudioTime(65_000)).toBe('1:05')
    expect(formatAudioTime(3_661_000)).toBe('1:01:01')
    expect(formatAudioTime(-500)).toBe('0:00')
    expect(formatFileSize(500)).toBe('1 KB')
    expect(formatFileSize(4096)).toBe('4 KB')
    expect(formatFileSize(3.5 * 1024 * 1024)).toBe('3.5 MB')
  })

  it('cycles repeat mode off -> all -> one -> off', () => {
    expect(nextRepeatMode('off')).toBe('all')
    expect(nextRepeatMode('all')).toBe('one')
    expect(nextRepeatMode('one')).toBe('off')
  })

  it('picks next and previous tracks across repeat and shuffle modes', () => {
    const ids = ['a', 'b', 'c']
    expect(pickNextTrackId(ids, 'a', 'off', false)).toBe('b')
    expect(pickNextTrackId(ids, 'c', 'off', false, { fromAutoEnd: true })).toBeNull()
    expect(pickNextTrackId(ids, 'c', 'off', false, { fromAutoEnd: false })).toBe('a')
    expect(pickNextTrackId(ids, 'c', 'all', false, { fromAutoEnd: true })).toBe('a')
    expect(pickNextTrackId(ids, 'b', 'one', false, { fromAutoEnd: true })).toBe('b')
    expect(pickNextTrackId(ids, 'b', 'one', false, { fromAutoEnd: false })).toBe('c')
    expect(pickNextTrackId(ids, 'b', 'off', true, { random: () => 0 })).toBe('a')
    expect(pickNextTrackId(ids, 'b', 'off', true, { random: () => 0.99 })).toBe('c')
    expect(pickPreviousTrackId(ids, 'b')).toBe('a')
    expect(pickPreviousTrackId(ids, 'a')).toBe('c')
    expect(pickPreviousTrackId([], null)).toBeNull()
  })
})

describe('local music db fallback', () => {
  it('saves, lists, updates duration, deletes, and clears tracks without IndexedDB', async () => {
    await clearLocalTracks()
    const blob = new Blob(['fake-audio'], { type: 'audio/mpeg' })
    await saveLocalTrack({
      id: 't1',
      title: 'Great Is Thy Faithfulness',
      artist: 'Hymns',
      fileName: 'Hymns - Great Is Thy Faithfulness.mp3',
      mimeType: 'audio/mpeg',
      size: blob.size,
      durationMs: 0,
      addedAt: 100,
      blob,
    })

    const listed = await listLocalTracks()
    expect(listed).toHaveLength(1)
    expect(listed[0].title).toBe('Great Is Thy Faithfulness')
    expect('blob' in listed[0]).toBe(false)

    await updateLocalTrackDuration('t1', 180_000)
    expect((await listLocalTracks())[0].durationMs).toBe(180_000)
    expect(await getLocalTrackBlob('t1')).toBe(blob)

    await deleteLocalTrack('t1')
    expect(await listLocalTracks()).toHaveLength(0)
  })
})
