#!/bin/sh
# Run as an edgeless-ai org owner / repo admin. Creates the ruleset, then reads back the rule the Kanban gate reads.
set -e
gh api -X POST repos/edgeless-ai/edgelesslab.com/rulesets --input "$(dirname "$0")/ruleset.json" --jq '{id,name,enforcement}'
gh api repos/edgeless-ai/edgelesslab.com/rules/branches/main --jq '.[]|select(.type=="required_status_checks")|.parameters.required_status_checks'
