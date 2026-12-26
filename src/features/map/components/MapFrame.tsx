import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewProps } from 'react-native-webview';
import { themed, useThemed } from '../../../design-system';
import { buildMapDocument } from '../mapDocument';
import type { MapFrameHandle, MapFrameProps } from './MapFrame.types';

// Els tipus de la llibreria no lliguen amb `strict: false`
const Web = WebView as unknown as React.ComponentType<WebViewProps & React.RefAttributes<WebView>>;

/** El mapa al telèfon. La pàgina es crea un sol cop; després tot són missatges. */
export const MapFrame = forwardRef<MapFrameHandle, MapFrameProps>(function MapFrame({ options, onEvent, title }, ref) {
  const styles = useThemed(sheet);
  const [html] = useState(() => buildMapDocument(options));
  const view = useRef<WebView>(null);
  useImperativeHandle(ref, () => ({
    send: (command) => view.current?.injectJavaScript(`window.__map&&window.__map(${JSON.stringify(command).replace(/[\u2028\u2029]/g, '')});true;`),
  }), []);
  return (
    <Web
      ref={view}
      accessibilityLabel={title}
      source={{ html, baseUrl: 'https://refugislliures.cat/' }}
      style={styles.map}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={(request) => request.url.startsWith('https://refugislliures.cat') || request.url.startsWith('about:')}
      onMessage={(event) => {
        try {
          onEvent(JSON.parse(event.nativeEvent.data));
        } catch {
          // Un missatge que no és nostre no ha de fer caure el mapa
        }
      }}
      javaScriptEnabled
      scrollEnabled={false}
      bounces={false}
      overScrollMode="never"
      setSupportMultipleWindows={false}
    />
  );
});

const sheet = themed((colors) => StyleSheet.create({ map: { flex: 1, backgroundColor: colors.surfaceAccent } }));
