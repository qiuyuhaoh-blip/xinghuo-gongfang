#!/bin/zsh -f
set -eu
cd "${0:A:h}"
umask 077

# Finder does not inherit the interactive shell's PATH. Skip outdated copies.
for candidate in "${commands[node]:-}" "$HOME/.local/bin/node" /opt/homebrew/bin/node \
    /usr/local/bin/node "$HOME/.volta/bin/node" "${NVM_DIR:-$HOME/.nvm}"/versions/node/v*/bin/node(NOn); do
  [[ -x "$candidate" && -f "$candidate" ]] || continue
  if "$candidate" -e 'const [major,minor]=process.versions.node.split(".").map(Number)
    if (major<22 || major===22 && minor<15) process.exit(1)
    require("node:sqlite")' 2>/dev/null; then
    export PATH="${candidate:h}:$PATH"
    exec "$candidate" launch.mjs "$@"
  fi
done
echo '请安装支持 node:sqlite 的 Node.js 22.15 或以上版本，再启动星火工坊。' >&2
exit 1
