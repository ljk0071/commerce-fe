#!/usr/bin/env bash
# Checks every planning doc in docs/planning against contract/openapi.yaml and
# the TLA+ spec it names, then runs TLC on every model of every named spec.
#
#   bash scripts/verify-specs.sh                    check all docs and run every model
#   bash scripts/verify-specs.sh --model SPEC CFG   run TLC on one model and print its output
#
# A spec spec/tla/Name.tla has the models spec/tla/Name.cfg and spec/tla/Name_*.cfg.
# Exits non-zero on a broken link, a frontmatter error, or any TLC failure.
# Needs bash 3.2 or later, java 11 or later, curl, awk, and grep.
set -euo pipefail

readonly TLA_VERSION=1.7.4
readonly TLA_SHA256=936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88
readonly TLA_URL="https://github.com/tlaplus/tlaplus/releases/download/v$TLA_VERSION/tla2tools.jar"

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
readonly ROOT
readonly TOOLS="$ROOT/.tools"
readonly JAR="$TOOLS/tla2tools-$TLA_VERSION.jar"
readonly CONTRACT="$ROOT/contract/openapi.yaml"
readonly PLANNING="$ROOT/docs/planning"
readonly KEYS="id title status api spec properties"

errors=0
fail() {
	echo "FAIL $*" >&2
	errors=$((errors + 1))
}

sha256() {
	if command -v sha256sum >/dev/null 2>&1; then
		sha256sum "$1" | awk '{ print $1 }'
	else
		shasum -a 256 "$1" | awk '{ print $1 }'
	fi
}

ensure_jar() {
	if [[ -f $JAR && $(sha256 "$JAR") == "$TLA_SHA256" ]]; then
		return 0
	fi
	command -v curl >/dev/null 2>&1 || { echo "FAIL curl is not installed" >&2; exit 1; }
	mkdir -p "$TOOLS"
	echo "Downloading tla2tools.jar v$TLA_VERSION"
	curl -fsSL --retry 3 -o "$JAR.download" "$TLA_URL"
	local got
	got=$(sha256 "$JAR.download")
	if [[ $got != "$TLA_SHA256" ]]; then
		rm -f "$JAR.download"
		echo "FAIL tla2tools.jar has sha256 $got, expected $TLA_SHA256" >&2
		exit 1
	fi
	mv "$JAR.download" "$JAR"
}

# run_tlc SPEC CFG LOG: runs TLC on one model, writes its output to LOG, returns its exit code.
run_tlc() {
	local spec=$1 cfg=$2 log=$3 meta code=0
	mkdir -p "$TOOLS"
	meta=$(mktemp -d "$TOOLS/states.XXXXXX")
	(cd "$(dirname "$spec")" && java -XX:+UseParallelGC -cp "$JAR" tlc2.TLC \
		-workers auto -cleanup -metadir "$meta" -config "$cfg" "$(basename "$spec")") >"$log" 2>&1 || code=$?
	rm -rf "$meta"
	return "$code"
}

# Prints "key<TAB>value" for each line of the YAML frontmatter of a doc.
frontmatter() {
	awk '
		NR == 1 { if ($0 != "---") { bad = "the first line is not ---"; exit } next }
		$0 == "---" { closed = 1; exit }
		{
			i = index($0, ":")
			if (i == 0) { bad = "line " NR " is not key: value"; exit }
			val = substr($0, i + 1)
			sub(/^ +/, "", val)
			sub(/ +$/, "", val)
			print substr($0, 1, i - 1) "\t" val
		}
		END {
			if (bad == "" && !closed) bad = "no closing ---"
			if (bad != "") { print bad > "/dev/stderr"; exit 1 }
		}' "$1"
}

# Prints the items of a flow list such as "[a, b]", one per line. Fails on any other form.
list_items() {
	[[ $1 == \[*\] ]] || return 1
	local inner=${1#\[}
	inner=${inner%\]}
	tr ',' '\n' <<<"$inner" | awk '{ gsub(/^ +| +$/, "") } NF'
}

# Prints the names that the INVARIANT and PROPERTY sections of a TLC cfg list.
cfg_checks() {
	awk '
		{ sub(/\\\*.*/, "") }
		{
			for (i = 1; i <= NF; i++) {
				if ($i ~ /^(INVARIANTS?|PROPERTY|PROPERTIES)$/) { on = 1; continue }
				if ($i ~ /^(SPECIFICATION|INIT|NEXT|CONSTANTS?|CONSTRAINTS?|ACTION_CONSTRAINTS?|SYMMETRY|VIEW|ALIAS|POSTCONDITION|CHECK_DEADLOCK)$/) { on = 0; continue }
				if (on) print $i
			}
		}' "$1"
}

# Reads the body of a doc. Prints one record per line:
#   CRIT <id>        a criterion heading "### XX-NN title"
#   TLA <name>       a "- 검증: tla: A, B" reference
#   BAD <line>       a 검증 line in neither form, or an e2e title without its criterion id
#   ORPHAN <line>    a 검증 line outside a criterion
#   UNVERIFIED <id>  a criterion without a 검증 line
body_records() {
	awk '
		function flush() { if (cur != "" && !verified) print "UNVERIFIED\t" cur }
		NR == 1 && $0 == "---" { fm = 1; next }
		fm == 1 { if ($0 == "---") fm = 2; next }
		/^#+ / {
			flush(); cur = ""; verified = 0
			if (match($0, /^### [A-Z]+-[0-9]+ /)) { cur = substr($0, 5, RLENGTH - 5); print "CRIT\t" cur }
			next
		}
		/^- 검증:/ {
			line = $0
			if (cur == "") { print "ORPHAN\t" NR; next }
			verified = 1
			if (line ~ /^- 검증: tla: [A-Za-z][A-Za-z0-9]*(, [A-Za-z][A-Za-z0-9]*)*$/) {
				sub(/^- 검증: tla: /, "", line)
				n = split(line, names, ", ")
				for (i = 1; i <= n; i++) print "TLA\t" names[i]
			} else if (index(line, "- 검증: e2e: " cur " ") != 1) {
				print "BAD\t" NR
			}
		}
		END { flush() }' "$1"
}

field() { awk -F'\t' -v k="$1" '$1 == k { print $2 }' <<<"$2"; }

SPECS=""
CRITERIA=""
OPS=""

check_doc() {
	local doc=$1 rel=${1#"$ROOT"/} name fm key
	name=$(basename "$doc" .md)
	if ! fm=$(frontmatter "$doc" 2>&1); then
		fail "$rel: frontmatter: $fm"
		return
	fi
	for key in $(cut -f1 <<<"$fm"); do
		[[ " $KEYS " == *" $key "* ]] || fail "$rel: unknown frontmatter key '$key'"
	done
	for key in $KEYS; do
		[[ -n $(field "$key" "$fm") ]] || fail "$rel: frontmatter has no $key"
	done

	local id status api spec props
	id=$(field id "$fm")
	status=$(field status "$fm")
	api=$(field api "$fm")
	spec=$(field spec "$fm")
	props=$(field properties "$fm")
	[[ $id == "$name" ]] || fail "$rel: id is '$id', expected '$name' (the file name)"
	case $status in draft | ready | done) ;; *) fail "$rel: status is '$status', expected draft, ready, or done" ;; esac

	local ops="" op
	ops=$(list_items "$api") || fail "$rel: api must be a list like [listProducts, getProduct]"
	OPS+="$ops"$'\n'
	for op in $ops; do
		if [[ ! $op =~ ^[A-Za-z][A-Za-z0-9]*$ ]] || ! grep -Eq "^[[:space:]]+operationId:[[:space:]]+$op[[:space:]]*$" "$CONTRACT"; then
			fail "$rel: operationId '$op' is not in contract/openapi.yaml"
		fi
	done

	local names="" cfg checks p
	names=$(list_items "$props") || fail "$rel: properties must be a list like [TypeOK, NoDuplicateItems]"
	if [[ $spec == none ]]; then
		[[ -z $names ]] || fail "$rel: spec is none, so properties must be []"
	elif [[ $spec != *.tla || ! -f $ROOT/$spec ]]; then
		fail "$rel: spec '$spec' is not an existing .tla file"
	else
		SPECS+="$spec"$'\n'
		cfg="${spec%.tla}.cfg"
		if [[ ! -f $ROOT/$cfg ]]; then
			fail "$rel: model $cfg is missing"
		else
			checks=$(cfg_checks "$ROOT/$cfg")
			for p in $names; do
				grep -qx "$p" <<<"$checks" || fail "$rel: property '$p' is not checked in $cfg"
			done
		fi
	fi

	local kind value
	while IFS=$'\t' read -r kind value; do
		case $kind in
		CRIT) CRITERIA+="$value"$'\n' ;;
		TLA) grep -qx "$value" <<<"$names" || fail "$rel: '- 검증: tla: $value' names a property that frontmatter properties does not list" ;;
		BAD) fail "$rel:$value: write '- 검증: tla: Name, Name' or '- 검증: e2e: <criterion id> <test title>'" ;;
		ORPHAN) fail "$rel:$value: 검증 line outside a '### XX-NN' criterion" ;;
		UNVERIFIED) fail "$rel: criterion $value has no 검증 line" ;;
		esac
	done < <(body_records "$doc")
}

# run_models SPEC: runs TLC on each model of SPEC and prints one line per model.
run_models() {
	local spec=$1 cfg name log code stats depth
	mkdir -p "$TOOLS/logs"
	for cfg in "$ROOT/${spec%.tla}.cfg" "$ROOT/${spec%.tla}"_*.cfg; do
		[[ -f $cfg ]] || continue
		name=${cfg#"$ROOT"/}
		log="$TOOLS/logs/$(basename "$cfg" .cfg).log"
		code=0
		run_tlc "$ROOT/$spec" "$cfg" "$log" || code=$?
		stats=$(grep -E '^[0-9]+ states generated, [0-9]+ distinct states found' "$log" | tail -1 || true)
		depth=$(grep -Eo 'depth of the complete state graph search is [0-9]+' "$log" | grep -Eo '[0-9]+$' || true)
		if [[ $code -eq 0 ]] && grep -q 'Model checking completed. No error has been found.' "$log"; then
			printf 'ok    %-38s %s, depth %s\n' "$name" "${stats%, 0 states left on queue.}" "$depth"
		else
			fail "$name: TLC exited with $code. Log: ${log#"$ROOT"/}"
			if grep -q 'Parsing or semantic analysis failed' "$log"; then
				grep -Ev '^(Parsing file|Semantic processing|TLC2 Version|Running |Starting|Finished)' "$log" | awk 'NF' | head -30 >&2 || true
			else
				grep -E '^Error:|^State [0-9]+:' "$log" >&2 || tail -20 "$log" >&2
			fi
		fi
	done
}

main() {
	command -v java >/dev/null 2>&1 || { echo "FAIL java is not installed" >&2; exit 1; }
	if [[ ${1:-} == --model ]]; then
		[[ $# -eq 3 ]] || { echo "usage: $0 --model SPEC CFG" >&2; exit 2; }
		ensure_jar
		local code=0
		run_tlc "$(cd "$(dirname "$2")" && pwd)/$(basename "$2")" "$(cd "$(dirname "$3")" && pwd)/$(basename "$3")" /dev/stdout || code=$?
		exit "$code"
	fi

	local doc found=0
	for doc in "$PLANNING"/*.md; do
		[[ -f $doc ]] || continue
		case $(basename "$doc") in README.md | _*) continue ;; esac
		found=1
		check_doc "$doc"
	done
	[[ $found -eq 1 ]] || fail "docs/planning has no planning docs"

	local dup tla spec op
	for op in $(awk '$1 == "operationId:" { print $2 }' "$CONTRACT"); do
		grep -qx "$op" <<<"$OPS" || fail "operationId $op in contract/openapi.yaml is in no planning doc's api"
	done
	for dup in $(sort <<<"$CRITERIA" | uniq -d); do
		fail "criterion id $dup appears in more than one place in docs/planning"
	done
	for tla in "$ROOT"/spec/tla/*.tla; do
		[[ -f $tla ]] || continue
		grep -qx "${tla#"$ROOT"/}" <<<"$SPECS" || fail "${tla#"$ROOT"/} is not the spec of any planning doc"
	done

	ensure_jar
	for spec in $(sort -u <<<"$SPECS"); do
		run_models "$spec"
	done

	if [[ $errors -gt 0 ]]; then
		echo "$errors problem(s) found" >&2
		exit 1
	fi
	echo "All planning docs link up and every model passes."
}

main "$@"
