import { useLayoutEffect, useRef, useState } from 'react';
import type { StationConfig } from '../types/osce';
import type { InteractiveMeta } from '../three/builders';
import { createStationBridge } from './bridge';

interface Props {
  station: StationConfig;
  active: boolean;
  onSelect: (meta: InteractiveMeta) => void;
  onFallback: () => void;
  onToggleDock: () => void;
}

export function GodotRoom(props: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const current = useRef(props);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    current.current = props;
    if (!props.active && frame.current) {
      if (document.activeElement === frame.current) frame.current.blur();
      const doc = frame.current.contentDocument;
      if (doc?.pointerLockElement) doc.exitPointerLock();
    }
  });
  useLayoutEffect(() => {
    const receive = createStationBridge(props.station, window.location.origin);
    const timer = window.setTimeout(() => current.current.onFallback(), 30000);
    let keys: Document | null = null;
    const onKey = (event: KeyboardEvent) => {
      if (current.current.active && !event.repeat && event.key.toLowerCase() === 'h') current.current.onToggleDock();
    };
    const onMessage = (event: MessageEvent) => {
      if (receive(event, frame.current?.contentWindow ?? null, current.current.active, current.current.onSelect) !== 'ready') return;
      window.clearTimeout(timer);
      keys?.removeEventListener('keydown', onKey, true);
      keys = frame.current?.contentDocument ?? null;
      keys?.addEventListener('keydown', onKey, true);
      setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.clearTimeout(timer);
      keys?.removeEventListener('keydown', onKey, true);
      window.removeEventListener('message', onMessage);
    };
  }, [props.station]);
  return <>
    <iframe ref={frame} src="/godot/index.html" title={`Godot · ${props.station.title}`}
      className="absolute inset-0 h-full w-full border-0" style={{visibility: ready ? 'visible' : 'hidden'}}
      inert={!props.active || !ready} onError={props.onFallback} />
    {!ready && <p role="status" className="absolute top-24 left-4 text-sm text-white">Memuat ruangan Godot…</p>}
  </>;
}
