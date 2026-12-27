const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const YAML = require("yaml");
const sharp = require("sharp");
const { google } = require("googleapis");

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const OUTPUT = path.join(ROOT, "output");
const WIDTH = 1080;
const HEIGHT = 1920;

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required GitHub secret/environment variable: ${name}`);
  return value;
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;"
  })[char]);
}

function wrapText(text, maxChars = 25) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    if ((line + " " + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function svgForScene(scene, index, total, topic) {
  const titleLines = wrapText(scene.heading.toUpperCase(), 19).slice(0, 3);
  const captionLines = wrapText(scene.caption, 27).slice(0, 5);
  const title = titleLines.map((line, i) =>
    `<text x="92" y="${610 + i * 94}" class="title">${escapeXml(line)}</text>`
  ).join("");
  const captionStart = 1030 + titleLines.length * 10;
  const caption = captionLines.map((line, i) =>
    `<text x="96" y="${captionStart + i * 62}" class="caption">${escapeXml(line)}</text>`
  ).join("");
  const bars = Array.from({ length: 18 }, (_, i) => {
    const h = 110 + ((i * 47 + index * 29) % 300);
    return `<rect x="${80 + i * 54}" y="${1550 - h}" width="26" height="${h}" rx="8" fill="#29475a" opacity="${0.25 + (i % 4) * 0.12}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#101b2b"/><stop offset="1" stop-color="#203c4b"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <circle cx="890" cy="340" r="260" fill="#7dd3c7" opacity=".07"/>
  <circle cx="890" cy="340" r="180" fill="none" stroke="#7dd3c7" stroke-width="2" opacity=".2"/>
  <g>${bars}</g>
  <text x="92" y="160" class="kicker">A HISTORY SHORTS EXPLAINER</text>
  <text x="92" y="245" class="topic">${escapeXml(topic.slice(0, 48))}</text>
  <path d="M92 315 H988" stroke="#7dd3c7" stroke-width="4" opacity=".8"/>
  ${title}
  ${caption}
  <rect x="92" y="1730" width="896" height="8" rx="4" fill="#536a78"/>
  <rect x="92" y="1730" width="${896 * ((index + 1) / total)}" height="8" rx="4" fill="#7dd3c7"/>
  <text x="92" y="1800" class="footer">HISTORY · GEOGRAPHY · THE BIG PICTURE</text>
  <text x="988" y="1800" text-anchor="end" class="footer">${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</text>
  <style>
    .kicker{font:700 22px Arial,sans-serif;letter-spacing:5px;fill:#7dd3c7}
    .topic{font:500 25px Arial,sans-serif;fill:#b7c8d2}
    .title{font:800 76px Arial,sans-serif;fill:#f4f6f2;letter-spacing:-2px}
    .caption{font:400 43px Arial,sans-serif;fill:#d3e0e4}
    .footer{font:700 19px Arial,sans-serif;letter-spacing:3px;fill:#9db4bd}
  </style></svg>`;
}

async function createVoice(text, destination) {
  const apiKey = requiredEnv("ELEVENLABS_API_KEY");
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!voiceId) throw new Error("Set ELEVENLABS_VOICE_ID to the ID of a voice you are authorized to use.");
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.48, similarity_boost: 0.78, style: 0.22, use_speaker_boost: true }
    })
  });
  if (!response.ok) throw new Error(`ElevenLabs TTS failed (${response.status}): ${(await response.text()).slice(0, 500)}`);
  fs.writeFileSync(destination, Buffer.from(await response.arrayBuffer()));
}

async function renderVideo(config) {
  fs.mkdirSync(OUTPUT, { recursive: true });
  const audioPath = path.join(OUTPUT, "narration.mp3");
  await createVoice(config.narration, audioPath);

  const totalWords = config.narration.trim().split(/\s+/).length;
  const estimatedSeconds = Math.max(12, (totalWords / 145) * 60 * 1.12);
  const weights = config.scenes.map((scene) => Math.max(1, scene.caption.length + scene.heading.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const slidePaths = [];

  for (let i = 0; i < config.scenes.length; i++) {
    const svg = Buffer.from(svgForScene(config.scenes[i], i, config.scenes.length, config.topic));
    const pngPath = path.join(OUTPUT, `scene-${i + 1}.png`);
    await sharp(svg).png().toFile(pngPath);
    slidePaths.push(pngPath);
  }

  const args = [];
  for (let i = 0; i < slidePaths.length; i++) {
    const seconds = Math.max(3, estimatedSeconds * weights[i] / totalWeight);
    args.push("-loop", "1", "-t", seconds.toFixed(2), "-i", slidePaths[i]);
  }
  args.push("-i", audioPath);
  const filters = slidePaths.map((_, i) => `[${i}:v]scale=${WIDTH}:${HEIGHT},setsar=1,fps=30,format=yuv420p[v${i}]`);
  filters.push(`${slidePaths.map((_, i) => `[v${i}]`).join("")}concat=n=${slidePaths.length}:v=1:a=0[vout]`);
  args.push("-filter_complex", filters.join(";"), "-map", "[vout]", "-map", `${slidePaths.length}:a:0`,
    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-c:a", "aac", "-b:a", "160k",
    "-shortest", "-movflags", "+faststart", path.join(OUTPUT, "short.mp4"));
  await execFileAsync("ffmpeg", args, { maxBuffer: 10 * 1024 * 1024 });
  return path.join(OUTPUT, "short.mp4");
}

async function uploadToYouTube(config, videoPath) {
  const oauth2 = new google.auth.OAuth2(
    requiredEnv("YOUTUBE_CLIENT_ID"),
    requiredEnv("YOUTUBE_CLIENT_SECRET")
  );
  oauth2.setCredentials({ refresh_token: requiredEnv("YOUTUBE_REFRESH_TOKEN") });
  const youtube = google.youtube({ version: "v3", auth: oauth2 });
  const response = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: config.title.slice(0, 100),
        description: config.description,
        tags: config.tags,
        categoryId: "27"
      },
      status: {
        privacyStatus: config.video?.privacy_status || "private",
        selfDeclaredMadeForKids: false
      }
    },
    media: { body: fs.createReadStream(videoPath) }
  });
  return response.data;
}

async function main() {
  const configPath = path.join(ROOT, "shorts.yml");
  if (!fs.existsSync(configPath)) throw new Error("shorts.yml was not found in the repository root.");
  const config = YAML.parse(fs.readFileSync(configPath, "utf8"));
  if (!config.topic || !config.title || !config.narration || !Array.isArray(config.scenes) || !config.scenes.length) {
    throw new Error("shorts.yml must include topic, title, narration, and at least one scene.");
  }
  console.log(`Rendering: ${config.title}`);
  const videoPath = await renderVideo(config);
  console.log(`Video rendered: ${videoPath}`);
  if (process.env.RENDER_ONLY === "true") {
    console.log("RENDER_ONLY=true; upload skipped.");
    return;
  }
  const uploaded = await uploadToYouTube(config, videoPath);
  console.log(`Uploaded video ID: ${uploaded.id}`);
  console.log(`Visibility: ${config.video?.privacy_status || "private"}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});