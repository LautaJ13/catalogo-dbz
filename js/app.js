const RACE_THEME = {
  Saiyan: "#ff9f1a",
  Namekiano: "#3dff7a",
  Humano: "#4da3ff",
  Androide: "#5cf2ff",
  Majin: "#ff7ad9",
  Dios: "#c77dff",
  Ángel: "#d7f5ff",
  Kaio: "#9ef0ff",
  Demonio: "#ff4d6d",
  Gato: "#80ed99",
  "Otro Mundo": "#ffd166",
  "Raza de Freezer": "#b388ff",
  "Raza de Jiren": "#ff6b6b",
  "Raza de Dyspo": "#ff8fab",
  Leyenda: "#7bdff2",
};

const FILTERS = ["Todos", "Saiyan", "Humano", "Namekiano", "Androide", "Dios", "Ángel", "Kaio", "Villanos"];
const SERIES_FILTERS = [
  { id: "Todas", label: "Todas" },
  { id: "Z", label: "Dragon Ball Z" },
  { id: "Super", label: "Dragon Ball Super" },
  { id: "GT", label: "Dragon Ball GT" },
];
const SERIES_LABEL = { Z: "Dragon Ball Z", Super: "Dragon Ball Super", GT: "Dragon Ball GT" };
const SECRET_KEYS = ["bernardo", "bernardopro", "transbenito", "six seven", "67", "banana", "bijita", "ensalada"];
const SECRET_ID = 71;

let ritualUnlocked = false;
try {
  localStorage.removeItem("dbz-secret-bernardo");
} catch (_) {}

const grid = document.getElementById("grid");
const count = document.getElementById("count");
const search = document.getElementById("search");
const filtersEl = document.getElementById("filters");
const seriesFiltersEl = document.getElementById("series-filters");
const overlay = document.getElementById("overlay");
const sheet = document.getElementById("sheet");
const boot = document.getElementById("boot");

let filter = "Todos";
let seriesFilter = "Todas";
let visible = [...CHARACTERS];
let currentId = null;
let currentForm = 0;
const spriteCache = new Map();

function mediaUrl(url) {
  try {
    const u = new URL(url, location.href);
    const local = ["127.0.0.1", "localhost"].includes(location.hostname);
    if (!location.protocol.startsWith("http") || !local) return url;
    if (u.hostname === "dragonball-api.com") {
      return "/proxy" + u.pathname + u.search;
    }
    if (u.hostname === "static.wikia.nocookie.net") {
      return "/wiki-img?u=" + encodeURIComponent(url);
    }
  } catch (_) {}
  return url;
}

function fitSprite(img) {
  const original = img.dataset.original || img.getAttribute("src");
  if (!original) return;
  img.dataset.original = original;
  if (spriteCache.has(original)) {
    if (img.src !== spriteCache.get(original)) img.src = spriteCache.get(original);
    return;
  }
  if (img.dataset.fitting === "1") return;
  img.dataset.fitting = "1";

  const crop = () => {
    if (img.dataset.original !== original) {
      img.dataset.fitting = "";
      return;
    }
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) {
      img.dataset.fitting = "";
      return;
    }
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    canvas.width = w;
    canvas.height = h;
    try {
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, w, h);
      let minX = w;
      let minY = h;
      let maxX = 0;
      let maxY = 0;
      const step = Math.max(1, Math.floor(Math.min(w, h) / 180));
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          if (data[(y * w + x) * 4 + 3] > 16) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) {
        img.dataset.fitting = "";
        return;
      }
      const pad = Math.round(Math.max(w, h) * 0.03);
      minX = Math.max(0, minX - pad);
      minY = Math.max(0, minY - pad);
      maxX = Math.min(w, maxX + pad);
      maxY = Math.min(h, maxY + pad);
      const cw = Math.max(1, maxX - minX);
      const ch = Math.max(1, maxY - minY);
      const out = document.createElement("canvas");
      out.width = cw;
      out.height = ch;
      out.getContext("2d").drawImage(img, minX, minY, cw, ch, 0, 0, cw, ch);
      const cropped = out.toDataURL("image/webp", 0.92);
      spriteCache.set(original, cropped);
      img.src = cropped;
    } catch (_) {
      /* CORS or decode error: keep original */
    }
    img.dataset.fitting = "";
  };

  if (img.complete && img.naturalWidth) crop();
  else img.addEventListener("load", crop, { once: true });
}

function fitAll(root) {
  root.querySelectorAll("img").forEach(fitSprite);
}

function theme(race) {
  return RACE_THEME[race] || "#ff7a18";
}

function isVillain(c) {
  return [
    "Emperador del mal",
    "Bioandroide",
    "Entidad mágica",
    "Invasor",
    "Élite de Freezer",
    "Élite saiyajin",
    "Saiyajin legendario",
    "Sicario de Freezer",
    "Androide del Listón Rojo",
    "Científico loco",
    "Hechicero",
    "Demonio",
    "Fuerzas Ginyu",
    "Rey de los Demonios",
    "Tirano espacial",
    "Patriarca del mal",
  ].includes(c.role);
}

function seriesOf(c) {
  return c.series && c.series.length ? c.series : ["Z"];
}

function seriesPills(c) {
  const pills = seriesOf(c)
    .map((s) => `<span class="series-pill series-${s}">${s}</span>`)
    .join("");
  return c.secret ? pills + `<span class="series-pill series-secret">Secreto</span>` : pills;
}

function matches(c, q) {
  const seriesText = seriesOf(c).map((s) => SERIES_LABEL[s] || s).join(" ");
  const hay = [c.name, c.race, c.role, c.jp, seriesText, ...c.techniques, ...c.forms.map((f) => f.name)].join(" ").toLowerCase();
  return hay.includes(q);
}

function secretUnlocked(q) {
  return ritualUnlocked || SECRET_KEYS.some((k) => q.includes(k));
}

function getList() {
  const q = search.value.trim().toLowerCase();
  const unlocked = secretUnlocked(q);
  const list = CHARACTERS.filter((c) => {
    if (c.secret) {
      if (!unlocked) return false;
      if (q && !matches(c, q) && !SECRET_KEYS.some((k) => q.includes(k))) return false;
      return true;
    }
    const bySeries = seriesFilter === "Todas" || seriesOf(c).includes(seriesFilter);
    const byFilter =
      filter === "Todos" ||
      (filter === "Villanos" ? isVillain(c) : c.race === filter);
    return bySeries && byFilter && (!q || matches(c, q));
  });
  return list.sort((a, b) => Number(b.secret || 0) - Number(a.secret || 0));
}

function renderFilters() {
  seriesFiltersEl.innerHTML = SERIES_FILTERS.map(
    (f) =>
      `<button class="chip-btn series-chip series-${f.id} ${f.id === seriesFilter ? "is-on" : ""}" data-series="${f.id}">${f.label}</button>`
  ).join("");
  filtersEl.innerHTML = FILTERS.map(
    (f) => `<button class="chip-btn ${f === filter ? "is-on" : ""}" data-filter="${f}">${f}</button>`
  ).join("");
}

function renderGrid() {
  visible = getList();
  const seriesName = seriesFilter === "Todas" ? "" : ` · ${SERIES_LABEL[seriesFilter]}`;
  const secretHit = visible.some((c) => c.secret);
  count.textContent = `${visible.length} guerrero${visible.length === 1 ? "" : "s"} encontrado${visible.length === 1 ? "" : "s"}${seriesName}${secretHit ? " · firma secreta" : ""}`;

  if (!visible.length) {
    grid.innerHTML = `<p class="empty">El radar no detecta esa firma de ki. Probá otra serie o nombre.</p>`;
    return;
  }

  grid.innerHTML = visible
    .map(
      (c, i) => `
      <article class="card ${c.secret ? "is-secret" : ""}" role="button" tabindex="0" data-id="${c.id}" style="--accent:${theme(c.race)}; animation-delay:${i * 45}ms">
        <span class="badge">${c.race}</span>
        <div class="series-pills">${seriesPills(c)}</div>
        <div class="card-art">
          <img src="${mediaUrl(c.image)}" alt="${c.name}" loading="lazy" />
        </div>
        <div class="card-body">
          <h2>${c.name}</h2>
          <p>${c.role}</p>
        </div>
      </article>`
    )
    .join("");
  fitAll(grid);
}

function applyForm(c, index, animate) {
  currentForm = index;
  const form = c.forms[index];
  const img = document.getElementById("sheet-img");
  sheet.style.setProperty("--accent", form.glow || theme(c.race));
  img.src = mediaUrl(form.image);
  img.removeAttribute("data-fitting");
  img.dataset.original = mediaUrl(form.image);
  fitSprite(img);
  img.alt = `${c.name} · ${form.name}`;
  document.getElementById("form-hint").textContent = `${form.name} · ki ${form.ki}`;
  document.getElementById("sheet-forms").querySelectorAll(".form-card").forEach((el, i) => {
    el.classList.toggle("is-on", i === index);
  });
  if (animate) {
    img.classList.remove("is-swap");
    void img.offsetWidth;
    img.classList.add("is-swap");
  }
}

document.getElementById("sheet-img").addEventListener("animationend", (e) => {
  if (e.animationName === "transformBurst") e.target.classList.remove("is-swap");
});

function fillSheet(c) {
  currentId = c.id;
  currentForm = 0;
  document.getElementById("sheet-kicker").textContent = `${c.role} · ${c.planet}`;
  document.getElementById("sheet-name").textContent = c.name;
  document.getElementById("sheet-jp").textContent = c.jp;
  document.getElementById("sheet-quote").textContent = `“${c.quote}”`;
  document.getElementById("sheet-bio").textContent = c.bio;
  document.getElementById("sheet-ki").textContent = c.ki;
  document.getElementById("sheet-maxki").textContent = c.maxKi;
  document.getElementById("sheet-meta").innerHTML = `
    <span>${c.race}</span>
    <span>${c.role}</span>
    <span>${c.planet}</span>
    ${seriesOf(c).map((s) => `<span class="series-pill series-${s}">${SERIES_LABEL[s]}</span>`).join("")}
    ${c.secret ? `<span class="series-pill series-secret">Super secreto</span>` : ""}
  `;
  document.getElementById("sheet-tech").innerHTML = c.techniques.map((t) => `<li>${t}</li>`).join("");
  document.getElementById("sheet-forms").innerHTML = c.forms
    .map(
      (f, i) => `
      <button class="form-card" type="button" data-form="${i}" style="--form-glow:${f.glow || theme(c.race)}; animation-delay:${i * 80}ms">
        <span class="form-frame">
          <img src="${mediaUrl(f.image)}" alt="${f.name}" />
        </span>
        <strong>${f.name}</strong>
        <span>${f.ki}</span>
      </button>`
    )
    .join("");
  applyForm(c, 0, false);
  fitAll(document.getElementById("sheet-forms"));

  requestAnimationFrame(() => {
    document.getElementById("bar-ki").style.width = `${c.power}%`;
    document.getElementById("bar-max").style.width = `${c.maxPower}%`;
  });
}

function openSheet(id) {
  const c = CHARACTERS.find((x) => x.id === id);
  if (!c) return;
  fillSheet(c);
  overlay.hidden = false;
  overlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("sheet-open");
  document.body.style.overflow = "hidden";
}

function closeSheet() {
  const hideEgg = currentId === SECRET_ID && !SECRET_KEYS.some((k) => search.value.trim().toLowerCase().includes(k));
  overlay.hidden = true;
  overlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("sheet-open");
  document.body.style.overflow = "";
  document.getElementById("bar-ki").style.width = "0";
  document.getElementById("bar-max").style.width = "0";
  if (hideEgg) {
    ritualUnlocked = false;
    document.getElementById("egg-ball")?.classList.remove("is-six", "is-hit");
    const kicker = document.querySelector(".brand-kicker");
    if (kicker) kicker.textContent = "Universo BENITEZ";
    renderGrid();
  }
}

function step(dir) {
  const ids = visible.map((c) => c.id);
  const i = ids.indexOf(currentId);
  const next = ids[(i + dir + ids.length) % ids.length];
  fillSheet(CHARACTERS.find((c) => c.id === next));
}

function initKiField() {
  const canvas = document.getElementById("ki-field");
  const ctx = canvas.getContext("2d");
  const orbs = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: Math.random() * 2.2 + 0.4,
    s: Math.random() * 0.25 + 0.05,
    a: Math.random() * Math.PI * 2,
    c: Math.random() > 0.55 ? "255,158,40" : "80,180,255",
  }));

  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    orbs.forEach((o) => {
      o.y -= o.s / 220;
      o.a += 0.01;
      if (o.y < -0.02) o.y = 1.02;
      const x = o.x * canvas.width + Math.sin(o.a) * 12;
      const y = o.y * canvas.height;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${o.c},${0.18 + o.r / 8})`;
      ctx.arc(x, y, o.r * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = `rgba(${o.c},0.9)`;
      ctx.arc(x, y, o.r, 0, Math.PI * 2);
      ctx.fill();
    });
    requestAnimationFrame(tick);
  }

  resize();
  addEventListener("resize", resize);
  tick();
}

filtersEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-filter]");
  if (!btn) return;
  filter = btn.dataset.filter;
  renderFilters();
  renderGrid();
});

seriesFiltersEl.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-series]");
  if (!btn) return;
  seriesFilter = btn.dataset.series;
  renderFilters();
  renderGrid();
});

search.addEventListener("input", renderGrid);

grid.addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (card) openSheet(Number(card.dataset.id));
});

grid.addEventListener("keydown", (e) => {
  const card = e.target.closest(".card");
  if (card && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    openSheet(Number(card.dataset.id));
  }
});

grid.addEventListener("mousemove", (e) => {
  const card = e.target.closest(".card");
  if (!card) return;
  const r = card.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - 0.5;
  const y = (e.clientY - r.top) / r.height - 0.5;
  card.style.transform = `translateY(-8px) rotateY(${x * 10}deg) rotateX(${-y * 8}deg)`;
});

grid.addEventListener("mouseleave", () => {
  grid.querySelectorAll(".card").forEach((c) => (c.style.transform = ""));
});

document.getElementById("sheet-forms").addEventListener("click", (e) => {
  const card = e.target.closest("[data-form]");
  if (!card) return;
  const c = CHARACTERS.find((x) => x.id === currentId);
  if (c) applyForm(c, Number(card.dataset.form), true);
});

document.getElementById("close").addEventListener("click", closeSheet);
overlay.addEventListener("click", (e) => {
  if (e.target === overlay) closeSheet();
});
document.getElementById("prev").addEventListener("click", () => step(-1));
document.getElementById("next").addEventListener("click", () => step(1));

addEventListener("keydown", (e) => {
  if (overlay.hidden) return;
  if (e.key === "Escape") closeSheet();
  if (e.key === "ArrowLeft") step(-1);
  if (e.key === "ArrowRight") step(1);
});

renderFilters();
renderGrid();
initKiField();
initThemeMusic();
initSixSevenEgg();

setTimeout(() => boot.classList.add("is-gone"), 1700);

function initSixSevenEgg() {
  const ball = document.getElementById("egg-ball");
  const counter = document.getElementById("egg-count");
  const summon = document.getElementById("summon");
  const tagline = document.querySelector(".tagline");
  const kicker = document.querySelector(".brand-kicker");
  const originalKicker = "Universo BENITEZ";
  const originalTagline = tagline.textContent;
  let phase = 0;
  let hits = 0;
  let resetTimer = 0;
  let busy = false;

  setTimeout(() => {
    if (ritualUnlocked) return;
    tagline.classList.add("is-hint");
    tagline.textContent = "La esfera de 4 estrellas guarda un secreto…";
    setTimeout(() => {
      if (ritualUnlocked) return;
      tagline.classList.remove("is-hint");
      tagline.textContent = originalTagline;
    }, 4500);
  }, 4200);

  function resetRitual() {
    phase = 0;
    hits = 0;
    counter.textContent = "";
    counter.classList.remove("is-on");
    ball.classList.remove("is-six", "is-hit");
    kicker.textContent = originalKicker;
  }

  function popBanana() {
    const banana = document.createElement("div");
    banana.className = "banana-pop";
    banana.textContent = "🍌";
    const r = ball.getBoundingClientRect();
    banana.style.left = `${r.left + r.width / 2}px`;
    banana.style.top = `${r.top + r.height / 2}px`;
    document.body.appendChild(banana);
    banana.addEventListener("animationend", () => banana.remove());
  }

  function playEgg() {
    busy = true;
    clearTimeout(resetTimer);
    ritualUnlocked = true;
    kicker.textContent = "Universo BENITEZ · Six Seven";
    tagline.textContent = originalTagline;
    tagline.classList.remove("is-hint");
    search.value = "";
    filter = "Todos";
    seriesFilter = "Todas";
    renderFilters();
    renderGrid();

    summon.hidden = false;
    setTimeout(() => {
      summon.hidden = true;
      resetRitual();
      busy = false;
      const card = document.querySelector(`.card[data-id="${SECRET_ID}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      openSheet(SECRET_ID);
      const secret = CHARACTERS.find((c) => c.id === SECRET_ID);
      if (secret && secret.forms[1]) {
        setTimeout(() => applyForm(secret, 1, true), 700);
      }
    }, 1600);
  }

  ball.addEventListener("click", () => {
    if (busy) return;

    clearTimeout(resetTimer);
    resetTimer = setTimeout(resetRitual, 2400);
    hits += 1;
    ball.classList.remove("is-hit");
    void ball.offsetWidth;
    ball.classList.add("is-hit");
    counter.textContent = String(hits);
    counter.classList.add("is-on");

    if (phase === 0) {
      if (hits >= 6) {
        phase = 1;
        hits = 0;
        ball.classList.add("is-six");
        kicker.textContent = "SIX…";
        popBanana();
        counter.textContent = "6";
      }
    } else if (hits >= 7) {
      counter.textContent = "7";
      playEgg();
    }
  });
}

function initThemeMusic() {
  const PLAY_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>`;
  const PAUSE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>`;
  const VIDEO_ID = "CJr8am6pZco";
  const radio = document.getElementById("radio");
  const toggle = document.getElementById("radio-toggle");
  const vol = document.getElementById("radio-vol");
  let player = null;
  let wantOn = localStorage.getItem("dbz-music") !== "off";

  function setUi(on) {
    radio.classList.toggle("is-on", on);
    radio.classList.toggle("is-waiting", wantOn && !on);
    toggle.setAttribute("aria-pressed", on ? "true" : "false");
    toggle.setAttribute("aria-label", on ? "Pausar canción" : "Reproducir Mi Corazón Encantado");
    toggle.innerHTML = on ? PAUSE_ICON : PLAY_ICON;
  }

  function play() {
    wantOn = true;
    localStorage.setItem("dbz-music", "on");
    if (!player || typeof player.playVideo !== "function") return;
    player.unMute();
    player.setVolume(Number(vol.value));
    player.playVideo();
  }

  function pause() {
    wantOn = false;
    localStorage.setItem("dbz-music", "off");
    if (player && typeof player.pauseVideo === "function") player.pauseVideo();
    setUi(false);
  }

  function createPlayer() {
    player = new YT.Player("yt-host", {
      width: "92",
      height: "52",
      videoId: VIDEO_ID,
      host: "https://www.youtube-nocookie.com",
      playerVars: {
        autoplay: wantOn ? 1 : 0,
        mute: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        loop: 1,
        playlist: VIDEO_ID,
        origin: location.origin,
      },
      events: {
        onReady(e) {
          e.target.setVolume(Number(vol.value));
          if (wantOn) play();
        },
        onStateChange(e) {
          const playing = e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING;
          setUi(playing);
          if (e.data === YT.PlayerState.ENDED) e.target.playVideo();
        },
        onError() {
          radio.classList.add("is-error");
          document.querySelector(".radio-kicker").textContent = "No se pudo cargar";
        },
      },
    });
  }

  toggle.addEventListener("click", (e) => {
    e.stopPropagation();
    if (radio.classList.contains("is-on")) pause();
    else play();
  });

  vol.addEventListener("input", () => {
    if (player && typeof player.setVolume === "function") player.setVolume(Number(vol.value));
  });

  addEventListener(
    "pointerdown",
    (e) => {
      if (e.target.closest("#radio-toggle")) return;
      if (wantOn) play();
    },
    { once: true }
  );

  setUi(false);
  window.onYouTubeIframeAPIReady = createPlayer;
  if (window.YT && window.YT.Player) createPlayer();
  else {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }
}
