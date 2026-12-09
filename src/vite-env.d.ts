/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
declare const __ANDROID_PUSH_CONFIGURED__: boolean;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SITE_URL?: string;
  readonly VITE_APP_SCHEME?: string;
}
