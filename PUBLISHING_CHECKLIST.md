# Automated publishing checklist

## Topic and research
- The `topics.yml` file contains 200 ideas, not verified scripts.
- `pipeline.js` uses OpenAI Responses web search to create a script, 5-7 scenes, SEO metadata and a source list for the next unused topic.
- AI can still misread evidence. Review source links and factual claims in each workflow artifact regularly.

## Visual assets and maps
- The pipeline searches Wikimedia Commons, downloads large image derivatives, and accepts files whose metadata indicates CC BY, CC BY-SA, CC0 or public domain.
- It writes asset attribution into the YouTube description and stops if fewer than two accepted images are found.
- A Natural Earth map is rendered with scene-requested region highlights. This is modern geography; historical borders need a separate period-specific GIS dataset.
- Simple SVG isometric and cross-section diagrams, zoom motion, and captions are rendered into each vertical video.

## Music
- Add `assets/music/background.mp3` from YouTube Studio Audio Library after checking that specific track's terms.
- Set the exact credit line in the `MUSIC_ATTRIBUTION` GitHub Actions secret.
- The pipeline refuses to publish if either is missing.

## SEO and upload
- The generated package includes a concise title, description, tags, hashtags, source links, asset credits and a 1280×720 thumbnail.
- Videos upload with public visibility. The workflow runs daily but the script enforces a minimum 48-hour gap between successful uploads.
- The thumbnail upload is attempted through the YouTube Data API; channel eligibility can affect it.

## Required GitHub Actions secrets
`OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN`, and `MUSIC_ATTRIBUTION`.

Public automation means videos can go live without manual approval. Verify credentials, music rights, and a test run before relying on it. YouTube API quota, copyright review, and scheduled-workflow delays still apply.
