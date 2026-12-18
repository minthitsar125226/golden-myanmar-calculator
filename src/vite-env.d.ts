/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_RING_DETECTION_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
