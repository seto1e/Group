/* 連結收藏模組：貼連結 → 自動顯示縮圖同標題（似 WhatsApp 預覽），一撳就睇 */
export const meta = {
  id: "bookmarks",
  name: "連結收藏",
  icon: "🔖",
  description: "固定連結（放喺 GitHub，所有裝置同步）＋自己加嘅連結；有縮圖同標題",
  version: 2
};

const CSS = `
.bm-add textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1.5px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);resize:vertical}
.bm-search{width:100%;box-sizing:border-box;font:inherit;padding:9px 12px;border:1.5px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);margin:12px 0 4px}
.bm-card{display:flex;gap:12px;border:1.5px solid var(--line);border-radius:12px;background:var(--surface);margin:10px 0;overflow:hidden}
.bm-thumb{position:relative;flex:none;width:132px;min-height:88px;background:var(--accent-soft,#eee);display:flex;align-items:center;justify-content:center;cursor:pointer;text-decoration:none;color:inherit}
.bm-thumb img{width:100%;height:100%;object-fit:cover;display:block;position:absolute;inset:0}
.bm-thumb .bm-ph{font-size:30px;opacity:.6;position:relative}
.bm-play{position:absolute;inset:auto auto 6px 6px;background:rgba(0,0,0,.65);color:#fff;border-radius:999px;padding:2px 9px;font-size:13px;z-index:1}
.bm-body{flex:1;min-width:0;padding:10px 12px 10px 0}
.bm-title{font-weight:700;line-height:1.35;word-break:break-word;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.bm-site{font-size:12.5px;color:var(--muted);margin-top:2px;word-break:break-all}
.bm-note{font-size:14px;margin-top:4px;white-space:pre-wrap;word-break:break-word}
.bm-act{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.bm-btn{font:inherit;font-size:13.5px;padding:4px 10px;border:1.5px solid var(--line);border-radius:999px;background:transparent;color:var(--ink);text-decoration:none;cursor:pointer}
.bm-btn.danger{color:var(--bad,#c0392b)}
.bm-player{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.92);display:flex;flex-direction:column;justify-content:center;padding:12px;box-sizing:border-box}
.bm-player .bm-frame{position:relative;width:100%;max-width:900px;margin:0 auto;aspect-ratio:16/9;background:#000}
.bm-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.bm-player .bm-bar{max-width:900px;width:100%;margin:12px auto 0;display:flex;gap:8px;flex-wrap:wrap}
.bm-player .bm-btn{color:#fff;border-color:#888}
@media (max-width:420px){.bm-thumb{width:104px}}
`;

function ytId(u){
  try{
    const x = new URL(u);
    const h = x.hostname.replace(/^www\.|^m\./, "");
    if(h === "youtu.be") return x.pathname.slice(1).split("/")[0] || null;
    if(h === "youtube.com" || h === "youtube-nocookie.com" || h === "music.youtube.com"){
      if(x.pathname === "/watch") return x.searchParams.get("v");
      const m = x.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{6,})/);
      if(m) return m[2];
    }
  }catch(e){}
  return null;
}
function hostOf(u){ try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return ""; } }
function extractUrls(text){
  const found = (text.match(/https?:\/\/[^\s<>"'）)，。！？、；：」』]+/gi) || []).map(u => u.replace(/[.,;!?]+$/, ""));
  if(found.length) return [...new Set(found)];
  const t = text.trim();
  if(t && !/\s/.test(t) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t)) return ["https://" + t];
  return [];
}
async function getJSON(url, ms = 8000){
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), ms);
  try{
    const r = await fetch(url, { signal: c.signal });
    if(!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  }finally{ clearTimeout(timer); }
}
async function fetchPreview(it){
  let title = "", thumb = "", site = "";
  if(it.vid){ thumb = `https://i.ytimg.com/vi/${it.vid}/hqdefault.jpg`; site = "YouTube"; }
  const tries = [
    async () => { const j = await getJSON("https://noembed.com/embed?url=" + encodeURIComponent(it.url)); if(j && !j.error){ title = j.title || ""; thumb = thumb || j.thumbnail_url || ""; site = site || j.provider_name || ""; } },
    async () => { if(!it.vid) return; const j = await getJSON("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(it.url)); if(j){ title = j.title || ""; } },
    async () => { const j = await getJSON("https://api.microlink.io/?url=" + encodeURIComponent(it.url)); const d = j && j.data; if(d){ title = d.title || ""; thumb = thumb || (d.image && d.image.url) || (d.logo && d.logo.url) || ""; site = site || d.publisher || ""; } }
  ];
  for(const f of tries){
    if(title) break;
    try{ await f(); }catch(e){}
  }
  return { title, thumb, site };
}

export function mount(ctx){
  const { root, esc, toast, store } = ctx;
  let items = store.get("items", []);
  if(!Array.isArray(items)) items = [];
  let query = "", player = null, fixed = [], fixedMsg = "";
  let fcache = store.get("fcache", {});
  if(!fcache || typeof fcache !== "object") fcache = {};
  const save = () => store.set("items", items);

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  root.innerHTML = `
    <h1>🔖 連結收藏</h1>
    <p class="sub">📌 固定連結由 GitHub 嘅 <code>resources/links.json</code> 讀取（所有裝置一樣）；下面可以再加只存喺呢部機嘅連結。</p>
    <div id="bmFixed"></div>
    <h2 style="margin-top:22px">我自己加嘅</h2>
    <p class="small muted">貼上連結（可以一次貼多條，亦可以直接貼 WhatsApp 轉發嘅文字）。</p>
    <div class="bm-add">
      <textarea id="bmIn" rows="2" placeholder="貼上 YouTube 或者其他網址…"></textarea>
      <div class="row" style="margin-top:8px">
        <button type="button" class="btn" id="bmAdd">加入</button>
        <button type="button" class="btn ghost" id="bmPaste">貼上剪貼簿</button>
      </div>
    </div>
    <input class="bm-search" id="bmSearch" type="search" placeholder="搜尋標題、備註、網站…">
    <div class="small muted" id="bmCount"></div>
    <div id="bmList"></div>`;
  const $fixed = root.querySelector("#bmFixed"), $in = root.querySelector("#bmIn"), $list = root.querySelector("#bmList"), $count = root.querySelector("#bmCount");

  function visible(){
    const q = query.trim().toLowerCase();
    return items.filter(it => !q || `${it.title} ${it.note || ""} ${it.site || ""} ${it.url}`.toLowerCase().includes(q));
  }
  function card(it){
    const host = hostOf(it.url);
    const fx = Boolean(it.fixed);
    const fav = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
    const img = it.thumb || (host ? fav : "");
    const thumbInner = `${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ""}<span class="bm-ph">${it.vid ? "▶" : "🔗"}</span>${it.vid ? '<span class="bm-play">▶ 播放</span>' : ""}`;
    const thumb = it.vid
      ? `<div class="bm-thumb" data-play="${esc(it.id)}">${thumbInner}</div>`
      : `<a class="bm-thumb" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${thumbInner}</a>`;
    return `<div class="bm-card" data-id="${esc(it.id)}">${thumb}
      <div class="bm-body">
        <div class="bm-title">${fx ? "📌 " : ""}${esc(it.title || host || it.url)}</div>
        <div class="bm-site">${esc(it.site ? it.site + "・" : "")}${esc(host)}</div>
        ${it.note ? `<div class="bm-note">${esc(it.note)}</div>` : ""}
        <div class="bm-act">
          ${it.vid ? `<button type="button" class="bm-btn" data-play="${esc(it.id)}">▶ 內嵌播放</button><a class="bm-btn" href="youtube://www.youtube.com/watch?v=${esc(it.vid)}">📱 YouTube App</a>` : ""}
          <a class="bm-btn" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">🌐 開啟</a>
          ${fx ? "" : `<button type="button" class="bm-btn" data-edit="${esc(it.id)}">✎ 改</button>`}
          ${it.state === "ok" || it.titleFixed ? "" : `<button type="button" class="bm-btn" data-refresh="${esc(it.id)}">↻ 讀標題</button>`}
          ${fx ? "" : `<button type="button" class="bm-btn danger" data-del="${esc(it.id)}">🗑</button>`}
        </div>
      </div></div>`;
  }
  const match = it => {
    const q = query.trim().toLowerCase();
    return !q || `${it.title} ${it.note || ""} ${it.site || ""} ${it.group || ""} ${it.url}`.toLowerCase().includes(q);
  };
  function render(){
    const list = visible();
    $count.textContent = (fixed.length || items.length) ? `固定 ${fixed.length} 個・自己加 ${items.length} 個${query ? `（搜尋結果：自己加 ${list.length} 個）` : ""}` : "";
    $list.innerHTML = list.length ? list.map(card).join("") : `<p class="muted">${items.length ? "搵唔到。" : "未有自己加嘅連結。"}</p>`;
    const fv = fixed.filter(match);
    const groups = [...new Set(fv.map(x => x.group || "固定連結"))];
    $fixed.innerHTML = fixedMsg ? `<p class="small muted">${esc(fixedMsg)}</p>` : groups.map(g =>
      `<h2 style="margin:18px 0 4px">📌 ${esc(g)}</h2>` + fv.filter(x => (x.group || "固定連結") === g).map(card).join("")).join("");
  }

  async function refresh(it){
    const p = await fetchPreview(it);
    if(!items.includes(it) && !fixed.includes(it)) return;
    if(p.title && !it.titleEdited && !it.titleFixed) it.title = p.title;
    if(p.thumb) it.thumb = p.thumb;
    if(p.site) it.site = p.site;
    it.state = p.title ? "ok" : "fail";
    if(it.fixed){ fcache[it.url] = { title: it.titleFixed ? "" : it.title, thumb: it.thumb, site: it.site, state: it.state }; store.set("fcache", fcache); }
    else save();
    render();
  }
  /* 固定連結：讀 resources/links.json（同 App 同一網站），失敗時用上次快取 */
  async function loadFixed(){
    const url = new URL("resources/links.json", location.href).href;
    let list = null;
    try{
      const r = await fetch(url, { cache: "no-cache" });
      if(r.status === 404){ list = []; fixedMsg = "未有固定連結：喺 repo 加 resources/links.json（用製作工具整）就會顯示喺呢度。"; }
      else if(!r.ok) throw new Error("HTTP " + r.status);
      else{ const j = await r.json(); list = (j && Array.isArray(j.links)) ? j.links : []; store.set("fixedRaw", list); fixedMsg = list.length ? "" : "resources/links.json 係空嘅。"; }
    }catch(e){
      list = store.get("fixedRaw", []);
      fixedMsg = Array.isArray(list) && list.length ? "" : "讀唔到固定連結（離線或者未建立）。";
      if(!Array.isArray(list)) list = [];
    }
    fixed = list.filter(l => l && typeof l.url === "string" && /^https?:\/\//i.test(l.url)).map(l => {
      const vid = ytId(l.url) || "", c = fcache[l.url] || {};
      return { id: "f" + l.url.length + "_" + [...l.url].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(36), url: l.url, vid, fixed: true,
        group: l.group || "", note: l.note || "", titleFixed: Boolean(l.title),
        title: l.title || c.title || "", site: c.site || (vid ? "YouTube" : ""),
        thumb: c.thumb || (vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : ""), state: l.title ? "ok" : (c.state || "pending") };
    });
    render();
    fixed.filter(x => x.state === "pending" || (x.state === "fail")).forEach(refresh);
  }
  function addUrls(text){
    const urls = extractUrls(text);
    if(!urls.length){ toast("搵唔到連結"); return 0; }
    let n = 0;
    urls.forEach(u => {
      if(items.some(x => x.url === u)) return;
      const vid = ytId(u);
      const it = { id: "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), url: u, vid: vid || "", title: "", site: vid ? "YouTube" : "",
                   thumb: vid ? `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` : "", note: "", added: Date.now(), state: "pending" };
      items.unshift(it); n++;
      refresh(it);
    });
    save(); render();
    toast(n ? `已加入 ${n} 個連結` : "已經有咗");
    return n;
  }

  root.querySelector("#bmAdd").onclick = () => { if(addUrls($in.value)) $in.value = ""; };
  root.querySelector("#bmPaste").onclick = async () => {
    try{
      const t = await navigator.clipboard.readText();
      if(!t){ toast("剪貼簿係空嘅"); return; }
      $in.value = t;
      if(addUrls(t)) $in.value = "";
    }catch(e){ toast("讀唔到剪貼簿，請長按輸入框貼上"); }
  };
  root.querySelector("#bmSearch").oninput = e => { query = e.target.value; render(); };

  function openPlayer(it){
    closePlayer();
    const el = document.createElement("div");
    el.className = "bm-player";
    el.innerHTML = `<div class="bm-frame"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(it.vid)}?playsinline=1&rel=0&autoplay=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="bm-bar"><button type="button" class="bm-btn" id="bmClose">✕ 關閉</button>
      <a class="bm-btn" href="youtube://www.youtube.com/watch?v=${esc(it.vid)}">📱 YouTube App</a>
      <a class="bm-btn" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">🌐 瀏覽器開</a></div>
      <p class="small" style="color:#bbb;text-align:center">如果顯示「影片無法播放」，係上傳者唔准內嵌，請撳 App 或瀏覽器開。</p>`;
    document.body.appendChild(el);
    el.querySelector("#bmClose").onclick = closePlayer;
    player = el;
  }
  function closePlayer(){ if(player){ player.remove(); player = null; } }

  $list.addEventListener("click", e => {
    const t = e.target.closest("[data-play],[data-edit],[data-del],[data-refresh]");
    if(!t) return;
    const id = t.getAttribute("data-play") || t.getAttribute("data-edit") || t.getAttribute("data-del") || t.getAttribute("data-refresh");
    const it = items.find(x => x.id === id) || fixed.find(x => x.id === id);
    if(!it) return;
    if(t.hasAttribute("data-play")){ openPlayer(it); }
    else if(t.hasAttribute("data-refresh")){ toast("讀取中…"); refresh(it); }
    else if(t.hasAttribute("data-del")){
      if(confirm("刪除呢個連結？")){ items = items.filter(x => x !== it); save(); render(); }
    }else if(t.hasAttribute("data-edit")){
      const nt = prompt("標題", it.title || "");
      if(nt === null) return;
      const nn = prompt("備註（可留空）", it.note || "");
      if(nn === null) return;
      it.title = nt.trim(); it.titleEdited = true; it.note = nn.trim();
      save(); render();
    }
  });

  items.filter(it => it.state === "pending").forEach(refresh);
  render();
  loadFixed();

  return () => { closePlayer(); style.remove(); };
}
