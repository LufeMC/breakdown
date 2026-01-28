/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  readonly VITE_OPENAI_API_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Types for Electron preload API exposed to renderer
interface BreakdownAPI {
  updateTrayBadge: (count: number) => void
  onNavigate: (callback: (path: string) => void) => () => void
}

interface Window {
  api: BreakdownAPI
}
