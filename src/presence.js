// Read only the active SoundCloud player. Don't send navigation or account data.
(() => {
  if (top !== window || !["soundcloud.com","www.soundcloud.com"].includes(location.hostname)) return;
  const preference = "luma.presence.enabled";
  function clean(value) {
    return (value || "").replace(/[\u200B-\u200F\u2060\uFEFF]/gu,"").replace(/\s+/g," ").trim().slice(0,256);
  }
  // The timeline includes an accessibility label before its visible clock.
  function seconds(text) {
    const m = text?.match(/(?:^|[^\d:])(?:(\d+):)?(\d+):([0-5]\d)\s*$/);
    if (!m) return null;
    const value = Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
    return Number.isSafeInteger(value) ? value : null;
  }
  function coverURL(source) {
    if (!source) return "";
    try {
      const url = new URL(source);
      if (url.protocol !== "https:" || !/^i[1-4]\.sndcdn\.com$/.test(url.hostname) ||
          !/^\/(?:artworks|avatars|visuals)-[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return "";
      const path = url.pathname.replace(/-(?:large|small|badge|tiny|t\d+x\d+)(?=\.)/, "-t500x500");
      return "https://" + url.hostname + path;
    } catch { return ""; }
  }
  function artwork(badge,media,title) {
    const art = badge.querySelector(".playbackSoundBadge__avatar");
    if (art) {
      const img = art.querySelector("img");
      const url = coverURL(img?.currentSrc || img?.src);
      if (url) return url;
      for (const el of [art, ...art.querySelectorAll(".image,.image__full,.sc-artwork,[style*='background']")]) {
        const source = getComputedStyle(el).backgroundImage.match(/url\(["']?([^"')\s]+)/)?.[1];
        const candidate = coverURL(source);
        if (candidate) return candidate;
      }
    }
    if (clean(media?.title) === title) {
      for (const item of media.artwork || []) {
        const url = coverURL(item.src);
        if (url) return url;
      }
    }
    return "";
  }
  let clock = null;
  function timeline(key, now = Date.now()) {
    const elapsed = seconds(document.querySelector(".playbackTimeline__timePassed")?.innerText);
    const total = seconds(document.querySelector(".playbackTimeline__duration")?.innerText);
    if (elapsed === null || !total || total > 604800 || elapsed >= total) {
      clock = null;
      return [0,0];
    }
    const start = now - elapsed * 1000;
    if (!clock || key !== clock.key || Math.abs(clock.start-start)>1600 || total !== clock.total) {
      clock = {key, start, total};
    }
    return [clock.start,clock.start + total*1000];
  }

  let activeKey = '';
  function stamp(t){
    const digits=x=>String(x).padStart(2,'0');
    return (t>=3600?Math.floor(t/3600)+':'+digits(Math.floor(t/60)%60):Math.floor(t/60))+':'+digits(t%60);
  }
  function readTrack() {
    const badge = document.querySelector(".playbackSoundBadge");
    const btn = document.querySelector(".playControls__play");
    if (!badge || !btn || btn.matches(".disabled,[disabled]")) return "";
    const playing = btn.matches(".playing,.m-playing,.sc-button-pause") ||
      badge.matches(".playing,.m-playing") ||
      /pause|пауз/i.test([btn.title, btn.getAttribute("aria-label")].join(" "));
    
    const link = badge.querySelector(".playbackSoundBadge__titleLink,.playbackSoundBadge__title a");
    const by = badge.querySelector(".playbackSoundBadge__lightLink,.playbackSoundBadge__username a,a.sc-link-secondary");
    const media = navigator.mediaSession?.metadata;
    const title = clean(link?.querySelector("span:not(.sc-visuallyhidden)")?.textContent) ||
      clean(link?.title) || clean(link?.innerText) || clean(media?.title);
    const artist = clean(by?.innerText) || clean(by?.title) || clean(media?.artist);
    const english=document.documentElement.dataset.lumaLanguage==='en';
    const path=link?.pathname||"";
    const publicPath=/^\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-]+\/?$/.test(path)&&!link?.search?.includes('secret_token')?path:"";
    if(!title&&!path)return "";
    const display=title.replace(/[\u2800\u3164\uffa0]/gu,'').trim()|| (english?'Untitled':'Без названия');
    const meta={path:publicPath,english,paused:false};
    const key = [link?.pathname,title,artist].join("|");
    if (playing) {
      activeKey=key;
      return JSON.stringify([display, artist, artwork(badge,media,title), ...timeline(key),meta]);
    }
    clock=null;
    if(activeKey!==key)return "";
    const pos=seconds(document.querySelector('.playbackTimeline__timePassed')?.innerText);
    const total=seconds(document.querySelector('.playbackTimeline__duration')?.innerText);
    if(total && pos>=total){activeKey='';return ""}

    const at=pos===null?'':stamp(pos)+(total?' / '+stamp(total):'');
    return JSON.stringify([display,artist,artwork(badge,media,title),0,0,{...meta,paused:true,at}]);
  }
  function start() {
    const p = document.getElementById("luma-panel");
    if (!p) return;
    const row = document.createElement("section");
    row.className = "wall lu-discord";
    row.innerHTML = '<div class="row"><b>Активность в Discord</b><input type="checkbox" role="switch" aria-label="Показывать музыку в Discord"></div><small>Трек, исполнитель, обложка и время</small><small class="info" role="status"></small>';
    p.querySelector("footer").before(row);
    const toggle = row.querySelector("input"), info = row.querySelector(".info");
    toggle.checked = localStorage.getItem(preference) !== "off";
    let last = "", timer, watch, pending, player, state = "";
    function render() {
      const status = !toggle.checked ? "Выключено" : !last ? "Ожидание воспроизведения" :
        state === "sent" ? "Discord принял трек · " + JSON.parse(last)[0] :
        state === "basic" ? "Discord принял трек без обложки" :
        state === "offline" ? "Открой Discord на компьютере" :
        state === "error" ? "Не удалось обновить статус. Повторяем…" : "Подключаемся к Discord…";
      if (info.textContent !== status) info.textContent = status;
    }
    function sync(force=false) {
      const el = document.querySelector(".playControls__elements");
      if (player !== el) {
        watch?.disconnect();
        player = el;
        if (el) {
          watch = new MutationObserver(() => {
            if (!pending) pending = setTimeout(() => {pending = null; sync()}, 220);
          });
          for (const target of el.querySelectorAll(".playControls__play,.playControls__soundBadge,.playbackTimeline__duration,.playbackTimeline__timePassed")) {
            watch.observe(target, {subtree:true, childList:true, characterData:true, attributes:true,
              attributeFilter:["title","class","aria-label","href","src"]});
          }
        }
      }
      const data = toggle.checked ? readTrack() : "";
      if (!data) clock = null;
      if (data !== last || (force && data)) {
        if (data !== last) state = "";
        last = data;
        window.ipc.postMessage("presence:" + data);
      }
      render();
    }
    function reset(){
      clearTimeout(pending); pending=null;
      clearInterval(timer);
      if (toggle.checked) {
        clock=null;
        sync();
        timer = setInterval(() => sync(true), 4000);
      } else {
        watch?.disconnect();
        activeKey='';player = null;
        clock = null;
        last = "";
        window.ipc.postMessage("presence:");
        render();
      }
    }
    window.addEventListener("luma-presence", e => {state = e.detail; render()});
    window.addEventListener("luma-language",()=>{if(toggle.checked)sync();else render()});
    toggle.onchange = () => {
      localStorage.setItem(preference, toggle.checked ? "on" : "off");
      reset();
    };
    addEventListener("storage", e => {
      if(e.key === preference){toggle.checked = e.newValue !== "off"; reset()}
    });
    addEventListener("pagehide", () => {
      clearInterval(timer); clearTimeout(pending); pending=null; watch?.disconnect();player=null;
      last = ""; window.ipc.postMessage("presence:");
    });
    addEventListener("pageshow",reset);
    reset();
  }
  if(document.readyState === "loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
