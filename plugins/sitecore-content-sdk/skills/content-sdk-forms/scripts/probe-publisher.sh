#!/usr/bin/env bash
# probe-publisher.sh: read-only probe of the public SitecoreAI Forms publisher (GET /v1/forms/publisher/<form id>).
# It reads one form in several variants, checks the status codes this skill relies on, and lists the
# hosts and class names the form HTML names (your CSP list and your styling hooks). Nothing is submitted.
#
# Usage:
#   FORM_ID=<form id with region suffix> bash probe-publisher.sh --context-env <ENV NAME> [--env-file <file>] [--out <dir>]
#   bash probe-publisher.sh --help
#
#   --context-env  name of the environment variable that holds the PUBLIC browser context id
#                  (normally NEXT_PUBLIC_SITECORE_EDGE_CONTEXT_ID). The value is never printed and
#                  never put on a command line: it goes to curl through a mode-600 config file.
#   --env-file     read that variable from a dotenv file (e.g. .env.local) if it is not set already.
#   --out          folder for the response bodies (default: a new temp folder). The form HTML holds
#                  the public context id in its submit URL: do not commit that folder.
#   FORM_ID        environment variable: the form id exactly as the Forms builder shows it.
#   EDGE_PLATFORM_HOST  optional, default edge-platform.sitecorecloud.io.
#
# Exit: 0 every check passed · 1 a check failed (the matching rule in SKILL.md is suspect) · 2 usage or missing tool.
set -uo pipefail

usage() { sed -n '2,19p' "$0" | sed 's/^# \{0,1\}//'; }
CTX_ENV=""; ENV_FILE=""; OUT_DIR=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --context-env) CTX_ENV="${2:-}"; shift 2 ;;
    --env-file) ENV_FILE="${2:-}"; shift 2 ;;
    --out) OUT_DIR="${2:-}"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; usage >&2; exit 2 ;;
  esac
done
command -v curl >/dev/null || { echo "curl is required" >&2; exit 2; }
[ -n "$CTX_ENV" ] || { echo "--context-env <ENV NAME> is required" >&2; exit 2; }
[ -n "${FORM_ID:-}" ] || { echo "set FORM_ID (the form id with its region suffix)" >&2; exit 2; }
CTX="${!CTX_ENV:-}"
if [ -z "$CTX" ] && [ -n "$ENV_FILE" ]; then
  [ -f "$ENV_FILE" ] || { echo "env file not found: $ENV_FILE" >&2; exit 2; }
  CTX="$(grep -E "^${CTX_ENV}=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^"//' -e 's/"$//')"
fi
[ -n "$CTX" ] || { echo "the variable $CTX_ENV is empty or not set" >&2; exit 2; }

OUT_DIR="${OUT_DIR:-$(mktemp -d)}"; mkdir -p "$OUT_DIR"
CFG_DIR="$(mktemp -d)"; chmod 700 "$CFG_DIR"
cleanup() { rm -f "$CFG_DIR"/*.cfg; rmdir "$CFG_DIR" 2>/dev/null || true; }
trap cleanup EXIT
BASE="https://${EDGE_PLATFORM_HOST:-edge-platform.sitecorecloud.io}/v1/forms/publisher"
FAILS=0
check() { if [ "$1" = ok ]; then echo "PASS $2"; else echo "FAIL $2"; FAILS=$((FAILS + 1)); fi; }

# get <name> <url> [header-line]... : the URL and headers go through a curl config file, never argv.
get() {
  local name="$1" url="$2"; shift 2
  local cfg="$CFG_DIR/$name.cfg"; ( umask 077; : > "$cfg" )
  printf 'url = "%s"\n' "$url" >> "$cfg"
  for h in "$@"; do printf 'header = "%s"\n' "$h" >> "$cfg"; done
  curl -sS -K "$cfg" -o "$OUT_DIR/$name.body" -D "$OUT_DIR/$name.hdr" -w '%{http_code}' 2>/dev/null || echo 000
}
detail() { grep -o '"detail"[^,}]*' "$OUT_DIR/$1.body" 2>/dev/null | head -n 1; }

H="x-sitecore-contextid: $CTX"
SUFFIX=""; case "$FORM_ID" in *-*) SUFFIX="-${FORM_ID##*-}" ;; esac

c=$(get form "$BASE/$FORM_ID" "$H"); FORM_STATUS="$c"
echo "INFO form: HTTP $c, $(wc -c < "$OUT_DIR/form.body") bytes"
[ "$c" = 200 ] && check ok "form loads with the context id in the header" || check fail "form loads with the context id in the header (HTTP $c $(detail form))"

c=$(get unknown "$BASE/00000000000000000000000000000000$SUFFIX" "$H")
[ "$c" = 404 ] && grep -qi 'could not find form entity' "$OUT_DIR/unknown.body" && check ok "unknown id: 404 Could not find Form Entity" || check fail "unknown id: want 404 Could not find Form Entity, got $c $(detail unknown)"

if [ -n "$SUFFIX" ]; then
  c=$(get no-region "$BASE/${FORM_ID%-*}" "$H")
  [ "$c" = 404 ] && check ok "id without its region suffix: 404 (the suffix is part of the id)" || check fail "id without its region suffix: want 404, got $c"
else
  echo "INFO FORM_ID has no suffix after a dash: the region-suffix check is skipped"
fi

c=$(get wrong-context "$BASE/$FORM_ID" "x-sitecore-contextid: 0000000000000000000000")
[ "$c" = 404 ] && grep -qi 'no sitecore context' "$OUT_DIR/wrong-context.body" && check ok "wrong context id: 404 No sitecore context" || check fail "wrong context id: want 404 No sitecore context, got $c $(detail wrong-context)"
c=$(get no-context "$BASE/$FORM_ID")
[ "$c" = 404 ] && check ok "no context id: 404" || check fail "no context id: want 404, got $c"

c=$(get context-in-query "$BASE/$FORM_ID?sitecoreContextId=$CTX")
[ "$c" = 200 ] && check ok "context id as query parameter still accepted (older SDKs send it this way)" || check fail "context id as query parameter: want 200, got $c"

for l in en de-DE ja-JP; do
  c=$(get "lang-$l" "$BASE/$FORM_ID?language=$l" "$H")
  if cmp -s "$OUT_DIR/form.body" "$OUT_DIR/lang-$l.body"; then same="same body as no language"; else same="DIFFERENT body"; fi
  echo "INFO ?language=$l: HTTP $c, $same"
done

pcfg="$CFG_DIR/preflight.cfg"; ( umask 077; : > "$pcfg" )
printf 'url = "%s"\nrequest = "OPTIONS"\nheader = "Origin: https://example.org"\nheader = "Access-Control-Request-Method: GET"\nheader = "Access-Control-Request-Headers: x-sitecore-contextid"\n' "$BASE/$FORM_ID" >> "$pcfg"
curl -sS -K "$pcfg" -o /dev/null -D "$OUT_DIR/preflight.hdr" 2>/dev/null || true
grep -qi '^access-control-allow-origin: \*' "$OUT_DIR/preflight.hdr" && check ok "CORS: any origin may load the form (allow-origin *)" || check fail "CORS: allow-origin * not seen"

if [ "$FORM_STATUS" = 200 ]; then
  echo "INFO <script> elements: $(grep -o '<script' "$OUT_DIR/form.body" | wc -l), <style> elements: $(grep -o '<style' "$OUT_DIR/form.body" | wc -l)"
  echo "INFO context id occurrences in the form HTML: $(grep -cF -- "$CTX" "$OUT_DIR/form.body" || true) (value not shown)"
  echo "INFO hosts named in the form HTML (your CSP list):"
  # tenant-specific sitecorecloud.io hosts are reduced to their public pattern (e.g. forms-assets-*.sitecorecloud.io)
  grep -oE 'https?://[A-Za-z0-9.-]+' "$OUT_DIR/form.body" \
    | sed -E -e 's#^(https?://)forms-assets[^/]*[.]sitecorecloud[.]io$#\1forms-assets-*.sitecorecloud.io#' -e '/(edge-platform|forms-assets-[*])[.]sitecorecloud[.]io$/!s#^(https?://)[^/]*[.]sitecorecloud[.]io$#\1*.sitecorecloud.io#' \
    | sort | uniq -c | sort -rn | sed 's/^/  /'
  echo "INFO most used class names (your styling hooks):"
  grep -oE 'class="[^"]+"' "$OUT_DIR/form.body" | sed -e 's/^class="//' -e 's/"$//' | tr ' ' '\n' | grep -v '^$' | sort | uniq -c | sort -rn | head -n 25 | sed 's/^/  /'
fi
echo "INFO bodies in $OUT_DIR"
[ "$FAILS" -eq 0 ] && { echo "RESULT PASS"; exit 0; } || { echo "RESULT FAIL ($FAILS failed)"; exit 1; }
