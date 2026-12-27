# Publishing and rights checklist

## 200-topic queue

The 200 entries in `topics.yml` are an editorial backlog, not completed scripts. Each entry needs research, a sourced narration, scene-by-scene visual direction, and a fact-check before it is eligible for publication. Do not turn a topic title into invented historical claims.

## Wikimedia Commons

For each visual, search Commons for the relevant map, photograph, or video. Download the original or a suitable high-resolution derivative and preserve the file page URL, creator, license, and required attribution. Commons files can have different licenses; check each file individually. Public-domain, CC BY, and CC BY-SA files have different requirements. Add attribution to the video description where required.

Useful API documentation: https://commons.wikimedia.org/wiki/Commons:API

## Real maps and historical borders

Use real geospatial data, not a decorative globe that merely resembles a map. Record the dataset name, version, source URL, date range, and license for each map. Modern country outlines do not represent historical borders. Historical boundary animations need period-specific datasets and careful date validation.

Potential sources include Natural Earth for modern generalized geography and specialist historical GIS projects for period boundaries. Verify licenses and coverage before use.

## Music

Use a track downloaded from YouTube Studio Audio Library or another source whose license explicitly permits YouTube use. Check attribution requirements for the exact track. See `assets/music/README.md`.

## SEO package for every upload

Prepare a unique title (accurate, compelling, under YouTube's title limit), first-two-lines description hook, concise source/attribution credits, relevant tags, a small set of relevant hashtags, and a 1280×720 thumbnail. Do not keyword-stuff or promise facts the video does not establish.

## Automation safety

Keep uploads private during initial tests. Review the rendered video, factual claims, source credits, music license, thumbnail, and metadata before enabling public publishing. GitHub Actions scheduled jobs can be delayed and a cron expression such as every other calendar date is not a guaranteed exact 48-hour interval.
