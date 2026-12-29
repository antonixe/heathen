import { db, addObservation } from './db.js'
import { fetchYouTubeVideos, MAX_IDS_PER_CALL } from '../utils/youtube.js'
import { incrementQuota } from '../hooks/useQuota.js'
import { finishedTracks, milestoneKey } from '../utils/markets.js'

// Tracks whatever is not tracked yet, then files each market as a milestone. Running it again with
// the same markets adds nothing, so a daily import only brings in the new rounds.
export async function importMarkets(rows, { apiKey, pollInterval }) {
  const ids = [...new Set(rows.map(row => row.videoId))]
  const existing = new Map((await db.videos.where('videoId').anyOf(ids).toArray()).map(video => [video.videoId, video]))
  const missing = ids.filter(id => !existing.has(id))
  let found = new Map()
  if (missing.length) {
    found = await fetchYouTubeVideos(missing, apiKey)
    await incrementQuota(Math.ceil(missing.length / MAX_IDS_PER_CALL))
  }
  const usable = rows.filter(row => existing.has(row.videoId) || found.has(row.videoId))

  const added = await db.transaction('rw', db.videos, db.milestones, async () => {
    for (const [videoId, data] of found) {
      await db.videos.add({ videoId, title: data.title, channelName: data.channelName, thumbnailUrl: data.thumbnailUrl,
        customLabel: '', tags: ['5050'], status: 'active', addedAt: Date.now(), pollInterval, pollState: 'idle' })
    }
    // an archived track is not polled, so a new target on it would sit there with no data
    for (const video of existing.values()) if (video.status !== 'active') await db.videos.update(video.id, { status: 'active' })
    const known = new Set((await db.milestones.where('videoId').anyOf(ids).toArray()).map(milestoneKey))
    const fresh = usable.filter(row => !known.has(milestoneKey(row)))
    await db.milestones.bulkAdd(fresh.map(({ videoId, targetCount, deadlineTimestamp }) =>
      ({ videoId, targetCount, deadlineTimestamp, label: '5050', hitAt: null, createdAt: Date.now() })))
    return fresh.length
  })
  for (const [videoId, data] of found) await addObservation(videoId, data.viewCount)
  return { tracks: found.size, milestones: added, unavailable: missing.length - found.size }
}

// Archiving stops the polling and keeps the history; importing a new target makes the track active again.
export async function archiveFinished(now = Date.now()) {
  return db.transaction('rw', db.videos, db.milestones, async () => {
    const finished = finishedTracks(await db.milestones.toArray(), now)
    return db.videos.where('videoId').anyOf(finished).and(video => video.status === 'active').modify({ status: 'archived' })
  })
}
