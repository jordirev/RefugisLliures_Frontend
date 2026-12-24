import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { buildMapDocument } from '../mapDocument';
import type { MapFrameHandle, MapFrameProps } from './MapFrame.types';

/** El mateix mapa al navegador, dins d'un iframe. Amb `srcDoc` té el mateix origen que l'app, i els missatges no en surten. */
export const MapFrame = forwardRef<MapFrameHandle, MapFrameProps>(function MapFrame({ options, onEvent, title }, ref) {
  const [html] = useState(() => buildMapDocument(options));
  const frame = useRef<HTMLIFrameElement>(null);
  const listener = useRef(onEvent);
  useEffect(() => {
    listener.current = onEvent;
  }, [onEvent]);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow && event.data?.source === 'refugis-map') listener.current(JSON.parse(event.data.text));
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  useImperativeHandle(ref, () => ({
    send: (command) => frame.current?.contentWindow?.postMessage({ source: 'refugis-app', command }, window.location.origin),
  }), []);
  return <iframe ref={frame} title={title} srcDoc={html} style={{ border: 0, width: '100%', height: '100%', display: 'block' }} />;
});
