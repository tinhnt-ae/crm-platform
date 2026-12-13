#!/usr/bin/env bash
# PreToolUse hook (Bash) for the read-only review subagents.
# Allows only inspection commands (git read verbs, grep/cat/ls, gradle and pnpm check/test tasks)
# and exits 2 (block) for anything else. Fails closed when it cannot parse the command.
# Best-effort guard, not a sandbox: test tasks still run project code and write build output.

block() {
  echo "Blocked by readonly-bash hook: $1" >&2
  exit 2
}

command -v jq >/dev/null 2>&1 || block "jq is not installed, so the command cannot be checked"

cmd="$(jq -r '.tool_input.command // empty')"
[ -n "$cmd" ] || exit 0

# No command or process substitution.
case "$cmd" in
  *'$('* | *'`'* | *'<('*) block "command substitution is not allowed" ;;
esac

# No secret-bearing paths. The project denies Read on .env files and keys; without this guard
# `cat .env` or `grep KEY .env.local` would bypass that rule. Best effort: a glob such as `.e*`
# is not caught, so this is a guard against mistakes, not against a determined agent.
if printf '%s' "$cmd" | grep -Eq '(^|[^A-Za-z0-9_])\.env|\.(pem|key|p12|pfx)([^A-Za-z0-9_]|$)|(^|/)secrets?/|id_rsa|id_ed25519|(^|/)\.(ssh|aws|gnupg)(/|[^A-Za-z0-9_]|$)'; then
  block "the command references a secret-bearing path (.env, keys, secrets/)"
fi

# No output redirection except to /dev/null or merging stderr.
stripped="${cmd//2>&1/}"
stripped="${stripped//>\/dev\/null/}"
stripped="${stripped//2>\/dev\/null/}"
case "$stripped" in
  *'>'*) block "output redirection is not allowed" ;;
esac

# Check every segment of a compound command.
segments="$(printf '%s' "$cmd" | sed -e 's/&&/\n/g' -e 's/||/\n/g' -e 's/;/\n/g' -e 's/|/\n/g')"
while IFS= read -r seg; do
  seg="$(printf '%s' "$seg" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
  [ -n "$seg" ] || continue
  # shellcheck disable=SC2086
  set -- $seg
  first="$1"
  [ "$first" = "rtk" ] && shift && first="${1:-}"
  case "$first" in
    cd | ls | cat | head | tail | wc | echo | test | nvm | pwd | which | true) ;;
    source | .)
      [ "${2:-}" = "$HOME/.nvm/nvm.sh" ] || [ "${2:-}" = "~/.nvm/nvm.sh" ] || block "source is only allowed for ~/.nvm/nvm.sh"
      ;;
    sort)
      case "$seg" in
        *' -o'* | *--output*) block "sort -o writes files" ;;
      esac
      ;;
    uniq)
      n=0
      for arg in "${@:2}"; do case "$arg" in -*) ;; *) n=$((n + 1)) ;; esac; done
      [ "$n" -le 1 ] || block "uniq with an output file writes files"
      ;;
    grep | rg)
      case "$seg" in
        *--pre* | *--hostname-bin* | *--engine*) block "unsafe $first option" ;;
      esac
      ;;
    git)
      sub="${2:-}"
      case "$sub" in
        diff | log | show | status | rev-parse | ls-files | blame | merge-base | shortlog) ;;
        *) block "git $sub is not allowed" ;;
      esac
      case "$seg" in
        *--output* | *--ext-diff*) block "unsafe git option" ;;
      esac
      ;;
    ./gradlew)
      shift
      skip=0
      for arg in "$@"; do
        if [ "$skip" = 1 ]; then skip=0; continue; fi
        case "$arg" in
          --tests) skip=1 ;;
          -I | --init-script* | -c | --settings-file* | -b | --build-file* | -g | --gradle-user-home* | -p | --project-dir*)
            block "gradle option $arg is not allowed" ;;
          -*) ;;
          test | cleanTest | ktlintCheck | detekt | check | compileKotlin | compileTestKotlin) ;;
          *) block "gradle task $arg is not allowed" ;;
        esac
      done
      ;;
    pnpm)
      case "${2:-}" in
        lint | typecheck | test | format:check | build | vitest) ;;
        *) block "pnpm ${2:-} is not allowed" ;;
      esac
      ;;
    *) block "$first is not an allowed command" ;;
  esac
done <<EOF
$segments
EOF

exit 0
