#!/usr/bin/env bash
set -euo pipefail

JAVELIN_BIN="${JAVELIN_BIN:-javelin}"

if [[ "${JAVELIN_BIN}" == */* ]]; then
  [[ -x "${JAVELIN_BIN}" ]] || {
    printf 'acceptance: installed binary is not executable: %s\n' "${JAVELIN_BIN}" >&2
    exit 127
  }
elif ! command -v "${JAVELIN_BIN}" >/dev/null 2>&1; then
  printf 'acceptance: installed binary is not on PATH: %s\n' "${JAVELIN_BIN}" >&2
  exit 127
fi

fixture="$(mktemp -d)"
trap 'rm -rf "${fixture}"' EXIT
world="${fixture}/world"
fake_bin="${fixture}/fake-bin"
git_log="${fixture}/git-calls"
mkdir -p "${world}" "${fake_bin}"

cat >"${fake_bin}/git" <<EOF
#!/usr/bin/env bash
printf '%s\\n' "\$*" >>"${git_log}"
exit 99
EOF
chmod +x "${fake_bin}/git"
export PATH="${fake_bin}:${PATH}"

json_path() {
  bun -e 'const value = JSON.parse(await Bun.stdin.text()); process.stdout.write(value.data.path)'
}

run_world() {
  (cd "${world}" && "${JAVELIN_BIN}" "$@")
}

run_world init --json >/dev/null
[[ "$(run_world version)" == "javelin 1.0.0" ]]
run_world world current --json >/dev/null

printf 'base\n' >"${world}/shared.txt"
run_world checkpoint --reason 'local base' --json >/dev/null
run_world publish --idempotency-key acceptance-local-v2 --json >/dev/null

run_world layer create alpha --from world --json >/dev/null
run_world layer create beta --from world --json >/dev/null
alpha_path="$(run_world layer path alpha --json | json_path)"
beta_path="$(run_world layer path beta --json | json_path)"
[[ "${alpha_path}" != "${beta_path}" ]]

printf 'alpha\n' >"${alpha_path}/alpha.txt"
(cd "${alpha_path}" && "${JAVELIN_BIN}" checkpoint --reason alpha --json >/dev/null)
run_world publish alpha --idempotency-key acceptance-alpha --json >/dev/null

printf 'beta\n' >"${beta_path}/beta.txt"
(cd "${beta_path}" && "${JAVELIN_BIN}" checkpoint --reason beta --json >/dev/null)
run_world publish beta --idempotency-key acceptance-beta --json >/dev/null

run_world layer create conflict-a --from world --json >/dev/null
run_world layer create conflict-b --from world --json >/dev/null
conflict_a="$(run_world layer path conflict-a --json | json_path)"
conflict_b="$(run_world layer path conflict-b --json | json_path)"
printf 'first\n' >"${conflict_a}/shared.txt"
printf 'second\n' >"${conflict_b}/shared.txt"
(cd "${conflict_a}" && "${JAVELIN_BIN}" checkpoint --reason first --json >/dev/null)
(cd "${conflict_b}" && "${JAVELIN_BIN}" checkpoint --reason second --json >/dev/null)
run_world publish conflict-a --idempotency-key acceptance-conflict-a --json >/dev/null
set +e
run_world publish conflict-b --idempotency-key acceptance-conflict-b --json >/dev/null
conflict_status=$?
set -e
[[ "${conflict_status}" -eq 4 ]]
run_world conflict list conflict-b --json >/dev/null

run_world layer create unwanted --from world --json >/dev/null
run_world discard unwanted --json >/dev/null
run_world discarded list --json >/dev/null
run_world history --json >/dev/null
run_world world restore v1 --accept-failing --reason acceptance --json >/dev/null

[[ ! -s "${git_log}" ]] || {
  printf 'acceptance: Javelin invoked Git:\n' >&2
  cat "${git_log}" >&2
  exit 1
}

printf 'acceptance: installed binary lifecycle passed; Git calls: 0\n'
