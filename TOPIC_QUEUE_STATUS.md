# Topic queue and automation status

- [x] Add 200 ideas across five formats.
- [x] Add a scheduled workflow with a 48-hour minimum publishing interval.
- [x] Generate research-backed narration and SEO metadata with Gemini and Google Search grounding.
- [x] Narrate with Microsoft Edge TTS `en-US-BrianMultilingualNeural`.
- [x] Search Wikimedia Commons and filter for accepted public-domain/Creative Commons license labels.
- [x] Render Natural Earth world maps with scene-specified region highlights.
- [x] Render simple 2D/isometric explanatory diagrams, zoom motion, and burned captions.
- [x] Generate a 1280x720 thumbnail and attempt YouTube thumbnail upload.
- [x] Configure public YouTube uploads and rotate through unused topics.
- [ ] Verify GitHub Actions secrets: Gemini API key, YouTube OAuth credentials, and music attribution.
- [ ] Confirm `assets/music/background.mp3` exists in the repository at the exact required path.
- [ ] Run the workflow once and inspect the output artifact and YouTube upload.

The topic list is an idea backlog; the pipeline researches and drafts one episode per run. AI research is not guaranteed error-free. Wikimedia search may fail to find enough suitable media and will stop the upload if fewer than two accepted assets are found. Historical border videos need dedicated historical GIS datasets; the current map layer uses modern Natural Earth country boundaries and must not be represented as period-accurate borders.