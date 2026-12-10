import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { getProgress, mergeProgress, replaceProgress, streakOf, xpTotal, type Progress } from '../store/progress';
import { FrameCollector, decodeProgress, encodeProgress, toFrames } from '../store/transfer';
import { Btn } from './common';
import { IconCamera, IconDownload, IconQr, IconUpload } from './icons';

type Mode = 'menu' | 'send' | 'scan' | 'found';

/** Fortschritt zwischen Geraeten uebertragen – per QR-Code oder Datei. */
export function Transfer({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<Mode>('menu');
  const [found, setFound] = useState<Progress | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const accept = (p: Progress) => {
    setFound(p);
    setMode('found');
  };

  const saveFile = async () => {
    const code = await encodeProgress(getProgress());
    const blob = new Blob([JSON.stringify({ app: 'fibu-trainer', v: 1, code })], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = `fibu-fortschritt-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const loadFile = async (f: File) => {
    try {
      const j = JSON.parse(await f.text()) as { app?: string; code?: string };
      if (j.app !== 'fibu-trainer' || !j.code) throw new Error();
      accept(await decodeProgress(j.code));
    } catch {
      setMsg('Diese Datei ist keine Fortschritts-Datei des FiBu-Trainers.');
    }
  };

  if (mode === 'send') return <SendQr onBack={() => setMode('menu')} />;
  if (mode === 'scan') return <ScanQr onBack={() => setMode('menu')} onFound={accept} />;
  if (mode === 'found' && found) {
    const s = streakOf(found);
    return (
      <div className="xfer">
        <h3 className="modal-t">Fortschritt gefunden</h3>
        <ul className="xfer-sum">
          <li><b>{Object.keys(found.cards).length}</b> Aufgaben bearbeitet</li>
          <li><b>{Object.keys(found.lessons).length}</b> Lektionen geschafft</li>
          <li><b>{xpTotal(found)}</b> XP · Serie <b>{s.days}</b> {s.days === 1 ? 'Tag' : 'Tage'}</li>
        </ul>
        <p className="modal-s">
          <b>Zusammenführen</b> behält, was du auf beiden Geräten gelernt hast – bei jeder Aufgabe zählt der neuere Stand.
        </p>
        <div className="modal-a">
          <Btn block onClick={() => { replaceProgress(mergeProgress(getProgress(), found)); onDone(); }}>
            Zusammenführen
          </Btn>
          <Btn variant="ghost" block onClick={() => { replaceProgress(found); onDone(); }}>
            Diesen Stand ersetzen
          </Btn>
        </div>
      </div>
    );
  }

  return (
    <div className="xfer">
      <h3 className="modal-t">Fortschritt übertragen</h3>
      <p className="modal-s">Dein Fortschritt liegt nur auf diesem Gerät. So nimmst du ihn mit – ohne Konto und ohne Cloud.</p>
      <div className="xfer-opts">
        <button type="button" className="xfer-opt" onClick={() => setMode('send')}>
          <IconQr size={28} />
          <b>QR-Code zeigen</b>
          <span>Auf diesem Gerät ist der Stand, den du mitnehmen willst.</span>
        </button>
        <button type="button" className="xfer-opt" onClick={() => setMode('scan')}>
          <IconCamera size={28} />
          <b>QR-Code scannen</b>
          <span>Dieses Gerät soll den Stand vom anderen bekommen.</span>
        </button>
      </div>
      <div className="xfer-file">
        <Btn variant="ghost" small onClick={saveFile}>
          <IconDownload size={18} /> Als Datei sichern
        </Btn>
        <Btn variant="ghost" small onClick={() => fileRef.current?.click()}>
          <IconUpload size={18} /> Datei laden
        </Btn>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) loadFile(f);
            e.target.value = '';
          }}
        />
      </div>
      {msg && <p className="xfer-err">{msg}</p>}
    </div>
  );
}

function SendQr({ onBack }: { onBack: () => void }) {
  const [svgs, setSvgs] = useState<string[]>([]);
  const [i, setI] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const frames = toFrames(await encodeProgress(getProgress()));
      const out = await Promise.all(frames.map((f) => QRCode.toString(f, { type: 'svg', errorCorrectionLevel: 'L', margin: 2 })));
      if (live) setSvgs(out);
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (svgs.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % svgs.length), 450);
    return () => clearInterval(t);
  }, [svgs.length]);

  return (
    <div className="xfer">
      <h3 className="modal-t">QR-Code zeigen</h3>
      <p className="modal-s">
        Öffne auf dem anderen Gerät den FiBu-Trainer, tippe unter <b>Mehr</b> auf <b>Fortschritt übertragen</b> und dann auf <b>QR-Code scannen</b>. Halte die Kamera auf diesen Code.
      </p>
      <div className="qr" aria-label="QR-Code mit deinem Fortschritt">
        {svgs.length ? <div className="qr-img" dangerouslySetInnerHTML={{ __html: svgs[i] }} /> : <div className="qr-wait">Wird erstellt …</div>}
      </div>
      {svgs.length > 1 && (
        <p className="qr-n">
          Teil {i + 1} von {svgs.length} – die Codes wechseln automatisch, einfach draufhalten.
        </p>
      )}
      <div className="modal-a">
        <Btn variant="ghost" block onClick={onBack}>
          Zurück
        </Btn>
      </div>
    </div>
  );
}

function ScanQr({ onBack, onFound }: { onBack: () => void; onFound: (p: Progress) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [got, setGot] = useState({ n: 0, of: 0 });
  const found = useRef(onFound);
  found.current = onFound;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let last = 0;
    let stopped = false;
    const col = new FrameCollector();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const tick = async (t: number) => {
      if (stopped) return;
      raf = requestAnimationFrame(tick);
      const v = video.current;
      if (!v || !ctx || v.readyState < 2 || t - last < 120) return;
      last = t;
      const w = Math.min(720, v.videoWidth);
      const h = Math.round((v.videoHeight / v.videoWidth) * w);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(v, 0, 0, w, h);
      const code = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
      if (!code || !col.add(code.data)) return;
      setGot({ n: col.received, of: col.expected });
      const full = col.result();
      if (full) {
        stopped = true;
        cancelAnimationFrame(raf);
        try {
          found.current(await decodeProgress(full));
        } catch {
          setErr('Der Code konnte nicht gelesen werden. Versuch es nochmal.');
        }
      }
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped) return stream.getTracks().forEach((tr) => tr.stop());
        if (video.current) {
          video.current.srcObject = stream;
          await video.current.play();
        }
        raf = requestAnimationFrame(tick);
      } catch {
        setErr('Kein Zugriff auf die Kamera. Erlaube die Kamera in den Browser-Einstellungen – oder nutz „Datei laden“.');
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  return (
    <div className="xfer">
      <h3 className="modal-t">QR-Code scannen</h3>
      <p className="modal-s">Halte die Kamera auf den Code am anderen Gerät.</p>
      <div className="scan">
        <video ref={video} playsInline muted />
        <div className="scan-frame" aria-hidden="true" />
      </div>
      <p className="qr-n" aria-live="polite">
        {got.of ? `${got.n} von ${got.of} Teilen gelesen …` : 'Suche nach dem Code …'}
      </p>
      {err && <p className="xfer-err">{err}</p>}
      <div className="modal-a">
        <Btn variant="ghost" block onClick={onBack}>
          Zurück
        </Btn>
      </div>
    </div>
  );
}
