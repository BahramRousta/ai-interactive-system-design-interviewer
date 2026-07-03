'use client';
import React, { useCallback } from 'react';
import { Excalidraw } from '@excalidraw/excalidraw';

interface Props {
  onAPI: (api: any) => void;
}

const DARK_BG = '#0F1117';

export default function ExcalidrawCanvas({ onAPI }: Props) {
  const handleAPI = useCallback((api: any) => {
    // Wait a tick for Excalidraw to finish internal mounting, then force dark background
    setTimeout(() => {
      try {
        api.updateScene({ appState: { viewBackgroundColor: DARK_BG } });
      } catch {}
    }, 100);

    // Load pre-bundled Excalidraw libraries
    const libFiles = ['/drwnio.excalidrawlib', '/software-architecture.excalidrawlib'];
    (async () => {
      for (const url of libFiles) {
        try {
          const res = await fetch(url);
          const json = await res.json();
          // .excalidrawlib files have shape: { type, version, library: [[...elements], [...elements], ...] }
          const items = (json.library ?? []).map((group: any[]) => ({
            status: 'unpublished',
            elements: group,
            id: crypto.randomUUID(),
            created: Date.now(),
          }));
          await api.updateLibrary({ libraryItems: items, merge: true, prompt: false });
        } catch (e) {
          console.warn(`Failed to load library ${url}:`, e);
        }
      }
    })();

    onAPI(api);
  }, [onAPI]);

  return (
    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <Excalidraw
        excalidrawAPI={handleAPI}
        theme="dark"
        UIOptions={{
          canvasActions: {
            loadScene: false,
            saveToActiveFile: false,
            export: { saveFileToDisk: false },
          },
          tools: { image: false },
        }}
      />
    </div>
  );
}
