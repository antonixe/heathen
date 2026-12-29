import { useEffect, useRef } from 'react'
import { db, setSetting } from '../db/db.js'
import { archiveFinished, importMarkets } from '../db/importMarkets.js'
import { autoImportDue, beginAutoImport, MARKETS_URL, parseMarketLink, parseMarkets, readMarkets } from '../utils/markets.js'

const CHECK_EVERY = 60000

// Runs the 5050 import once a day while the app is open. The clock is checked every minute rather
// than set as one long timer, so a laptop that slept through the hour catches up when it wakes.
export function useAutoImport(enabled, apiKey, onToast) {
  const latestToast = useRef(onToast)
  latestToast.current = onToast

  useEffect(() => {
    if (!enabled || !apiKey) return
    let stopped = false
    // the lock keeps a second open tab from running the same import alongside this one
    const check = () => navigator.locks.request('velocity-auto-import', { ifAvailable: true }, async lock => {
      if (!lock || stopped) return
      const saved = (await db.settings.get('autoImportState'))?.value, now = Date.now()
      if (!autoImportDue(saved, now)) return
      // counted before it starts, so a crash or reload halfway cannot turn into endless retries
      const state = beginAutoImport(saved, now)
      await setSetting('autoImportState', state)
      const finish = changes => setSetting('autoImportState', { ...state, ...changes })
      try {
        const { text, failed } = await readMarkets(parseMarketLink(MARKETS_URL).root, null, () => {})
        const rows = parseMarkets(text).filter(row => !row.skip)
        if (!rows.length) { await finish({ result: 'no targets due today were posted yet' }); return }
        const { milestones, unavailable } = await importMarkets(rows, { apiKey, pollInterval: 300 })
        const added = milestones ? `${milestones} target${milestones === 1 ? '' : 's'} added` : 'nothing new'
        if (failed || unavailable) await finish({ result: `${added}, ${failed + unavailable} could not be read` })
        else {
          // only once every new target is in: archiving any earlier would interrupt a song that is
          // about to get its next round, or drop one whose page merely failed to load
          const archived = await archiveFinished()
          const result = archived ? `${added}, ${archived} finished song${archived === 1 ? '' : 's'} archived` : added
          await finish({ done: true, result })
          if (milestones || archived) latestToast.current?.("Today's 5050 markets imported", `${result}.`)
        }
      } catch (error) {
        await finish({ result: `failed (${error.message})` })
        latestToast.current?.('Automatic import failed', error.message, 'down')
      }
    }).catch(error => console.error('Automatic import check failed', error))
    check()
    const timer = setInterval(check, CHECK_EVERY)
    return () => { stopped = true; clearInterval(timer) }
  }, [enabled, apiKey])
}
