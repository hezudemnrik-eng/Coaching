import { Sparkles } from 'lucide-react'
import Sheet from './Sheet'
import { Button } from './ui'
import { setLogLook, setPref, usePrefs } from '../lib/prefs'
import { LOG_LOOK_OPTIONS } from '../lib/settingsMeta'

/**
 * Einmaliger Hinweis nach dem Update: Der neue Trainingslog ist standardmäßig aus, damit
 * sich für bestehende Nutzer nichts ändert. Hier kann man ihn mit einem Tipp einschalten -
 * danach einzeln unter Einstellungen → Training.
 */
export default function LogLookPrompt() {
  const prefs = usePrefs()
  if (prefs.logLookPromptSeen) return null
  return (
    <Sheet
      open
      title="Neuer Trainingslog"
      onClose={() => setPref('logLookPromptSeen', true)}
      footer={
        <>
          <Button variant="primary" onClick={() => setLogLook(true)}>
            Neuen Look einschalten
          </Button>
          <Button variant="ghost" onClick={() => setLogLook(false)}>
            Später – so lassen
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
          <Sparkles size={20} />
        </span>
        <p className="text-sm text-fg">Der Trainingslog kann jetzt übersichtlicher aussehen und hat neue Funktionen:</p>
      </div>
      <ul className="flex flex-col gap-1.5">
        {LOG_LOOK_OPTIONS.map((o) => (
          <li key={o.id} className="flex flex-col rounded-xl bg-surface-2 px-3 py-2">
            <span className="text-sm font-medium text-fg">{o.label}</span>
            <span className="text-xs text-muted">{o.hint}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Du kannst alles jederzeit einzeln unter Einstellungen → Training ein- und ausschalten.</p>
    </Sheet>
  )
}
