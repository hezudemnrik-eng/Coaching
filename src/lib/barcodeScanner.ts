// Barcode per Handykamera lesen. Wo der Browser einen eigenen Erkenner hat (BarcodeDetector,
// z. B. Chrome auf Android), wird der genutzt; sonst - vor allem Safari auf dem iPhone - die
// Bibliothek ZXing. Die wird erst beim ersten Scannen nachgeladen, damit sie die App nicht
// für alle bremst.

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorCtor = {
  new (options: { formats: string[] }): Detector
  getSupportedFormats?: () => Promise<string[]>
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

export type ScannerError = 'unsupported' | 'denied' | 'failed'

/** Verständliche Meldung zu einem Kamera-Fehler. */
export function scannerErrorText(error: ScannerError): string {
  if (error === 'unsupported') return 'Dieses Gerät oder dieser Browser erlaubt keinen Kamerazugriff.'
  if (error === 'denied') return 'Kein Zugriff auf die Kamera – bitte in den Einstellungen erlauben.'
  return 'Die Kamera ließ sich nicht starten.'
}

function classify(e: unknown): ScannerError {
  const name = (e as { name?: string })?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  return 'failed'
}

const CAMERA: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
}

/*
 * Freigegebene Kamera weiterverwenden: Jeder neue `getUserMedia`-Aufruf kann - vor allem in der
 * Home-Bildschirm-App auf dem iPhone - erneut nach der Erlaubnis fragen. Deshalb bleibt der Stream
 * nach dem Scannen erhalten, nur seine Spuren werden abgeschaltet (Kamera und Anzeige gehen aus).
 * Beim nächsten Scan werden sie wieder eingeschaltet - ohne neue Abfrage. Erst nach längerer
 * Pause oder beim Schließen der App wird die Kamera ganz freigegeben.
 */
const IDLE_RELEASE_MS = 10 * 60 * 1000
let cached: MediaStream | null = null
let releaseTimer: number | undefined

function isLive(stream: MediaStream | null): stream is MediaStream {
  return !!stream && stream.getVideoTracks().some((t) => t.readyState === 'live')
}

function releaseCameraNow(): void {
  window.clearTimeout(releaseTimer)
  cached?.getTracks().forEach((t) => t.stop())
  cached = null
}

let pagehideHooked = false
async function acquireCamera(): Promise<MediaStream> {
  window.clearTimeout(releaseTimer)
  if (!pagehideHooked) {
    pagehideHooked = true
    window.addEventListener('pagehide', releaseCameraNow)
  }
  if (isLive(cached)) {
    cached.getTracks().forEach((t) => (t.enabled = true))
    return cached
  }
  releaseCameraNow()
  cached = await navigator.mediaDevices.getUserMedia(CAMERA)
  try {
    localStorage.setItem(GRANTED_KEY, '1')
  } catch {
    // Ohne Speicher nur kein Hinweis-Gedächtnis.
  }
  return cached
}

/** Kamera „parken“: Spuren aus, Stream bleibt für den nächsten Scan erhalten. */
function parkCamera(video: HTMLVideoElement): void {
  video.pause()
  video.srcObject = null
  cached?.getTracks().forEach((t) => (t.enabled = false))
  window.clearTimeout(releaseTimer)
  releaseTimer = window.setTimeout(releaseCameraNow, IDLE_RELEASE_MS)
}

const GRANTED_KEY = 'coach.camera.granted'

/** Wurde die Kamera auf diesem Gerät schon einmal erlaubt? */
export function cameraGrantedBefore(): boolean {
  try {
    return localStorage.getItem(GRANTED_KEY) === '1'
  } catch {
    return false
  }
}

/** iPhone/iPad - dort entscheidet die Safari-Einstellung, ob jedes Mal gefragt wird. */
export function isAppleMobile(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/**
 * Startet die Kamera im `video`-Element und meldet den ersten erkannten Barcode an `onCode`.
 * Liefert eine Stopp-Funktion (Kamera aus). Fehler kommen als `ScannerError` zurück.
 */
export async function startBarcodeScanner(
  video: HTMLVideoElement,
  onCode: (code: string) => void,
): Promise<{ stop: () => void } | { error: ScannerError }> {
  if (!navigator.mediaDevices?.getUserMedia) return { error: 'unsupported' }

  let stream: MediaStream
  try {
    stream = await acquireCamera()
  } catch (e) {
    return { error: classify(e) }
  }
  video.srcObject = stream
  video.setAttribute('playsinline', 'true')
  await video.play().catch(() => undefined)

  const Native = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector
  const nativeFormats = Native?.getSupportedFormats ? await Native.getSupportedFormats().catch(() => []) : []
  if (Native && FORMATS.some((f) => nativeFormats.includes(f))) {
    const detector = new Native({ formats: FORMATS.filter((f) => nativeFormats.includes(f)) })
    let stopped = false
    const loop = async () => {
      if (stopped) return
      try {
        const [hit] = await detector.detect(video)
        if (hit?.rawValue && !stopped) {
          onCode(hit.rawValue)
          return
        }
      } catch {
        // Einzelnes Bild nicht lesbar - einfach das nächste nehmen.
      }
      setTimeout(() => void loop(), 150)
    }
    void loop()
    return {
      stop: () => {
        stopped = true
        parkCamera(video)
      },
    }
  }

  try {
    const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
      import('@zxing/browser'),
      import('@zxing/library'),
    ])
    const hints = new Map([
      [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]],
    ])
    const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 })
    let done = false
    // Nur die Erkennung läuft über ZXing - den Stream verwaltet die App selbst, damit er nach
    // dem Scan erhalten bleibt (decodeFromConstraints würde ihn jedes Mal neu anfordern).
    const controls = reader.scan(video, (result) => {
      if (!result || done) return
      done = true
      onCode(result.getText())
    })
    return {
      stop: () => {
        controls.stop()
        parkCamera(video)
      },
    }
  } catch (e) {
    parkCamera(video)
    return { error: classify(e) }
  }
}
