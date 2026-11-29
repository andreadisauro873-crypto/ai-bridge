#!/bin/bash
cd "$(dirname "$0")"
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export PATH="$HOME/.local/bin:$HOME/.claude/local:/usr/local/bin:/opt/homebrew/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Manca Node.js. Si apre la pagina per scaricarlo: installa la versione LTS e poi rifai doppio clic su questo file."
  open https://nodejs.org
  read -n 1 -s -r -p "Premi un tasto per chiudere..."
  exit 1
fi
node installer/install.mjs
read -n 1 -s -r -p "Premi un tasto per chiudere..."
