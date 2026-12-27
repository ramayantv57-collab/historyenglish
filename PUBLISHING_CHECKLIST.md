# Automated publishing checklist

## Topic and research
- The `topics.yml` file contains 200 ideas, not verified scripts.
- `pipeline.js` uses the Gemini API with Google Search grounding to create a sourced script, 5-7 scenes, SEO metadata and source links.
- Default model: `gemini-3.5-flash-lite` (the retired `gemini-2.5-flash` value is automatically replaced).
- AI can still misread evidence. Review factual claims and source links in workflow artifacts regularly.

## Narration
- Narration uses Microsoft Edge TTS voice `en-US-BrianMultilingualNeural` via the `edge-tts` command-line package.
- No ElevenLabs API key or voice ID is required.

## Visual assets and maps
- The pipeline searches Wikimedia Commons and filters metadata for CC BY, CC BY-SA, CC0 or public-domain labels.
- Asset credits are added to the YouTube description; publishing stops if fewer than two suitable images are found.
- A Natural Earth map is rendered with scene-requested region highlights. This is modern geography; historical borders need a separate period-specific GIS dataset.
- Simple SVG isometric and cross-section diagrams, zoom motion, and captions are rendered into each vertical video.

## Music
- The required file is `bgm.mp3` in the repository root (the file already uploaded to this repository).
- Set the exact credit line in the `MUSIC_ATTRIBUTION` GitHub Actions secret.
- The pipeline refuses to publish if either is missing.

## SEO and upload
- The generated package includes a title, description, tags, hashtags, source links, asset credits and a 1280x720 thumbnail.
- Videos upload with public visibility. The workflow runs daily but enforces a minimum 48-hour gap between successful uploads.
- YouTube API quota, copyright review and scheduled-workflow delays still apply.

## Required GitHub Actions secrets
`GEMINI_API_KEY`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`, and `MUSIC_ATTRIBUTION`.

Public automation means videos can go live without manual approval. Verify credentials, music rights, and a test run before relying on it.
