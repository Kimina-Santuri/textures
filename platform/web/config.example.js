/* Textures platform settings. Copy to config.js and fill in once the accounts exist.
   Leave supabaseUrl empty to run in local mode (content in this browser, no sign-in, Go live = test recording).
   Only public values belong here: the Supabase anon key is meant to be public (row-level security protects
   the data). Never put the service key, Icecast passwords or R2 secrets in this file. */
window.TEXTURES_CONFIG = {
  // Supabase project (Settings → API). Example: 'https://abcdxyz.supabase.co'
  supabaseUrl: '',
  supabaseAnonKey: '',

  // Where listeners hear the stream (Icecast behind HTTPS). Example: 'https://stream.textures.example/live'
  streamUrl: '',
  // Data-saver stream (64 kbps). Leave empty to use streamUrl with /live changed to /lite.
  liteUrl: '',

  // The relay on the radio server (Go live + on-air status). Example: 'https://relay.textures.example'
  relayUrl: '',

  // Public base address of the recordings bucket (R2 custom domain). Example: 'https://media.textures.example'
  mediaUrl: '',

  // Stream settings shown to people and used by Go live.
  streamKbps: 128,
  timezone: 'Africa/Nairobi',
};
