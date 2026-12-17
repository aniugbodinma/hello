#!/usr/bin/env bash
# Uploads every file in ./site to the Worker's KV namespace.
# Needs CLOUDFLARE_API_TOKEN with Workers KV edit access.
set -euo pipefail
cd "$(dirname "$0")/site"
find . -type f | sed 's#^\./##' | while read -r f; do
  npx -y wrangler@4 kv key put --namespace-id=75dd4ef38f7f4f10b72a9253f514990e --remote "$f" --path "$f"
done
