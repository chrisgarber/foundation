#!/usr/bin/env bash
# Build and push both images, recording the immutable registry digest from each build.
set -euo pipefail
: "${IMAGE_PREFIX:?registry/repository prefix}" "${RELEASE_SHA:?commit SHA}" "${PUBLIC_WEB_ENV:?public Vite settings}"
[[ "$RELEASE_SHA" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ]]
temp_dir=$(mktemp -d)
trap 'rm -rf -- "$temp_dir"' EXIT
printf '%s\n' "$PUBLIC_WEB_ENV" > "$temp_dir/public.env"
for component in api web; do
  image="$IMAGE_PREFIX/$component"
  docker buildx build --push --platform "${TARGET_PLATFORM:-linux/amd64}" --file deploy/Dockerfile \
    --target "$component" --tag "$image:$RELEASE_SHA" --metadata-file "$temp_dir/metadata.json" \
    --secret "id=public_web_env,src=$temp_dir/public.env" .
  digest=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["containerimage.digest"])' "$temp_dir/metadata.json")
  [[ "$digest" =~ ^sha256:[a-f0-9]{64}$ ]]
  printf '%s_IMAGE=%s@%s\n' "${component^^}" "$image" "$digest" >> "$temp_dir/release.env"
done
printf 'RELEASE_SHA=%s\n' "$RELEASE_SHA" >> "$temp_dir/release.env"
mv "$temp_dir/release.env" release.env
