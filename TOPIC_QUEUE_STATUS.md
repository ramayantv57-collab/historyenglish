# Topic queue and automation status

- [x] Add 200 ideas across five formats.
- [x] Add a scheduled workflow with a 48-hour minimum publishing interval.
- [x] Generate research-backed narration and SEO metadata with web search.
- [x] Search Wikimedia Commons and filter for accepted public-domain/Creative Commons license labels.
- [x] Render Natural Earth world maps with scene-specified region highlights.
- [x] Render simple 2D/isometric explanatory diagrams, zoom motion, and burned captions.
- [x] Generate a 1280×720 thumbnail and attempt YouTube thumbnail upload.
- [x] Upload videos with public visibility and rotate through unused topics.
- [ ] Add GitHub Actions secrets (OpenAI, ElevenLabs, YouTube OAuth).
- [ ] Add a licensed YouTube Audio Library track at `assets/music/background.mp3` and its exact credit as `MUSIC_ATTRIBUTION`.
- [ ] Run the workflow once and inspect the output artifact and YouTube upload.

The topic list is an idea backlog; the pipeline researches and drafts one episode per run. AI research is not guaranteed error-free. Wikimedia search may fail to find enough suitable media and will stop the upload if fewer than two accepted assets are found. Historical border videos need dedicated historical GIS datasets; the current map layer uses modern Natural Earth country boundaries and must not be represented as period-accurate borders.
