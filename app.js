const $ = (id) => document.getElementById(id);
const sceneRoot = $("scenes");
let sceneCount = 0;

function addScene(heading = "", caption = "") {
  sceneCount += 1;
  const wrapper = document.createElement("div");
  wrapper.className = "scene";
  const headingId = `scene-heading-${sceneCount}`;
  const captionId = `scene-caption-${sceneCount}`;
  wrapper.innerHTML = `
    <div class="scene-head"><strong>SCENE ${sceneCount}</strong><button type="button" class="remove" aria-label="Remove scene">Remove</button></div>
    <div class="scene-fields">
      <label>On-screen heading<input id="${headingId}" maxlength="48" required></label>
      <label>Caption<input id="${captionId}" maxlength="180" required></label>
    </div>`;
  wrapper.querySelector("button").addEventListener("click", () => wrapper.remove());
  wrapper.querySelector(`#${headingId}`).value = heading;
  wrapper.querySelector(`#${captionId}`).value = caption;
  sceneRoot.appendChild(wrapper);
}

addScene("THE MAP TRICK", "Greenland looks enormous on many familiar world maps.");
addScene("THE PROJECTION", "Mercator stretches areas farther from the equator.");
addScene("THE REAL SCALE", "Africa is roughly fourteen times larger than Greenland.");

function getConfig() {
  const scenes = [...sceneRoot.querySelectorAll(".scene")].map((node) => ({
    heading: node.querySelector('input[id^="scene-heading-"]').value.trim(),
    caption: node.querySelector('input[id^="scene-caption-"]').value.trim()
  }));
  if (!scenes.length) throw new Error("Add at least one scene.");
  if (scenes.some((scene) => !scene.heading || !scene.caption)) throw new Error("Complete every scene heading and caption.");
  const narration = $("narration").value.trim();
  if (!narration) throw new Error("Add narration before exporting.");

  return {
    topic: $("topic").value.trim(),
    title: $("title").value.trim(),
    description: $("description").value.trim(),
    tags: $("tags").value.split(",").map((tag) => tag.trim()).filter(Boolean),
    narration,
    scenes,
    voice: { provider: $("voice-provider").value, voice_id: $("voice-id").value.trim() || null },
    video: { target_seconds: Number($("length").value), width: 1080, height: 1920, privacy_status: $("privacy").value }
  };
}

// Quote strings as JSON: valid YAML scalar syntax and safe for punctuation/newlines.
function toYaml(config) {
  const q = (value) => JSON.stringify(value ?? "");
  return [
    `topic: ${q(config.topic)}`,
    `title: ${q(config.title)}`,
    `description: ${q(config.description)}`,
    "tags:",
    ...config.tags.map((tag) => `  - ${q(tag)}`),
    `narration: ${q(config.narration)}`,
    "scenes:",
    ...config.scenes.flatMap((scene) => [
      `  - heading: ${q(scene.heading)}`,
      `    caption: ${q(scene.caption)}`
    ]),
    "voice:",
    `  provider: ${q(config.voice.provider)}`,
    `  voice_id: ${config.voice.voice_id ? q(config.voice.voice_id) : "null"}`,
    "video:",
    `  target_seconds: ${config.video.target_seconds}`,
    `  width: ${config.video.width}`,
    `  height: ${config.video.height}`,
    `  privacy_status: ${q(config.video.privacy_status)}`,
    ""
  ].join("\n");
}

$("add-scene").addEventListener("click", () => addScene());
$("short-form").addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    const yaml = toYaml(getConfig());
    const blob = new Blob([yaml], { type: "text/yaml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "shorts.yml";
    link.click();
    URL.revokeObjectURL(url);
    $("feedback").textContent = "Exported shorts.yml. Add it to the repository to use it in the workflow.";
  } catch (error) {
    $("feedback").textContent = error.message;
  }
});

$("preview").addEventListener("click", () => {
  try {
    const config = getConfig();
    $("preview-title").textContent = config.title;
    const root = $("preview-scenes");
    root.replaceChildren();
    config.scenes.forEach((scene, index) => {
      const card = document.createElement("article");
      card.className = "preview-card";
      const heading = document.createElement("strong");
      heading.textContent = `${String(index + 1).padStart(2, "0")} · ${scene.heading}`;
      const caption = document.createElement("p");
      caption.textContent = scene.caption;
      card.append(heading, caption);
      root.appendChild(card);
    });
    $("preview-panel").hidden = false;
    $("preview-panel").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    $("feedback").textContent = error.message;
  }
});