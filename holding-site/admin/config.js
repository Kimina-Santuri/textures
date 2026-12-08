/* Textures site settings (public values only: the anon key is meant to be public; row-level security protects data).
   Radio server addresses on textures.co.ke (DNS only in Cloudflare, certificates from Caddy on the server). */
window.TEXTURES_CONFIG = {
  supabaseUrl: 'https://eibfoflucsofrsxzceev.supabase.co',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpYmZvZmx1Y3NvZnJzeHpjZWV2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3MjcxMjksImV4cCI6MjExMjMwMzEyOX0.gCzHwvUSb6pBTEJkyyDGLrIXxSEvdsufsGjB8Ys1yFM',
  streamUrl: 'https://stream.textures.co.ke/live',
  liteUrl: 'https://stream.textures.co.ke/lite',
  relayUrl: 'https://relay.textures.co.ke',
  streamKbps: 128,
  assetBase: 'https://kimina-santuri.github.io/textures/',
  timezone: 'Africa/Nairobi',
};
