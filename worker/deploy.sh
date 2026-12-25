#!/usr/bin/env bash
# Létrehozza az adatbázist (ha még nincs), kiteszi a szervert, és kiírja a címét.
set -euo pipefail
cd "$(dirname "$0")"

find_db() {
  npx wrangler d1 list --json | node -e '
    const text = require("fs").readFileSync(0, "utf8");
    const list = JSON.parse(text.slice(text.indexOf("[")));
    console.log(list.find(db => db.name === "xmas-bingo")?.uuid ?? "");'
}

id=$(find_db)
if [ -z "$id" ]; then
  npx wrangler d1 create xmas-bingo --location eeur </dev/null
  id=$(find_db)
fi
[ -n "$id" ] || { echo "Nem található az adatbázis." >&2; exit 1; }
sed -i "s/^database_id = .*/database_id = \"$id\"/" wrangler.toml

npx wrangler d1 execute xmas-bingo --remote --yes --file schema.sql
npx wrangler deploy | tee deploy.log

# A kódok titkos kulcsa egyszer készül el; ha lecserélnénk, senki nem tudna belépni.
secrets=$(npx wrangler secret list)
if ! grep -q PIN_PEPPER <<<"$secrets"; then
  openssl rand -hex 32 | npx wrangler secret put PIN_PEPPER
fi

url=$(grep -oE 'https://[^ ]+\.workers\.dev' deploy.log | head -1)
[ -n "$url" ] || { echo "Nem található a szerver címe." >&2; exit 1; }
echo "url=$url" >> "$GITHUB_OUTPUT"
