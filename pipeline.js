const fs = require("node:fs");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const YAML = require("yaml");
const sharp = require("sharp");
const topojson = require("topojson-client");
const d3 = require("d3-geo");
const { google } = require("googleapis");
const run = promisify(execFile);
const ROOT = process.cwd();
const OUT = path.join(ROOT, "output");
const W = 1080, H = 1920;
function env(n) { if (!process.env[n]) throw new Error("Missing GitHub secret: " + n); return process.env[n]; }
function esc(s) { return String(s || "").replace(/[&<>"]/g, function(c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
function wrap(s, max) { const out=[]; let line=""; String(s).split(/\s+/).forEach(function(w){ if ((line+" "+w).trim().length>max && line) {out.push(line);line=w;} else line=(line+" "+w).trim(); }); if(line)out.push(line); return out; }
async function ai(prompt) {
 const configuredModel=process.env.GEMINI_MODEL||'';
 const model=(!configuredModel||configuredModel==='gemini-2.5-flash')?'gemini-3.5-flash-lite':configuredModel;
 const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent?key='+encodeURIComponent(env('GEMINI_API_KEY'));
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:0.35}})});
 if(!r.ok) throw new Error('Gemini API error '+r.status+': '+(await r.text()).slice(0,500));
 const d=await r.json();
 const t=(d.candidates||[]).flatMap(x=>x.content?.parts||[]).map(x=>x.text||'').join('\n');
 const m=t.match(/\{[\s\S]*\}/); if(!m) throw new Error('Gemini response was not valid JSON: '+t.slice(0,300));
 return JSON.parse(m[0]);
}
async function wikipediaResearch(topic) {
 const searchUrl=new URL("https://en.wikipedia.org/w/api.php");
 searchUrl.search=new URLSearchParams({action:"query",list:"search",srsearch:topic.title,srlimit:"4",format:"json"});
 const sr=await fetch(searchUrl.toString(),{headers:{"User-Agent":"HistoryShortsStudio/1.0 (automated educational video research)"}});
 if(!sr.ok)throw new Error("Free research source search failed: HTTP "+sr.status);
 const searchData=await sr.json(),hits=(searchData.query?.search||[]).slice(0,4);
 if(hits.length<2)throw new Error("Not enough Wikipedia reference pages found; upload stopped.");
 const detailUrl=new URL("https://en.wikipedia.org/w/api.php");
 detailUrl.search=new URLSearchParams({action:"query",pageids:hits.map(x=>x.pageid).join("|"),prop:"extracts",exintro:"1",explaintext:"1",format:"json"});
 const dr=await fetch(detailUrl.toString(),{headers:{"User-Agent":"HistoryShortsStudio/1.0 (automated educational video research)"}});
 if(!dr.ok)throw new Error("Free research source retrieval failed: HTTP "+dr.status);
 const detailData=await dr.json(),pages=detailData.query?.pages||{};
 return hits.map(function(hit){const page=pages[String(hit.pageid)];return {title:hit.title,url:"https://en.wikipedia.org/?curid="+hit.pageid,extract:String(page?.extract||"").slice(0,2200)};}).filter(x=>x.extract.length>100);
}
async function research(topic) {
 const sourceDocs=await wikipediaResearch(topic);
 if(sourceDocs.length<2)throw new Error("Not enough usable reference extracts; upload stopped.");
 const evidence=sourceDocs.map(function(s){return "SOURCE: "+s.title+"\nURL: "+s.url+"\nREFERENCE EXTRACT: "+s.extract;}).join("\n\n");
 const prompt="Create an educational history/geography short about: "+topic.title+". Use ONLY the factual evidence in the reference extracts below; do not add unsupported dates, quotes, statistics or causal claims. If sources disagree or evidence is insufficient, say so cautiously or return {error:'insufficient sources'}. These are encyclopedia references, not primary sources; do not describe them as primary sources. The sources array must use only the exact supplied titles and URLs.\n\n"+evidence+"\n\nWrite a 40-58 second YouTube Short for US/UK/European English viewers, natural warm American documentary narration. Return ONLY JSON with keys title, description, tags (8-15), hashtags (3), thumbnail_text (2-5 words), narration (100-135 words), sources (at least 2 objects with title/url copied exactly from supplied references), scenes (5-7 objects with heading, caption, visual_query for Wikimedia Commons, map_highlight array of real country/region names, diagram_type none/timeline/route/comparison/cross_section, diagram_labels array). Use diagrams to explain concepts that photos cannot explain.";
 let e=await ai(prompt);
 if(e.error||!e.title||!e.narration||!Array.isArray(e.scenes)||e.scenes.length<4)throw new Error("Episode failed research quality checks");
 let narrationWords=String(e.narration).trim().split(/\s+/).filter(Boolean).length;
 if(narrationWords<85) {
  console.warn("Gemini returned only "+narrationWords+" narration words; requesting one fact-checked expansion.");
  const repairPrompt="Expand ONLY the narration in this episode to 105-125 spoken words for a 40-58 second YouTube Short. Keep every factual claim within the supplied reference extracts. Do not add new facts, dates, statistics, quotes, or unsupported claims. Preserve the existing tone and topic. Return ONLY valid JSON with one key: narration.\n\nREFERENCE EXTRACTS:\n"+evidence+"\n\nCURRENT EPISODE:\n"+JSON.stringify(e);
  const repaired=await ai(repairPrompt);
  if(repaired&&typeof repaired.narration==="string") {
   const repairedWords=repaired.narration.trim().split(/\s+/).filter(Boolean).length;
   if(repairedWords>narrationWords){e.narration=repaired.narration;narrationWords=repairedWords;}
  }
 }
 if(narrationWords<85)throw new Error("Narration is too short after one expansion attempt ("+narrationWords+" words); upload stopped to avoid an under-length Short.");
 e.sources=sourceDocs.slice(0,3).map(function(s){return {title:s.title,url:s.url};});
 return e;
}
async function commons(q,dest) {
 const queries=[String(q||"").trim(),String(q||"").trim()+" map",String(q||"").trim()+" geography", "Texas Europe geography map"];
 const tried=new Set();
 for(const query of queries) {
  if(!query||tried.has(query))continue; tried.add(query);
  const p=new URLSearchParams({action:"query",generator:"search",gsrsearch:query,gsrnamespace:"6",gsrlimit:"30",prop:"imageinfo",iiprop:"url|extmetadata",iiurlwidth:"1920",format:"json"});
  const r=await fetch("https://commons.wikimedia.org/w/api.php?"+p,{headers:{"User-Agent":"HistoryShortsStudio/1.0 (educational video; Wikimedia Commons media attribution)"}});
  if(!r.ok){console.warn("Commons search failed ("+r.status+") for: "+query);continue;}
  const data=await r.json();
  for(const page of Object.values(data.query?.pages||{})) {
   const info=page.imageinfo&&page.imageinfo[0]; if(!info)continue;
   const meta=info.extmetadata||{},license=String(meta.LicenseShortName?.value||meta.UsageTerms?.value||"").replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").trim();
   const lic=license.toLowerCase();
   const prohibited=/\b(nc|nd|non.?commercial|no.?derivatives)\b/.test(lic);
   const allowed=!prohibited&&(lic.startsWith("cc0")||lic.startsWith("public domain")||lic==="pd"||lic.startsWith("cc by")||lic.startsWith("cc by-sa"));
   if(!allowed)continue;
   const url=info.thumburl||info.url; if(!url)continue;
   let ext=""; try{ext=path.extname(new URL(url).pathname).toLowerCase();}catch(_){continue;}
   if(![".jpg",".jpeg",".png",".webp",".svg",".tif",".tiff"].includes(ext))continue;
   const file=await fetch(url,{headers:{"User-Agent":"HistoryShortsStudio/1.0 (educational video; Wikimedia Commons media attribution)"}});
   if(!file.ok)continue;
   const bytes=Buffer.from(await file.arrayBuffer()); if(bytes.length<5000)continue;
   try{await sharp(bytes,{limitInputPixels:40000000}).metadata();}catch(_){continue;}
   fs.writeFileSync(dest,bytes);
   const artist=String(meta.Artist?.value||"creator not stated").replace(/<[^>]*>/g,"").replace(/\s+/g," ").trim();
   return {file:dest,credit:page.title+"; "+artist+"; "+license+"; "+info.descriptionurl};
  }
 }
 return null;
}
async function coverrAsset(q,dest,index) {
 const key=String(process.env.COVERR_API_KEY||"").trim();
 if(!key)return null;
 const queries=[String(q||"").trim(),String(q||"").trim()+" landscape","geography aerial landscape"];
 for(const query of queries) {
  if(!query)continue;
  const params=new URLSearchParams({query,filter:"is_premium:false",urls:"true",page:"0",page_size:"12",sort:"popular"});
  const response=await fetch("https://api.coverr.co/videos?"+params.toString(),{headers:{"x-api-key":key,"Accept":"application/json","User-Agent":"HistoryShortsStudio/1.0"}});
  if(!response.ok){console.warn("Coverr search failed ("+response.status+"): "+(await response.text()).slice(0,180));continue;}
  const payload=await response.json();
  const hits=Array.isArray(payload.hits)?payload.hits:(Array.isArray(payload.videos)?payload.videos:(Array.isArray(payload.data)?payload.data:[]));
  for(const video of hits) {
   if(video.is_premium===true)continue;
   const videoUrl=video.urls?.mp4_download||video.urls?.mp4;
   const imageUrl=video.thumbnail||video.poster;
   if(!videoUrl)continue;
   const videoPath=path.join(OUT,"coverr-"+index+"-"+String(video.id||"clip").replace(/[^a-z0-9_-]/gi,"")+".mp4");
   try {
    const vr=await fetch(videoUrl,{headers:{"User-Agent":"HistoryShortsStudio/1.0"}});
    if(!vr.ok)continue;
    const vb=Buffer.from(await vr.arrayBuffer());
    if(vb.length<30000)continue;
    fs.writeFileSync(videoPath,vb);
    const imagePath=dest.replace(/\.[^.]+$/,".jpg");
    if(imageUrl) {
     const ir=await fetch(imageUrl,{headers:{"User-Agent":"HistoryShortsStudio/1.0"}});
     if(ir.ok) {
      const ib=Buffer.from(await ir.arrayBuffer());
      if(ib.length>3000) { try { await sharp(ib).jpeg({quality:90}).toFile(imagePath); } catch(_) {} }
     }
    }
    if(!fs.existsSync(imagePath)||fs.statSync(imagePath).size<3000) {
     await run("ffmpeg",["-y","-ss","1","-i",videoPath,"-frames:v","1","-q:v","2",imagePath],{maxBuffer:5*1024*1024});
    }
    return {file:imagePath,video:videoPath,credit:"Coverr stock video: "+String(video.title||video.id||"video")+" ("+String(video.id||"")+")"};
   } catch(err) { console.warn("Coverr asset download failed: "+err.message); }
  }
 }
 return null;
}

function getWorld() {
 const f=require.resolve("world-atlas/countries-110m.json");
 const topo=JSON.parse(fs.readFileSync(f,"utf8"));
 return topojson.feature(topo,topo.objects.countries);
}
function mapSvg(world, highlights) {
 const selected=(highlights||[]).map(function(x){return String(x).trim().toLowerCase();}).filter(Boolean);
 const stateFips={"alabama":"01","alaska":"02","arizona":"04","arkansas":"05","california":"06","colorado":"08","connecticut":"09","delaware":"10","district of columbia":"11","florida":"12","georgia":"13","hawaii":"15","idaho":"16","illinois":"17","indiana":"18","iowa":"19","kansas":"20","kentucky":"21","louisiana":"22","maine":"23","maryland":"24","massachusetts":"25","michigan":"26","minnesota":"27","mississippi":"28","missouri":"29","montana":"30","nebraska":"31","nevada":"32","new hampshire":"33","new jersey":"34","new mexico":"35","new york":"36","north carolina":"37","north dakota":"38","ohio":"39","oklahoma":"40","oregon":"41","pennsylvania":"42","rhode island":"44","south carolina":"45","south dakota":"46","tennessee":"47","texas":"48","utah":"49","vermont":"50","virginia":"51","washington":"53","west virginia":"54","wisconsin":"55","wyoming":"56"};
 const selectedStates=selected.map(function(x){return stateFips[x]||null;}).filter(Boolean);
 if(selectedStates.length) {
  const atlas=JSON.parse(fs.readFileSync(require.resolve("us-atlas/states-10m.json"),"utf8"));
  const states=topojson.feature(atlas,atlas.objects.states);
  const projection=d3.geoAlbersUsa().fitSize([870,470],states),geoPath=d3.geoPath(projection);
  const paths=states.features.map(function(f){
   const id=String(f.id||"").padStart(2,"0"),hit=selectedStates.includes(id);
   return '<path d="'+geoPath(f)+'" fill="'+(hit?"#f4c879":"#476477")+'" stroke="#d5e0e2" stroke-width="1.6"/>';
  }).join("");
  const stateLabel=selected.filter(function(x){return !!stateFips[x];}).map(function(x){return x.toUpperCase();}).join(" · ");
  return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><g transform="translate(15 15)">'+paths+'</g><text x="25" y="500" fill="#f4c879" font-size="17" font-weight="700" letter-spacing="2">'+esc(stateLabel)+' · STATE MAP</text></svg>';
 }
 const projection=d3.geoNaturalEarth1().fitSize([870,470],world), geoPath=d3.geoPath(projection);
 const paths=world.features.map(function(f){
  const name=String(f.properties?.name||"");
  const hit=selected.some(function(x){return name.toLowerCase()===x||name.toLowerCase().includes(x)||x.includes(name.toLowerCase());});
  return '<path d="'+geoPath(f)+'" fill="'+(hit?"#f4c879":"#476477")+'" stroke="#b9d2d7" stroke-width=".7"/>';
 }).join("");
 return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><g transform="translate(15 15)">'+paths+'</g><text x="25" y="500" fill="#f4c879" font-size="14" letter-spacing="2">GEOGRAPHIC CONTEXT</text></svg>';
}
function diagramSvg(scene) {
 const labels=(scene.diagram_labels||[]).slice(0,4); if(!labels.length||!scene.diagram_type||scene.diagram_type==="none")return null;
 const shapes=labels.map(function(label,i){
  const x=35+i*215;
  if(scene.diagram_type==="cross_section")return '<path d="M'+x+' 390 l75 -170 75 170z" fill="#397a83" stroke="#bde7dc" stroke-width="3"/><text x="'+(x+75)+'" y="430" fill="white" text-anchor="middle" font-size="20">'+esc(label)+'</text>';
  return '<path d="M'+x+' 240 l75 -40 75 40 -75 42z" fill="#f4c879"/><path d="M'+x+' 240 v110 l75 42 V282z" fill="#397a83"/><path d="M'+(x+150)+' 240 v110 l-75 42 V282z" fill="#285568"/><text x="'+(x+75)+'" y="440" fill="white" text-anchor="middle" font-size="20">'+esc(label)+'</text>';
 }).join("");
 return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520"><text x="45" y="85" fill="#f4c879" font-size="24" letter-spacing="2">'+esc(scene.diagram_type.toUpperCase())+' EXPLAINER</text>'+shapes+'</svg>';
}
async function makeScene(ep,scene,index,world,asset) {
 const base=path.join(OUT,"base-"+index+".png");
 if(asset)await sharp(asset.file).resize(W,H,{fit:"cover"}).modulate({brightness:.68}).toFile(base);
 else await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><rect width="100%" height="100%" fill="#14283a"/></svg>')).png().toFile(base);
 const layers=[];
 const map=await sharp(Buffer.from(mapSvg(world,scene.map_highlight))).resize(900,390).png().toBuffer();
 layers.push({input:map,left:90,top:1120});
 const diagram=diagramSvg(scene); if(diagram)layers.push({input:await sharp(Buffer.from(diagram)).resize(900,390).png().toBuffer(),left:90,top:1370});
 const heading=wrap(String(scene.heading).toUpperCase(),20).slice(0,3).map(function(x,i){return '<text x="78" y="'+(610+i*90)+'" fill="white" font-size="70" font-weight="800">'+esc(x)+'</text>';}).join("");
 const caption=wrap(scene.caption,29).slice(0,4).map(function(x,i){return '<text x="82" y="'+(900+i*52)+'" fill="#edf5f3" font-size="38">'+esc(x)+'</text>';}).join("");
 const connector='<path d="M52 565 V1060 M52 720 l-12 -18 m12 18 l12 -18" fill="none" stroke="#f4c879" stroke-width="5" stroke-linecap="round"/><circle cx="52" cy="565" r="9" fill="#f4c879"/><circle cx="52" cy="820" r="7" fill="#f4c879"/><circle cx="52" cy="1060" r="9" fill="#f4c879"/><path d="M52 1060 l-12 -18 m12 18 l12 -18" fill="none" stroke="#f4c879" stroke-width="5" stroke-linecap="round"/>';
 const overlay=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><text x="78" y="150" fill="#7dd3c7" font-size="25" letter-spacing="5">HISTORY SHORTS STUDIO</text>'+connector+heading+caption+'<path d="M78 1080 H1002" stroke="#f4c879" stroke-width="3" opacity=".9"/><circle cx="78" cy="1080" r="7" fill="#f4c879"/><circle cx="1002" cy="1080" r="7" fill="#f4c879"/></svg>');
 layers.push({input:overlay,left:0,top:0});
 const dest=path.join(OUT,"scene-"+index+".png"); await sharp(base).composite(layers).png().toFile(dest); return dest;
}
function makeSrt(text,duration,file) {
 const words=text.trim().split(/\s+/),chunks=[]; for(let i=0;i<words.length;i+=7)chunks.push(words.slice(i,i+7).join(" "));
 function stamp(t){const ms=Math.round(t*1000),h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000),s=Math.floor(ms%60000/1000),z=ms%1000;return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0")+","+String(z).padStart(3,"0");}
 fs.writeFileSync(file,chunks.map(function(x,i){return (i+1)+"\n"+stamp(duration*i*7/words.length)+" --> "+stamp(duration*Math.min(words.length,(i+1)*7)/words.length)+"\n"+x+"\n";}).join("\n"));
}
async function render(ep,world,assets) {
 const voice=path.join(OUT,"voice.mp3");
 await run("edge-tts",["--voice","en-US-BrianMultilingualNeural","--text",ep.narration,"--write-media",voice],{maxBuffer:10*1024*1024});
 const probe=await run("ffprobe",["-v","error","-show_entries","format=duration","-of","default=noprint_wrappers=1:nokey=1",voice]),duration=Number(probe.stdout.trim());
 const imgs=[]; for(let i=0;i<ep.scenes.length;i++)imgs.push(await makeScene(ep,ep.scenes[i],i+1,world,assets[i]));
 const weights=ep.scenes.map(function(s){return Math.max(1,s.caption.length+s.heading.length);}),sum=weights.reduce(function(a,b){return a+b;},0),args=[],filters=[];
 for(let i=0;i<imgs.length;i++){
  const seconds=duration*weights[i]/sum;
  args.push("-loop","1","-framerate","30","-t",seconds.toFixed(3),"-i",imgs[i]);
  const zoom=i%2===0?"min(zoom+0.0002,1.08)":"if(eq(on,0),1.08,max(1.0,zoom-0.0002))";
  filters.push("["+i+":v]scale=1188:2112,zoompan=z='"+zoom+"':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s="+W+"x"+H+":fps=30,setsar=1,format=yuv420p[v"+i+"]");
 }
 args.push("-i",voice);
 filters.push(imgs.map(function(_,i){return "[v"+i+"]";}).join("")+"concat=n="+imgs.length+":v=1:a=0[v]");
 const music=path.join(ROOT,"bgm.mp3");
 if(!fs.existsSync(music))throw new Error("Add your licensed BGM file as bgm.mp3 in the repository root before publishing.");
 args.push("-stream_loop","-1","-i",music);
 filters.push("["+ (imgs.length+1) +":a]volume=0.05[m];["+imgs.length+":a]volume=1[voc];[voc][m]amix=inputs=2:duration=first[a]");
 args.push("-filter_complex",filters.join(";"),"-map","[v]","-map","[a]","-t",duration.toFixed(2),"-c:v","libx264","-preset","medium","-crf","19","-c:a","aac","-b:a","192k","-movflags","+faststart",path.join(OUT,"raw.mp4"));
 await run("ffmpeg",args,{maxBuffer:20*1024*1024});
 fs.copyFileSync(path.join(OUT,"raw.mp4"),path.join(OUT,"short.mp4"));
 const thumbText=wrap(ep.thumbnail_text||ep.title,16).slice(0,3).map(function(x,i){return '<text x="65" y="'+(430+i*105)+'" fill="white" font-size="88" font-weight="900">'+esc(x)+'</text>';}).join("");
 const thumbSvg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="#102235" opacity=".5"/><rect x="35" y="35" width="1210" height="650" rx="30" fill="none" stroke="#7dd3c7" stroke-width="8"/><text x="65" y="115" fill="#7dd3c7" font-size="28">HISTORY SHORTS</text>'+thumbText+'</svg>');
 await sharp(imgs[0]).resize(1280,720,{fit:"cover"}).composite([{input:await sharp(thumbSvg).png().toBuffer()}]).jpeg({quality:92}).toFile(path.join(OUT,"thumbnail.jpg"));
 return {video:path.join(OUT,"short.mp4")};
}
async function publish(ep,media,credits) {
 const auth=new google.auth.OAuth2(env("YOUTUBE_CLIENT_ID"),env("YOUTUBE_CLIENT_SECRET")); auth.setCredentials({refresh_token:env("YOUTUBE_REFRESH_TOKEN")});
 const yt=google.youtube({version:"v3",auth});
 const sources=(ep.sources||[]).map(function(s){return "- "+s.title+": "+s.url;}).join("\n");
 const assetCredits=credits.map(function(x){return "- "+x.credit;}).join("\n");
 const musicAttribution=String(process.env.MUSIC_ATTRIBUTION||"").trim();
 const coverrUsed=credits.some(function(x){return String(x.credit||"").startsWith("Coverr stock video:");});
 const descParts=[ep.description,"SOURCES",sources,"VISUAL CREDITS",assetCredits];
 if(coverrUsed)descParts.push("STOCK FOOTAGE","Videos by Coverr: https://coverr.co/?utm_source=history_shorts_studio&utm_medium=referral&utm_campaign=api");
 if(musicAttribution)descParts.push("MUSIC",musicAttribution);
 descParts.push("#Shorts "+(ep.hashtags||[]).join(" "));
 const desc=descParts.join("\n\n");
 const res=await yt.videos.insert({part:["snippet","status"],requestBody:{snippet:{title:ep.title.slice(0,100),description:desc,tags:(ep.tags||[]).slice(0,20),categoryId:"27"},status:{privacyStatus:"public",selfDeclaredMadeForKids:false}},media:{body:fs.createReadStream(media.video)}});
 try { await yt.thumbnails.set({videoId:res.data.id,media:{body:fs.createReadStream(path.join(OUT,"thumbnail.jpg"))}}); }
 catch(e) { console.warn("Video uploaded but thumbnail API failed: "+e.message); }
 return res.data;
}
function topicKey(value) {
 return String(value||"").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g," ").trim().split(/\s+/).filter(function(w){return w.length>2&&!["the","and","with","from","into","how","why","what","when","where","compared","comparison","explained","real","true"].includes(w);}).join(" ");
}
function topicSimilarity(a,b) {
 const aa=new Set(topicKey(a).split(/\s+/).filter(Boolean)),bb=new Set(topicKey(b).split(/\s+/).filter(Boolean));
 if(!aa.size||!bb.size)return 0;
 let intersection=0;aa.forEach(function(w){if(bb.has(w))intersection++;});
 return intersection/Math.min(aa.size,bb.size);
}
function wasAlreadyCovered(candidate,state) {
 const history=Array.isArray(state.published_topics)?state.published_topics:[];
 const prior=history.flatMap(function(x){return [x.topic_title,x.video_title];}).filter(Boolean);
 if(state.last_topic_id)prior.push(state.last_topic_title||"");
 if(state.last_video_title)prior.push(state.last_video_title);
 const key=topicKey(candidate);
 return prior.some(function(title){return topicKey(title)===key||topicSimilarity(candidate,title)>=0.78;});
}
async function main() {
 fs.mkdirSync(OUT,{recursive:true});
 const stateFile=path.join(ROOT,"schedule-state.json"),state=fs.existsSync(stateFile)?JSON.parse(fs.readFileSync(stateFile,"utf8")):{last_published_at:null,used_topic_ids:[]};
 if(state.last_published_at&&Date.now()-Date.parse(state.last_published_at)<48*3600000){console.log("Not due: 48-hour minimum interval enforced.");return;}
 const topics=YAML.parse(fs.readFileSync(path.join(ROOT,"topics.yml"),"utf8")).topics;
 const used=new Set(state.used_topic_ids||[]);
 const topic=topics.find(function(t){return !used.has(t.id)&&!wasAlreadyCovered(t.title,state);});
 if(!topic)throw new Error("No unused, non-repeating topics remain in the backlog. Add new topics before the next upload.");
 console.log("Researching next topic (duplicate check passed): "+topic.title);
 const episode=await research(topic);
 if(wasAlreadyCovered(episode.title,state))throw new Error("Generated video title is too similar to a previously published topic; upload stopped to prevent repetition.");
 const world=getWorld(),assets=[],credits=[];
 for(let i=0;i<episode.scenes.length;i++){
  const query=episode.scenes[i].visual_query||topic.title;
  const coverr=await coverrAsset(query,path.join(OUT,"coverr-"+(i+1)+".jpg"),i+1);
  const asset=coverr||await commons(query,path.join(OUT,"commons-"+(i+1)+".jpg"));
  assets.push(asset); if(asset)credits.push(asset);
  await new Promise(function(resolve){setTimeout(resolve,350);});
 }
 if(credits.length<2)throw new Error("Fewer than two usable Coverr/Wikimedia visuals found; upload stopped.");
 const media=await render(episode,world,assets),uploaded=await publish(episode,media,credits);
 state.last_published_at=new Date().toISOString();state.last_video_id=uploaded.id;state.last_topic_id=topic.id;state.last_topic_title=topic.title;state.last_video_title=episode.title;
 state.used_topic_ids=Array.from(new Set((state.used_topic_ids||[]).concat([topic.id])));
 state.published_topics=Array.isArray(state.published_topics)?state.published_topics:[];
 state.published_topics.push({topic_id:topic.id,topic_title:topic.title,video_title:episode.title,video_id:uploaded.id,published_at:state.last_published_at});

 fs.writeFileSync(stateFile,JSON.stringify(state,null,2)+"\n");
 fs.writeFileSync(path.join(OUT,"episode.json"),JSON.stringify({topic:topic,episode:episode,asset_credits:credits,video_id:uploaded.id},null,2));
 console.log("Published public Short: https://youtube.com/shorts/"+uploaded.id);
}
main().catch(function(e){console.error(e);process.exitCode=1;});
