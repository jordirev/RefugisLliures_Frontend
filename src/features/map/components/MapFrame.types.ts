import type { MapCommand, MapDocumentOptions, MapEvent } from '../mapDocument';

export interface MapFrameHandle { send: (command: MapCommand) => void }
export interface MapFrameProps { options: MapDocumentOptions; onEvent: (event: MapEvent) => void; title: string }
