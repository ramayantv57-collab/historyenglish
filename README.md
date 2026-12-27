# History Shorts Studio

A small, data-driven starter for creating vertical geography and history explainers and uploading them to YouTube.

## What it does

- `index.html`, `styles.css`, and `app.js`: browser-based editor for story details and scene cards. Export a `shorts.yml` configuration.
- `shorts.js`: creates narration using ElevenLabs, renders 1080×1920 scene cards with FFmpeg, and uploads the MP4 using the YouTube Data API.
- `.github/workflows/shorts.yml`: manually triggered GitHub Actions workflow. It can render only (default) or render and upload.

The first version is a text-led visual template. It does not yet generate researched map animations, discover new topics, or automatically verify historical claims. Those are sensible next modules; keep the source research and fact-checking step before publication.

## Set up GitHub Actions secrets

In the repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

- `ELEVENLABS_API_KEY`: your ElevenLabs API key.
- `ELEVENLABS_VOICE_ID`: the ID of a voice you are authorized to use. If you choose “Brian Multilingual” in your ElevenLabs account, use that voice's ID here.
- `YOUTUBE_CLIENT_ID`: OAuth 2.0 client ID from a Google Cloud project with YouTube Data API v3 enabled.
- `YOUTUBE_CLIENT_SECRET`: matching OAuth client secret.
- `YOUTUBE_REFRESH_TOKEN`: OAuth refresh token for the YouTube channel that should receive the upload.

Do not put API keys, OAuth tokens, or client secrets in `shorts.yml`, browser JavaScript, or source control.

## First run

1. Edit `shorts.yml` and fact-check every statement. Replace the example story with your own researched script and scene captions.
2. Confirm the voice ID and all GitHub secrets.
3. In GitHub, open **Actions → Render and upload YouTube Short → Run workflow**.
4. Leave **render_only** enabled for the first run. Download the `youtube-short` artifact and review the result.
5. When you are satisfied, run again with `render_only` disabled. The upload visibility is controlled by `video.privacy_status`; it defaults to `private`.

## Run locally

Requirements: Node.js 20+, FFmpeg, and the secrets above.

```bash
npm install
npm run render
```

To upload locally after reviewing the rendered file:

```bash
npm run publish
```

## Important notes

- The renderer uses a clean, text-led scene-card template; it is not a GIS engine. Real-geometry map overlays, historical boundary datasets, source citations, and data-race templates are planned extensions.
- YouTube may apply API quota limits and channel eligibility rules. Uploads can fail until the Google OAuth consent and YouTube Data API configuration are complete.
- A successful API upload does not guarantee that YouTube will classify a video as a Short. Keep it vertical and within YouTube's current Shorts length requirements.
- Only use narration voices, maps, footage, music, and sound effects that you have permission to use.
- Review factual accuracy, title, captions, and the final video before switching visibility to public.

## Expanded editorial backlog

- `topics.yml` contains 200 topic ideas across five formats: true-scale geography, border evolution, map battles/strategy, vanished places, and historical data.
- `PUBLISHING_CHECKLIST.md` explains source verification, Commons licensing, real-map data, music rights, and SEO requirements.
- `TOPIC_QUEUE_STATUS.md` tracks what remains before unattended publishing is enabled.
- `assets/music/README.md` explains how to add a track from YouTube Studio Audio Library and preserve attribution.

**Important:** the 200 topics are ideas, not researched scripts. The current `shorts.js` still renders the single `shorts.yml` example and its text-led visual template. It does not yet rotate through the 200 topics or create historical map animations. A scheduled public uploader should not be enabled until the topic queue has complete, fact-checked scripts and the media pipeline has been tested; otherwise it could repeatedly publish the same example or invent unsupported details.
