import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Drawer } from '@/components/motion/drawer'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/motion/tabs'
import { Input } from '@/components/motion/input'
import { AnimatedBadge } from '@/components/motion/animated-badge'
import { db, exportDatabase, importDatabase, POLL_INTERVALS, setSetting } from '../../db/db.js'
import { downloadFile } from '../../utils/export.js'
import Ask from '../shared/Ask.jsx'
import QuotaBar from '../QuotaBar/QuotaBar.jsx'

const SHORTCUTS = [['Ctrl/Cmd K', 'Search actions'], ['A', 'Add video'], ['R', 'Refresh all'], ['P', 'Pause all'], ['C', 'Compare releases'], ['S', 'Settings'], ['W', 'Watchlist'], ['1–9', 'Focus track'], ['Esc', 'Close panel']]
const TABS = [['polling', 'Polling'], ['sync', 'Sync'], ['data', 'Data'], ['keys', 'Keyboard']]
const TONE = { saved: 'success', dirty: 'warning', missing: 'danger', idle: 'neutral' }
// beUI parts reset app CSS inside them; these wrappers opt the app markup back in (see beui-bridge.css)
const SCOPE = 'app-scope'

// The drawer stays mounted so it can slide out; the body inside mounts on each open, so unsaved
// edits are dropped when the panel closes.
export default function SettingsPanel({ open, settings, onClose, onToast }) {
  return <Drawer open={open} onOpenChange={next => { if (!next) onClose() }} side="right" ariaLabel="Settings"
    className="w-[400px] max-w-full">
    <SettingsBody settings={settings} onClose={onClose} onToast={onToast} />
  </Drawer>
}

function StatusLine({ tone, children }) {
  return <p className="key-status"><AnimatedBadge status={TONE[tone]} size="sm" contentKey={String(children)}
    className="h-auto min-h-[18px] gap-1 px-1.5 font-sans text-[12px] [&_svg]:size-3">{children}</AnimatedBadge></p>
}

function SettingsBody({ settings, onClose, onToast }) {
  const [apiKey, setApiKey] = useState(settings.apiKey || ''), [visible, setVisible] = useState(false)
  const [interval, setIntervalValue] = useState(settings.defaultPollInterval || 60), [clearing, setClearing] = useState(false)
  const [syncUrl, setSyncUrl] = useState(settings.syncUrl || ''), [syncToken, setSyncToken] = useState(settings.syncToken || '')
  const [tab, setTab] = useState('polling')
  const importRef = useRef()
  useEffect(() => {
    setApiKey(settings.apiKey || ''); setIntervalValue(settings.defaultPollInterval || 60)
    setSyncUrl(settings.syncUrl || ''); setSyncToken(settings.syncToken || '')
  }, [settings])
  const save = async () => {
    await Promise.all([setSetting('apiKey', apiKey.trim()), setSetting('defaultPollInterval', Number(interval)),
      setSetting('syncUrl', syncUrl.trim()), setSetting('syncToken', syncToken.trim())])
    onToast('Settings saved', 'Polling configuration has been updated.'); onClose()
  }
  const exportAll = async () => downloadFile(`velocity-desk-${Date.now()}.json`, JSON.stringify(await exportDatabase(), null, 2), 'application/json')
  const importAll = async event => {
    try { await importDatabase(JSON.parse(await event.target.files[0].text())); onToast('Import complete', 'Local database restored.') }
    catch (error) { onToast('Import failed', error.message, 'down') }
    event.target.value = ''
  }
  const clear = async () => { await db.delete(); location.reload() }
  // the key drives whether anything polls at all, so say so instead of leaving the field bare
  const status = apiKey.trim() !== (settings.apiKey || '') ? ['dirty', 'Unsaved change']
    : settings.apiKey ? ['saved', 'Key saved']
    : ['missing', 'No key saved, so polling is stopped']
  const syncDirty = syncUrl.trim() !== (settings.syncUrl || '') || syncToken.trim() !== (settings.syncToken || '')
  const sync = syncDirty ? ['dirty', 'Unsaved change']
    : settings.syncUrl && settings.syncToken ? ['saved', 'Pushing tracks to the poller']
    : ['idle', 'Not configured. Tracking stops when this tab closes.']
  const reveal = <button type="button" onClick={() => setVisible(value => !value)} aria-pressed={visible}
    aria-label={visible ? 'Hide secrets' : 'Show secrets'} className="text-(--text-4) hover:text-foreground">
    {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
  </button>
  // edits on another tab are still saved; flag them on the tab so nothing changes unseen
  const dirty = { polling: status[0] === 'dirty' || Number(interval) !== (settings.defaultPollInterval || 60), sync: syncDirty }

  return <div className={`settings-panel sheet ${SCOPE}`}>
    <header><div><h2>Settings</h2></div><button className="plain close" onClick={onClose} aria-label="Close settings">Close</button></header>
    <Tabs value={tab} onValueChange={setTab} variant="segment" className="settings-tabs">
      <TabsList wrapperClassName="px-5 pt-4">
        {TABS.map(([value, label]) => <TabsTrigger key={value} value={value}
          className="h-[26px] px-3 font-mono text-[12px] pointer-coarse:h-11">
          {label}{dirty[value] && <><span className="ml-1 text-(--warn)" aria-hidden="true">•</span><span className="sr-only">, unsaved</span></>}
        </TabsTrigger>)}
      </TabsList>
      <TabsContent value="polling" className="mt-0 rounded-none">
        <div className={SCOPE}>
          <section>
            <h3>YouTube API key</h3>
            <Input label="API key" type={visible ? 'text' : 'password'} value={apiKey} onChange={setApiKey}
              placeholder="Stored only in IndexedDB" autoComplete="off" spellCheck={false} rightIcon={reveal} />
            <StatusLine tone={status[0]}>{status[1]}</StatusLine>
            <QuotaBar />
            <p className="help">The browser sends this key directly to the YouTube Data API.</p>
          </section>
          <section>
            <h3 id="interval-label">Default poll interval</h3>
            <div className="segmented spread" role="group" aria-labelledby="interval-label">
              {POLL_INTERVALS.map(([value, label]) => <button key={value} type="button" aria-pressed={Number(interval) === value}
                className={Number(interval) === value ? 'active' : ''} onClick={() => setIntervalValue(value)}>{label}</button>)}
            </div>
            <p className="help">Default for newly tracked videos. Existing tracks keep their own interval.</p>
          </section>
        </div>
      </TabsContent>
      <TabsContent value="sync" className="mt-0 rounded-none">
        <div className={SCOPE}>
          <section>
            <h3>Scheduled poller</h3>
            <div className="grid gap-4">
              <Input label="Worker URL" type="url" value={syncUrl} onChange={setSyncUrl} placeholder="https://…workers.dev" spellCheck={false} />
              <Input label="Sync token" type={visible ? 'text' : 'password'} value={syncToken} onChange={setSyncToken}
                placeholder="Bearer token" autoComplete="off" spellCheck={false} rightIcon={reveal} />
            </div>
            <StatusLine tone={sync[0]}>{sync[1]}</StatusLine>
            <p className="help">Tracks are pushed here automatically so polling continues while every browser is closed.</p>
          </section>
        </div>
      </TabsContent>
      <TabsContent value="data" className="mt-0 rounded-none">
        <div className={SCOPE}>
          <section>
            <h3>Your data</h3>
            <div className="button-row"><button onClick={exportAll}>Export JSON</button><button onClick={() => importRef.current.click()}>Import JSON</button></div>
            <input ref={importRef} type="file" accept="application/json" hidden onChange={importAll} />
            <div className="danger-zone">
              <p>Deletes every video, datapoint, milestone and note held in this browser.</p>
              <button className="danger-button" onClick={() => setClearing(true)}>Clear all local data</button>
            </div>
          </section>
        </div>
      </TabsContent>
      <TabsContent value="keys" className="mt-0 rounded-none">
        <div className={SCOPE}>
          <section><h3>Keyboard shortcuts</h3><dl className="shortcut-list">{SHORTCUTS.map(([key, action]) => <div key={key}><dt>{key}</dt><dd>{action}</dd></div>)}</dl></section>
        </div>
      </TabsContent>
    </Tabs>
    <footer><span>Velocity Desk v1.0</span><button className="primary" onClick={save}>Save settings</button></footer>
    <Ask open={clearing} title="Clear all local data?" danger confirmLabel="Clear everything"
      body="Every video, datapoint, milestone, note and setting is deleted. This cannot be undone."
      onDone={value => { setClearing(false); if (value) clear() }} />
  </div>
}
