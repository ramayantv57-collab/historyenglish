# Required background music

The automated public pipeline requires this file:

`assets/music/background.mp3`

1. Sign in to the YouTube channel's **YouTube Studio → Audio Library**.
2. Choose a track whose usage terms allow it in your YouTube videos.
3. Check whether attribution is required and copy the exact credit line.
4. Add the MP3 to this path in a private repository or another workflow-accessible location, only if the track's terms permit that storage/use.
5. Add the exact credit to GitHub Actions secret `MUSIC_ATTRIBUTION`.

The pipeline mixes the track quietly under narration and refuses to publish if the MP3 or attribution secret is missing. It does not scrape YouTube Audio Library or download tracks without the channel owner's authenticated action. Track terms vary; check the specific track rather than assuming all tracks are attribution-free.
