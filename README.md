# History Shorts Studio

Automated research-assisted YouTube Shorts for geography and history. The scheduled pipeline selects the next unused topic, researches it with web search, writes a short script and SEO package, finds reusable Wikimedia Commons visuals, renders animated vertical scenes with maps/diagrams/captions, creates a thumbnail, and uploads publicly.

## Current pipeline

- `topics.yml`: 200 topic ideas across five formats.
- `pipeline.js`: scheduled content research, Commons media search and license filtering, Natural Earth world-map rendering, simple 2D/isometric diagram cards, motion/zoom video rendering, voiceover, captions, thumbnail, SEO metadata, and YouTube upload.
- `.github/workflows/auto-publish.yml`: runs daily at 14:00 UTC. The script enforces at least 48 hours between successful uploads, so the intended cadence is one public Short every two days. GitHub cron can be delayed; this is a minimum interval, not an exact-to-the-minute scheduler.
- `schedule-state.json`: remembers the last successful public upload and which topics have already been used.
- `index.html`, `styles.css`, `app.js`: browser-based story editor and YAML exporter.
- `shorts.js`: earlier manual renderer retained for compatibility.

## Required GitHub secrets

Add these in **Settings → Secrets and variables → Actions → New repository secret**:

- `OPENAI_API_KEY`: OpenAI API key used with Responses API web search to research the next topic and draft the episode.
- `ELEVENLABS_API_KEY`: ElevenLabs API key.
- `ELEVENLABS_VOICE_ID`: choose a natural American-English documentary voice other than Brian Multilingual in your ElevenLabs account and paste its voice ID here. The code uses ElevenLabs multilingual TTS.
- `YOUTUBE_CLIENT_ID`: Google OAuth 2.0 client ID with YouTube Data API v3 enabled.
- `YOUTUBE_CLIENT_SECRET`: matching OAuth client secret.
- `YOUTUBE_REFRESH_TOKEN`: refresh token for the channel that will publish.
- `MUSIC_ATTRIBUTION`: exact attribution text for the chosen Audio Library track (artist/title/license credit as required).

Optional repository variable:
- `OPENAI_MODEL`: model name available to your API project; defaults to `gpt-4.1`.

Never put credentials in source files or `shorts.yml`.

## Required music setup

The scheduled pipeline intentionally refuses to publish if `assets/music/background.mp3` is missing. While signed into the channel, download a suitable track from **YouTube Studio → Audio Library**, check that track's specific attribution requirements, and place it at `assets/music/background.mp3` in a private repository or otherwise provide it to the workflow. Set `MUSIC_ATTRIBUTION` to the required credit. The pipeline does not scrape or bypass the Audio Library.

## How scheduling works

The workflow checks once daily at 14:00 UTC. `pipeline.js` compares the current time with `schedule-state.json` and exits unless at least 48 hours have passed since the last successful upload. On a due run it chooses the next unused idea, creates the episode, and uploads with `privacyStatus: public`. After a successful upload, the workflow commits the updated state to the repository.

To test manually, open **Actions → Automated public Shorts (48-hour gate) → Run workflow**. A manual run still observes the 48-hour guard.

## Media, maps and motion

- Wikimedia Commons API search downloads image derivatives up to 1920px where available. The pipeline accepts only file metadata identifying CC BY, CC BY-SA, CC0 or public-domain material and adds asset credits to the description.
- Country outlines are rendered from the `world-atlas` Natural Earth dataset and highlighted when the generated scene supplies matching region names. This is a modern world map, not a historical-boundary dataset.
- Scene images receive a slow zoom/pan effect. Generated SVG diagrams provide simple isometric/2D explanatory visuals; they are not bespoke 3D models.
- Voiceover is generated with the configured alternative ElevenLabs voice. Captions are timed across the narration and burned into the video.
- Each episode gets a phone-readable thumbnail (1280×720), title, description, tags, hashtags, source links and asset credits. The pipeline attempts to set the thumbnail through the YouTube API.

## Important limitations and safety

- The 200 topics are ideas, not pre-verified scripts. Each scheduled run uses web search to draft a researched episode, but AI can still misunderstand sources or produce errors. Public automatic publishing therefore carries factual and reputational risk. Check workflow artifacts and analytics regularly.
- Commons licensing is file-specific. The code filters known permissive/public-domain labels, but you should still inspect attribution and license conditions.
- Natural Earth provides modern generalized geography. Historical borders, battle routes and territorial changes need period-specific geospatial datasets; the pipeline must not present modern borders as historical ones.
- A Commons image search can return unsuitable or irrelevant media. The job requires at least two accepted assets and stops if it cannot find them.
- The thumbnail API may require the channel to be eligible for custom thumbnails.
- GitHub scheduled workflows may start late. The 48-hour guard prevents more frequent uploads but cannot guarantee an exact upload minute.
- YouTube API quota, OAuth verification, channel eligibility, copyright checks and platform policies still apply.

## Run locally

Requires Node.js 22+, FFmpeg, a licensed background music file, and the secrets above.

```bash
npm install
node pipeline.js
```

The public workflow is enabled by `.github/workflows/auto-publish.yml`. Do not enable it until all secrets and the licensed music asset are in place.
