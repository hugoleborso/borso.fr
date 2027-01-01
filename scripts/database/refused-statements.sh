#!/usr/bin/env bash
# What the refusals of Aurora DSQL cost production over the last 7 days, read from the logs:
#   - each request, socket message and scheduled run with a failed database call, and how many failed for their caller
#   - the sweep of Last Loop, which does the same reads each minute, with a refusal beside without one
#   - the API processes an uncaught error ended
# Usage: scripts/database/refused-statements.sh
# See docs/dantotsus/the-read-every-deploy-could-break.md.
set -euo pipefail

SWEEPER=/aws/lambda/last-loop-lepin-prod-api
DAYS=7
DAY_SECONDS=86400
NOW=$(date +%s)
REGION=eu-west-3

read_logs() {
  local groups="$1" start="$2" end="$3" query="$4" id status
  # shellcheck disable=SC2086 -- one argument per log group
  id=$(aws logs start-query --region "$REGION" --log-group-names $groups --start-time "$start" --end-time "$end" \
    --query-string "$query" --query queryId --output text)
  until
    status=$(aws logs get-query-results --region "$REGION" --query-id "$id" --query status --output text)
    [[ "$status" != Scheduled && "$status" != Running ]]
  do sleep 1; done
  [[ "$status" == Complete ]] || { echo "the log query ended as $status" >&2; exit 1; }
  aws logs get-query-results --region "$REGION" --query-id "$id" --query "results[*][*].value" --output json |
    node -e 'for (const row of JSON.parse(require("fs").readFileSync(0, "utf8"))) console.log(row.join("\t"))'
}

since=$((NOW - DAYS * DAY_SECONDS))
groups="/aws/lambda/pragma-prod-api /aws/lambda/pragma-prod-websocket $SWEEPER"
echo "Requests, messages and runs with a failed database call, then those that failed for their caller:"
read_logs "$groups" "$since" "$NOW" 'filter `database.failures` > 0 | stats count(*) as refused, sum(`http.response.status_code` >= 500 or outcome = "error") as failed'
echo "API processes ended by an uncaught error:"
read_logs "$groups" "$since" "$NOW" 'filter @message like /Runtime exited|Uncaught/ | stats count(*) as ended' | grep . || echo 0

echo "Sweeps of Last Loop, by number of refusals:"
for ((day = 0; day < DAYS; day++)); do
  start=$((since + day * DAY_SECONDS))
  read_logs "$SWEEPER" "$start" "$((start + DAY_SECONDS - 1))" \
    'filter @type = "REPORT" or `scheduled.job` = "registration-sweep" | sort @timestamp asc | limit 10000 | display @logStream, coalesce(@duration, concat("sweep ", `database.failures`))'
done | node -e '
  const refusals = new Map(), durations = {};
  for (const line of require("fs").readFileSync(0, "utf8").trim().split("\n")) {
    const [stream, value] = line.split("\t");
    if (value.startsWith("sweep")) refusals.set(stream, value.slice(6) || "0");
    else if (refusals.has(stream)) { (durations[refusals.get(stream)] ??= []).push(Number(value)); refusals.delete(stream); }
  }
  for (const [count, all] of Object.entries(durations)) {
    const sorted = all.toSorted((one, other) => one - other);
    console.log(`${count} refusals: ${sorted.length} sweeps, median ${Math.round(sorted[Math.floor(sorted.length / 2)])} ms`);
  }'
