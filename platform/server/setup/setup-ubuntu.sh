#!/usr/bin/env bash
# Textures radio server setup for a fresh Ubuntu 24.04 VM (e.g. a $6–12 DigitalOcean Droplet).
# Not run yet. Copy the platform/server folder to the server, then as root:
#
#   Trial (no domain yet): BUTT -> Icecast on the server's IP, plain http on port 8000:
#     TRIAL=1 ADMIN_EMAIL=you@example.org bash setup/setup-ubuntu.sh
#
#   Full (domain ready): HTTPS through Caddy, port 8000 closed again. Safe to run after a trial:
#     DOMAIN=textures.example ADMIN_EMAIL=you@example.org SITE_ORIGINS=https://textures.example \
#       bash setup/setup-ubuntu.sh
#
# Before a full run: point stream.DOMAIN and relay.DOMAIN at this server in Cloudflare DNS ("DNS only").
# Afterwards: fill in /etc/textures/relay.env (Supabase service key, R2 keys) and restart the relay.
# Passwords are made on the first run, kept in /etc/textures/passwords (root only) and reused on later runs.
set -euo pipefail
TRIAL="${TRIAL:-}"
DOMAIN="${DOMAIN:-}"
[[ -n "$DOMAIN" || -n "$TRIAL" ]] || { echo "Set DOMAIN=textures.example, or TRIAL=1 to test on the IP address first."; exit 1; }
if [[ -n "$DOMAIN" ]]; then TRIAL=""; fi
: "${ADMIN_EMAIL:?Set ADMIN_EMAIL}"
SITE_ORIGINS="${SITE_ORIGINS:-https://$DOMAIN,https://www.$DOMAIN}"
MAX_LISTENERS="${MAX_LISTENERS:-500}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
[[ $EUID -eq 0 ]] || { echo "Run as root."; exit 1; }

echo "== packages"
export DEBIAN_FRONTEND=noninteractive
# A brand-new server runs cloud-init and its own updates first; wait for them instead of failing on the apt lock.
command -v cloud-init >/dev/null && cloud-init status --wait >/dev/null 2>&1 || true
echo 'DPkg::Lock::Timeout "900";' > /etc/apt/apt.conf.d/90textures-wait-lock
apt-get update -q
# icecast2 asks questions during install; answer "no" and configure it from the template below.
echo "icecast2 icecast2/icecast-setup boolean false" | debconf-set-selections
apt-get install -y -q icecast2 ffmpeg ufw curl gnupg debian-keyring debian-archive-keyring apt-transport-https unattended-upgrades
# Node 22 LTS (Ubuntu 24.04's own Node is too old for the relay).
if ! node -v 2>/dev/null | grep -qE '^v(2[0-9])'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
# Caddy (automatic HTTPS) from its official repository.
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q && apt-get install -y -q caddy
fi

echo "== passwords"
mkdir -p /etc/textures
gen() { openssl rand -base64 24 | tr -d '/+=' | cut -c1-24; }
if [[ -f /etc/textures/passwords ]]; then
  # A re-run keeps the passwords BUTT and the relay already use.
  # shellcheck disable=SC1091
  source /etc/textures/passwords
else
  SOURCE_PASSWORD="$(gen)"; RELAY_PASSWORD="$(gen)"; ADMIN_PASSWORD="$(gen)"
  ( umask 077; printf 'SOURCE_PASSWORD=%s\nRELAY_PASSWORD=%s\nADMIN_PASSWORD=%s\n' \
      "$SOURCE_PASSWORD" "$RELAY_PASSWORD" "$ADMIN_PASSWORD" > /etc/textures/passwords )
fi
if [[ -n "$TRIAL" ]]; then
  PUBLIC_IP="$(curl -fsS4 https://api.ipify.org || hostname -I | awk '{print $1}')"
  STREAM_HOST="$PUBLIC_IP"; BIND="0.0.0.0"
else
  STREAM_HOST="stream.$DOMAIN"; BIND="127.0.0.1"
  # KEEP_PORT_8000=1: also keep plain BUTT/listener access on port 8000 (e.g. while DJs still use the trial settings).
  if [[ -n "${KEEP_PORT_8000:-}" ]]; then BIND="0.0.0.0"; fi
fi

echo "== icecast"
sed -e "s/{{STREAM_HOST}}/$STREAM_HOST/g" -e "s/{{BIND}}/$BIND/g" -e "s/{{ADMIN_EMAIL}}/$ADMIN_EMAIL/g" -e "s/{{MAX_LISTENERS}}/$MAX_LISTENERS/g" \
    -e "s/{{SOURCE_PASSWORD}}/$SOURCE_PASSWORD/g" -e "s/{{RELAY_PASSWORD}}/$RELAY_PASSWORD/g" -e "s/{{ADMIN_PASSWORD}}/$ADMIN_PASSWORD/g" \
    "$HERE/setup/icecast.xml.template" > /etc/icecast2/icecast.xml
chown icecast2:icecast /etc/icecast2/icecast.xml && chmod 640 /etc/icecast2/icecast.xml
sed -i 's/^ENABLE=.*/ENABLE=true/' /etc/default/icecast2 2>/dev/null || true
systemctl enable icecast2 && systemctl restart icecast2

echo "== relay"
id textures >/dev/null 2>&1 || useradd --system --home /opt/textures --shell /usr/sbin/nologin textures
mkdir -p /opt/textures /etc/textures /var/lib/textures/recordings
rm -rf /opt/textures/relay && cp -r "$HERE/relay" /opt/textures/relay
(cd /opt/textures/relay && npm ci --omit=dev --no-audit --no-fund 2>/dev/null || npm install --omit=dev --no-audit --no-fund)
if [[ ! -f /etc/textures/relay.env ]]; then
  sed -e "s#icecast://source:CHANGE_ME@#icecast://source:$SOURCE_PASSWORD@#" -e "s#^ALLOWED_ORIGINS=.*#ALLOWED_ORIGINS=$SITE_ORIGINS#" \
      "$HERE/relay/.env.example" > /etc/textures/relay.env
fi
if [[ -n "$DOMAIN" ]]; then
  sed -i "s#https://media.textures.example#https://media.$DOMAIN#" /etc/textures/relay.env
  sed -i "s#^ALLOWED_ORIGINS=.*#ALLOWED_ORIGINS=$SITE_ORIGINS#" /etc/textures/relay.env   # also on later runs
fi
chown -R textures:textures /var/lib/textures && chown root:textures /etc/textures/relay.env && chmod 640 /etc/textures/relay.env
cp "$HERE/setup/textures-relay.service" /etc/systemd/system/textures-relay.service
systemctl daemon-reload && systemctl enable textures-relay && systemctl restart textures-relay

echo "== standby stream"
install -m 755 "$HERE/setup/standby.sh" /opt/textures/standby.sh
cp "$HERE/setup/textures-standby.service" /etc/systemd/system/textures-standby.service
systemctl daemon-reload && systemctl enable textures-standby && systemctl restart textures-standby

echo "== data-saver stream"
install -m 755 "$HERE/setup/lite.sh" /opt/textures/lite.sh
cp "$HERE/setup/textures-lite.service" /etc/systemd/system/textures-lite.service
systemctl daemon-reload && systemctl enable textures-lite && systemctl restart textures-lite

echo "== firewall and updates"
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp
if [[ -n "$TRIAL" || -n "${KEEP_PORT_8000:-}" ]]; then ufw allow 8000/tcp; else ufw delete allow 8000/tcp >/dev/null 2>&1 || true; fi
ufw --force enable
dpkg-reconfigure -f noninteractive unattended-upgrades

if [[ -n "$TRIAL" ]]; then
cat <<EOF

Trial ready (no domain, plain http). Keep these safe (also in /etc/textures/passwords):
  Icecast source password (BUTT): $SOURCE_PASSWORD
  Icecast admin password:         $ADMIN_PASSWORD

Listeners:  http://$PUBLIC_IP:8000/live      (phone browser or VLC)
Data saver: http://$PUBLIC_IP:8000/lite      (64 kbps, half the data)
Status:     http://$PUBLIC_IP:8000/          (admin pages: user admin, password above)
BUTT:       server $PUBLIC_IP, port 8000, TLS off, type Icecast, mount live, user source, password above.
            BUTT audio: MP3, 128 kbps, 44100 Hz, stereo (same as the standby loop, so listeners switch cleanly).
Standby:    silence until a file is copied to /var/lib/textures/standby.mp3 (then: systemctl restart textures-standby)
Go live from the browser waits for the domain (it needs HTTPS and Supabase sign-in).
When the domain is ready: run this script again with DOMAIN=... (same passwords; port 8000 closes).
EOF
exit 0
fi

echo "== https"
sed "s/{{DOMAIN}}/$DOMAIN/g" "$HERE/setup/Caddyfile.template" > /etc/caddy/Caddyfile
systemctl reload caddy || systemctl restart caddy

cat <<EOF

Done. Keep these safe (also in /etc/textures/passwords):
  Icecast source password (BUTT): $SOURCE_PASSWORD
  Icecast admin password:         $ADMIN_PASSWORD
  Icecast relay password:         $RELAY_PASSWORD

Listeners:  https://stream.$DOMAIN/live   (data saver: https://stream.$DOMAIN/lite)
Relay:      https://relay.$DOMAIN/health
BUTT:       server stream.$DOMAIN, port 443, TLS on, mount /live, password above (Icecast).
Next: edit /etc/textures/relay.env (SUPABASE_URL, SUPABASE_SERVICE_KEY, R2_*), then
      systemctl restart textures-relay
EOF
