import type { ConteFilm, ConteScene, ConteTiming, Cue } from "../../api/lib/conte";

/**
 * La scène d'une vidéo conte : rend le film à l'instant `t`, sans minuterie à
 * elle. Porté du moteur des vidéos de révision du fondateur (mêmes décors,
 * mêmes personnages, mêmes apparitions à ressort).
 *
 * Tout vit dans un Shadow DOM : les styles du film ne touchent pas l'app, et
 * ceux de l'app ne touchent pas le film. Tout texte est échappé ; les dessins
 * ont été rebâtis par le serveur à partir d'une liste blanche (api/lib/conte.ts).
 */

export type StageLayout = "landscape" | "portrait";
export const STAGE_SIZE: Record<StageLayout, { width: number; height: number }> = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 800, height: 1240 },
};

/** Les mots fixes de l'écran, dans la langue des ÉCRITS (pas celle de l'interface). */
const LABELS: Record<string, { sheet: string; trap: string; own: string; foot: string }> = {
  de: { sheet: "Merkzettel", trap: "Achtung in der Klausur!", own: "eigene Erklärung", foot: "Geschichte und Zeichnungen: eigene Erklärung · gelb: Zitat aus dem Skript" },
  fr: { sheet: "À retenir", trap: "Attention à l'examen !", own: "explication TRED", foot: "Histoire et dessins : explication TRED · surligné : citation du cours" },
  en: { sheet: "Key notes", trap: "Watch out in the exam!", own: "TRED's explanation", foot: "Story and drawings: TRED's explanation · highlighted: quote from your course" },
  es: { sheet: "Para recordar", trap: "¡Cuidado en el examen!", own: "explicación de TRED", foot: "Historia y dibujos: explicación de TRED · resaltado: cita del curso" },
  it: { sheet: "Da ricordare", trap: "Attenzione all'esame!", own: "spiegazione di TRED", foot: "Storia e disegni: spiegazione di TRED · evidenziato: citazione dal corso" },
  pt: { sheet: "Para lembrar", trap: "Atenção na prova!", own: "explicação do TRED", foot: "História e desenhos: explicação do TRED · destacado: citação do curso" },
  ru: { sheet: "Запомни", trap: "Внимание на экзамене!", own: "объяснение TRED", foot: "История и рисунки: объяснение TRED · выделено: цитата из курса" },
  ar: { sheet: "للتذكّر", trap: "انتبه في الامتحان!", own: "شرح TRED", foot: "القصة والرسوم: شرح TRED · المظلّل: اقتباس من المقرر" },
  hi: { sheet: "याद रखें", trap: "परीक्षा में ध्यान दें!", own: "TRED की व्याख्या", foot: "कहानी और चित्र: TRED की व्याख्या · रेखांकित: पाठ्यक्रम से उद्धरण" },
  bn: { sheet: "মনে রাখো", trap: "পরীক্ষায় সাবধান!", own: "TRED-এর ব্যাখ্যা", foot: "গল্প ও ছবি: TRED-এর ব্যাখ্যা · চিহ্নিত: কোর্সের উদ্ধৃতি" },
  ja: { sheet: "覚えておこう", trap: "試験ではここに注意！", own: "TREDの説明", foot: "物語と絵：TREDの説明 · 黄色：講義資料からの引用" },
  zh: { sheet: "要点", trap: "考试注意！", own: "TRED 的讲解", foot: "故事和图画：TRED 的讲解 · 高亮：课程原文" },
};

/* ── Petites fonctions de temps (secondes) ─────────────────────────────── */

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};
const ease = (t: number, from: number, d = 0.4) => smooth((t - from) / d);
/** 0 → 1 avec un léger dépassement : l'apparition « à ressort ». */
const spring = (t: number, from: number, d = 0.45) => {
  const x = clamp((t - from) / d);
  return x <= 0 ? 0 : x >= 1 ? 1 : 1 - 2 ** (-9 * x) * Math.cos(x * 9.5);
};
const bump = (t: number, from: number, d: number) => {
  const x = (t - from) / d;
  return x > 0 && x < 1 ? Math.sin(Math.PI * x) : 0;
};

/** Le dernier rang qui convient, ou -1 (`findLastIndex` manque aux vieux téléphones). */
function lastIndex<T>(list: T[], fits: (x: T, i: number) => boolean): number {
  for (let i = list.length - 1; i >= 0; i--) if (fits(list[i]!, i)) return i;
  return -1;
}

/* ── Textes ────────────────────────────────────────────────────────────── */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** « c_S = F_V / f_S » et « x^2 » → indices et exposants. Le texte est échappé d'abord. */
export function mathHtml(text: string): string {
  return esc(text).replace(/([\p{L}\p{N})])([_^])(?:\{([^{}]{1,12})\}|([\p{L}\p{N}]{1,6}))/gu, (_, base: string, op: string, long?: string, short?: string) => {
    const tag = op === "_" ? "sub" : "sup";
    return `<i>${base}</i><${tag}>${long ?? short}</${tag}>`;
  });
}
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/* ── Personnages ───────────────────────────────────────────────────────── */

const INK = "#1c2530";
const LEO = { skin: "#f6c9a0", hair: "#5a3a22", shirt: "#2c9c8f", long: false };
const MIA = { skin: "#c98a5e", hair: "#2b1b14", shirt: "#e0653a", long: true };
function person(id: string, o: typeof LEO): string {
  const hair = o.long
    ? "M-52 -190C-56 -250 -8 -254 6 -240C26 -254 60 -234 52 -190C42 -212 18 -222 2 -214C-16 -222 -40 -212 -52 -190Z"
    : "M-50 -196C-52 -244 -10 -250 6 -238C24 -252 56 -232 50 -196C40 -214 20 -220 4 -216C-14 -222 -38 -214 -50 -196Z";
  const back = o.long ? `<path d="M-56 -200C-62 -150 -58 -118 -46 -104L-30 -140L30 -140L46 -104C58 -118 62 -150 56 -200Z" fill="${o.hair}" stroke="${INK}" stroke-width="5"/>` : "";
  const arm = (side: string, k: number) =>
    `<g id="${id}_arm${side}"><path d="M0 0L${k * 10} 52" stroke="${INK}" stroke-width="12"/><path d="M0 0L${k * 10} 52" stroke="${o.shirt}" stroke-width="6"/><circle cx="${k * 10}" cy="54" r="8" fill="${o.skin}" stroke="${INK}" stroke-width="3.5"/></g>`;
  return `<g id="${id}"><g id="${id}_in">
    <path d="M-16 -62V-4M16 -62V-4" stroke="${INK}" stroke-width="11"/><path d="M-30 -2H-10M10 -2H30" stroke="${INK}" stroke-width="11"/>
    ${arm("L", -1)}<rect x="-36" y="-142" width="72" height="86" rx="20" fill="${o.shirt}" stroke="${INK}" stroke-width="5"/>${arm("R", 1)}
    <g id="${id}_head">${back}<rect x="-50" y="-232" width="100" height="92" rx="36" fill="${o.skin}" stroke="${INK}" stroke-width="5"/><path d="${hair}" fill="${o.hair}" stroke="${INK}" stroke-width="5"/>
      <g id="${id}_eyes"><ellipse cx="-19" cy="-184" rx="12" ry="14" fill="#fff" stroke="${INK}" stroke-width="3.5"/><ellipse cx="19" cy="-184" rx="12" ry="14" fill="#fff" stroke="${INK}" stroke-width="3.5"/><circle cx="-13" cy="-183" r="5.5" fill="${INK}"/><circle cx="25" cy="-183" r="5.5" fill="${INK}"/></g>
      <circle cx="-36" cy="-164" r="7" fill="#f29a8a" opacity=".6"/><circle cx="36" cy="-164" r="7" fill="#f29a8a" opacity=".6"/>
      <ellipse id="${id}_mouth" cx="0" cy="-158" rx="13" ry="3" fill="#7a2b22" stroke="${INK}" stroke-width="3.5"/></g></g></g>`;
}
function bunting(): string {
  const colors = ["#b5352a", "#f6c63c", "#1f5f8b", "#2c7a4b", "#e07b1a"];
  let s = `<path d="M0 8Q400 54 800 8" fill="none" stroke="${INK}" stroke-width="3"/>`;
  for (let i = 0; i < 13; i++) {
    const x = 30 + i * (740 / 12);
    const u = x / 800;
    const y = 8 + 92 * u * (1 - u);
    s += `<path d="M${x - 16} ${y}L${x + 16} ${y}L${x} ${y + 34}Z" fill="${colors[i % 5]}" stroke="${INK}" stroke-width="3"/>`;
  }
  return s;
}

const CSS = `
:host{all:initial;display:block;position:relative;overflow:hidden}
*{box-sizing:border-box}
#stage{position:absolute;left:0;top:0;transform-origin:0 0;width:1280px;height:720px;overflow:hidden;font-family:"Nunito",system-ui,sans-serif;font-weight:600;color:${INK};background:radial-gradient(#e9dfcb 1.3px,transparent 1.4px) 0 0/26px 26px,#fbf5e9}
#bar{position:absolute;left:0;top:0;width:100%;height:38px;background:${INK};color:#fbf5e9;font-weight:900;font-size:17px;line-height:38px;display:flex;justify-content:space-between;gap:24px;padding:0 18px;white-space:nowrap}
#bar span{overflow:hidden;text-overflow:ellipsis}#bar small{font-size:15px;font-weight:600;opacity:.85}
#scene{position:absolute;left:8px;top:42px;width:800px;height:540px}
#scene svg{position:absolute;inset:0;overflow:visible}
svg text{font-family:"Nunito",sans-serif;font-weight:900}
i{font-family:"Latin Modern Roman",Georgia,serif;font-style:italic}sub,sup{font-size:.62em;line-height:0}
.over{position:absolute;top:56px;transform-origin:50% 50%;white-space:nowrap;background:#fffdf8;border:3px solid ${INK};box-shadow:4px 4px 0 ${INK};border-radius:22px;padding:8px 18px;font-weight:900;font-size:26px}
.over.eq{font-family:Georgia,serif;font-weight:400;font-size:36px;border-radius:16px}
#sheet{position:absolute;left:826px;top:52px;width:432px;height:528px;background:#fffdf8;border:3px solid ${INK};border-radius:18px;box-shadow:7px 7px 0 ${INK};padding:14px 16px;overflow:hidden}
#sheet h3{margin:0 0 6px;font-size:19px;font-weight:900;color:#b5352a}
#notes{position:relative}
.note{position:absolute;left:0;width:100%;background:#f3ecdc;border-inline-start:7px solid #1f5f8b;border-radius:10px;padding:6px 12px;font-size:16.5px;line-height:1.26;transform-origin:0 50%}
.note.key{border-color:#b5352a;background:#fbe9e3}.note b{font-weight:900}
.note small{display:block;font-size:13px;opacity:.7;margin-top:3px;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.note .eq{font-family:Georgia,serif;font-size:21px}
.cite{background:linear-gradient(transparent 55%,#ffe27a 55%)}
#foot{position:absolute;left:16px;right:16px;bottom:8px;font-size:12.5px;color:#5b6470;font-weight:900}
#subs{position:absolute;left:0;right:0;bottom:26px;text-align:center;white-space:nowrap;font-weight:900;font-size:58px;line-height:1.15;transform-origin:50% 100%}
#subs span{display:inline-block;padding:0 12px;border-radius:14px;margin:0 1px;opacity:.28}
#subs .past{opacity:1}#subs .now{opacity:1;background:#ffd23f;box-shadow:4px 4px 0 ${INK};transform:translateY(-4px) rotate(-1.2deg)}
#trap{position:absolute;left:176px;top:18px;width:600px}
#trap h2{margin:0 0 6px;display:inline-block;background:#b5352a;color:#fff;font-weight:900;font-size:28px;padding:3px 20px;border-radius:14px;box-shadow:5px 5px 0 ${INK}}
.row{display:flex;align-items:center;gap:16px;background:#fffdf8;border:3px solid ${INK};border-radius:16px;padding:3px 16px;margin-top:8px;font-size:22px;font-weight:900;transform-origin:0 50%}
.row em{font-style:normal;font-size:26px;color:#b5352a}
#stage.portrait{width:800px;height:1240px}
.portrait #bar{height:56px;line-height:56px;font-size:28px}.portrait #bar small{display:none}
.portrait #scene{left:0;top:64px}
.portrait .over{font-size:32px}.portrait .over.eq{font-size:40px}
.portrait #subs{top:612px;bottom:auto;font-size:60px}
.portrait #sheet{left:20px;top:704px;width:754px;height:512px}
.portrait #sheet h3{font-size:30px}.portrait .note{font-size:26px;padding:8px 16px}.portrait .note small{font-size:20px}.portrait .note .eq{font-size:32px}
.portrait #foot{font-size:18px}
.portrait #trap{left:100px;top:12px}.portrait #trap h2{font-size:32px}.portrait .row{font-size:26px}
`;

/** Les polices du film, déclarées dans la page : un Shadow DOM ne peut pas en déclarer. */
export async function loadStageFonts(): Promise<void> {
  if (typeof FontFace === "undefined") return;
  const files: [string, string, string][] = [
    ["nunito-latin-600", "600", "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC"],
    ["nunito-latin-900", "900", "U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC"],
    ["nunito-cyrillic-600", "600", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"],
    ["nunito-cyrillic-900", "900", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"],
  ];
  const known = [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Nunito");
  if (!known) for (const [file, weight, unicodeRange] of files) document.fonts.add(new FontFace("Nunito", `url(/fonts/${file}.woff2) format("woff2")`, { weight, unicodeRange }));
  await Promise.all([document.fonts.load('600 20px "Nunito"'), document.fonts.load('900 20px "Nunito"')]).catch(() => {});
}

interface Shown {
  outer: SVGGElement;
  inner: SVGGElement;
  enter: number;
  moves: number;
  leave: number;
  x: number;
  y: number;
  size: number;
  motion: ConteScene["items"][number]["motion"];
}
interface Pop {
  el: HTMLElement;
  at: number;
  until: number;
  tilt: number;
}

export interface Stage {
  /** Dessine le film à l'instant `t`, en secondes. */
  draw(t: number): void;
  destroy(): void;
}

export function createStage(host: HTMLElement, input: { film: ConteFilm; timing: ConteTiming[]; durationMs: number; textLanguage: string; voiceLanguage: string; layout: StageLayout }): Stage {
  const { film, timing, layout } = input;
  const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  const L = LABELS[input.textLanguage] ?? LABELS.en!;
  const dir = input.textLanguage === "ar" ? "rtl" : "ltr";
  const voiceDir = input.voiceLanguage === "ar" ? "rtl" : "ltr";
  const end = input.durationMs / 1000;
  const lineOf = (scene: number, line: number) => timing.find((l) => l.scene === scene && l.line === line) ?? timing.find((l) => l.scene === scene) ?? timing[0]!;
  /** L'instant où la voix dit le mot, un souffle avant ; à défaut, le début de la phrase. */
  const when = (scene: number, c: Cue): number => {
    const l = lineOf(scene, c.line);
    const key = bare(c.word);
    const word = key ? (l.words.find((w) => bare(w.text) === key) ?? l.words.find((w) => bare(w.text).includes(key))) : undefined;
    return (word?.startMs ?? l.startMs) / 1000 - 0.12;
  };
  const last = film.scenes.length - 1;
  const from = film.scenes.map((_, i) => (i === 0 ? 0 : lineOf(i, 0).startMs / 1000 - 0.3));
  const to = film.scenes.map((_, i) => (i === last ? end + 5 : from[i + 1]!));
  const sourceLine = film.scenes.map((s) => s.note?.source || s.formula?.source).find(Boolean) ?? "";

  root.innerHTML = `<style>${CSS}</style><div id="stage" class="${layout}">
    <div id="bar"><span dir="${dir}">${esc(film.title)}</span><small>${esc(sourceLine)}</small></div>
    <div id="scene"><svg viewBox="0 0 800 540" width="800" height="540" fill="none" stroke-linecap="round" stroke-linejoin="round"><g opacity=".9">${bunting()}</g><path d="M20 522H780" stroke="${INK}" stroke-width="5" opacity=".35"/><g id="objects"></g><g id="people">${person("leo", LEO)}${person("mia", MIA)}</g></svg><div id="words" dir="${dir}"></div><div id="trap" dir="${dir}"></div></div>
    <div id="sheet" dir="${dir}"><h3>${esc(L.sheet)}</h3><div id="notes"></div><div id="foot">${esc(L.foot)}</div></div><div id="subs" dir="${voiceDir}"></div></div>`;
  const $ = (id: string) => root.getElementById(id)!;
  const stage = $("stage");
  const size = STAGE_SIZE[layout];
  const fit = () => {
    const k = host.clientWidth / size.width;
    stage.style.transform = `scale(${k})`;
    host.style.height = `${size.height * k}px`;
  };
  const watcher = new ResizeObserver(fit);
  watcher.observe(host);
  fit();

  /* Les objets */
  const shown: Shown[] = [];
  const pops: Pop[] = [];
  film.scenes.forEach((s, i) => {
    const pair = s.items.some((x) => x.slot !== "center");
    s.items.forEach((it, k) => {
      const outer = document.createElementNS("http://www.w3.org/2000/svg", "g");
      outer.innerHTML = `<g>${film.objects[it.object] ?? ""}</g>`;
      $("objects").appendChild(outer);
      const at = Math.max(from[i]! + 0.1, when(i, it.at));
      // Le premier objet arrive avec la scène : jamais un décor vide.
      const enter = k === 0 ? Math.min(at, from[i]! + 0.15) : at;
      const zoom = i === last && film.trap.length > 0 ? 1.08 : pair ? 1.14 : 1.85;
      const leave = it.until ? Math.max(enter + 0.4, when(i, it.until)) : to[i]!;
      shown.push({ outer, inner: outer.firstElementChild as SVGGElement, enter, moves: Math.max(at, enter + 0.55), leave, x: { left: 282, center: 408, right: 532 }[it.slot], y: 516 - 97 * zoom, size: zoom, motion: it.motion });
    });
    if (i === last && film.trap.length > 0) return;
    const add = (cls: string, html: string, at: number, left: number) => {
      const el = document.createElement("div");
      el.className = `over ${cls}`;
      el.style.left = `${left}px`;
      el.innerHTML = html;
      $("words").appendChild(el);
      pops.push({ el, at, until: to[i]!, tilt: cls ? 0 : -2 });
    };
    if (s.formula) add("eq", mathHtml(s.formula.text), when(i, s.formula.at), 150);
    if (s.bubble) add("", esc(s.bubble.text), when(i, s.bubble.at), s.formula ? 480 : 190);
  });

  /* Le panneau « attention à l'examen », dans la dernière scène */
  const rows: Pop[] = [];
  if (film.trap.length > 0) {
    $("trap").innerHTML = `<h2>${esc(L.trap)}</h2>${film.trap.map((x) => `<div class="row"><em>⚠</em><span>${mathHtml(x)}</span></div>`).join("")}`;
    [...$("trap").children].forEach((el, k) => {
      const span = Math.max(1, end - 3 - from[last]!);
      rows.push({ el: el as HTMLElement, at: k === 0 ? from[last]! + 0.2 : from[last]! + 1 + (span * (k - 1)) / film.trap.length, until: end + 5, tilt: k === 0 ? -1.5 : 0 });
    });
  }

  /* La fiche : elle se remplit, et tourne la page quand elle est pleine. */
  const notes: (Pop & { page: number })[] = [];
  const addNote = (html: string, at: number, key: boolean) => {
    const el = document.createElement("div");
    el.className = `note${key ? " key" : ""}`;
    el.innerHTML = html;
    $("notes").appendChild(el);
    notes.push({ el, at, until: end + 5, tilt: 0, page: 0 });
  };
  film.scenes.forEach((s, i) => {
    const n = s.note;
    if (n) {
      const body = [n.quote && `<span class="cite">${esc(n.quote)}</span>`, n.own && mathHtml(n.own)].filter(Boolean).join("<br>");
      addNote(`<b>${mathHtml(n.title)}</b><br>${body}<small>${esc(n.quote ? n.source : L.own)}</small>`, when(i, n.at), i === last);
    }
    if (s.formula) addNote(`<span class="eq">${mathHtml(s.formula.text)}</span><small>${esc(s.formula.source)}</small>`, when(i, s.formula.at), true);
  });
  const placeNotes = () => {
    const room = $("sheet").clientHeight - $("notes").offsetTop - $("foot").offsetHeight - 16;
    let y = 0;
    let page = 0;
    notes.sort((a, b) => a.at - b.at);
    notes.forEach((n, k) => {
      const h = n.el.offsetHeight;
      if (y > 0 && y + h > room) {
        page++;
        y = 0;
        for (const p of notes) if (p.page === page - 1 && notes.indexOf(p) < k) p.until = n.at;
      }
      n.page = page;
      n.el.style.top = `${y}px`;
      y += h + 9;
    });
  };
  placeNotes();

  /* Les sous-titres : trois mots au plus, coupés à la ponctuation, le mot dit surligné. */
  const words = timing.flatMap((l, k) => l.words.map((w) => ({ line: k, text: w.text, s: w.startMs / 1000, e: w.endMs / 1000 })));
  const groups: (typeof words)[] = [];
  let group: typeof words = [];
  words.forEach((w, k) => {
    group.push(w);
    const next = words[k + 1];
    const length = group.reduce((n, x) => n + x.text.length + 1, 0);
    if (/[.!?:,;…،؛؟]["”»]?$/.test(w.text) || group.length >= 3 || length > 20 || !next || next.line !== w.line) {
      groups.push(group);
      group = [];
    }
  });
  const subs = $("subs");
  let current = -1;
  let room = 1;
  const drawSubs = (t: number) => {
    const k = lastIndex(groups, (g, i) => t >= g[0]!.s - 0.04 && t < Math.min(g[g.length - 1]!.e + 0.45, groups[i + 1]?.[0]!.s ?? Number.POSITIVE_INFINITY));
    if (k < 0) {
      subs.style.opacity = "0";
      current = -1;
      return;
    }
    const g = groups[k]!;
    if (k !== current) {
      subs.innerHTML = g.map((w) => `<span>${esc(w.text)}</span>`).join(" ");
      current = k;
      // Trois longs mots (allemand) : on réduit, rien ne touche le bord.
      const wide = [...subs.children].reduce((n, el) => n + (el as HTMLElement).offsetWidth + 18, 0);
      room = Math.min(1, (size.width - 48) / wide);
    }
    subs.style.opacity = "1";
    subs.style.transform = `scale(${(room * (0.82 + 0.18 * spring(t, g[0]!.s - 0.04, 0.22))).toFixed(4)})`;
    [...subs.children].forEach((el, i) => {
      el.className = t >= g[i]!.s - 0.03 ? (t < (g[i + 1] ? g[i + 1]!.s - 0.03 : g[i]!.e + 0.3) ? "now" : "past") : "";
    });
  };

  /* Mouvements */
  const motion = (o: Shown, t: number): string => {
    const k = ease(t, o.moves, 0.9);
    const wave = Math.sin((t - o.moves) * 2.4) * k;
    const around = (s: string) => `translate(100 100) scale(${s}) translate(-100 -100)`;
    switch (o.motion) {
      case "stretch": return around(`1 ${1 + 0.16 * k + 0.02 * wave}`);
      case "squash": return around(`${1 + 0.05 * k} ${1 - 0.16 * k + 0.02 * wave}`);
      case "shake": return `rotate(${Math.sin(t * 22) * 2.2 * k * (0.6 + 0.4 * Math.sin(t * 2))} 100 180)`;
      case "spin": return `rotate(${Math.max(0, t - o.moves) * 60} 100 100)`;
      case "drop": return `translate(0 ${-260 * (1 - smooth((t - o.enter) / 0.45))})`;
      case "slide": return `translate(${26 * wave} 0)`;
      case "lift": return `translate(0 ${-25 * k})`;
      case "lower": return `translate(0 ${25 * k})`;
      default: return `rotate(${Math.sin(t * 1.6) * 0.8} 100 190)`;
    }
  };
  const HANDS = { calm: 0, point: -88, jump: -120, surprised: -40, absent: 0 } as const;
  const drawPerson = (id: "leo" | "mia", x: number, mirror: boolean, phase: number, i: number, t: number) => {
    const pose = film.scenes[i]![id];
    const before = i > 0 ? film.scenes[i - 1]![id] : pose;
    const t0 = from[i]!;
    const u = ease(t, t0 + 0.25, 0.4);
    const opacity = pose === "absent" ? (before === "absent" ? 0 : 1 - u) : before === "absent" ? u : 1;
    const gesture = pose === "calm" || pose === "absent" ? 0 : bump(t, t0 + 0.5, 2.4) + bump(t, t0 + 4.2, 2.2);
    const jump = pose === "jump" ? 24 * (bump(t, t0 + 0.6, 0.45) + bump(t, t0 + 1.15, 0.4) + bump(t, t0 + 4.4, 0.45)) : 0;
    const wonder = pose === "surprised" ? ease(t, t0 + 0.3, 0.3) : 0;
    const v = t + phase;
    const g = $(id);
    g.style.display = opacity <= 0.001 ? "none" : "";
    g.style.opacity = String(opacity);
    g.setAttribute("transform", `translate(${x} ${(520 - jump).toFixed(2)}) scale(${mirror ? -0.92 : 0.92} 0.92)`);
    $(`${id}_in`).setAttribute("transform", `rotate(${(Math.sin(v * 1.7) * 1.6).toFixed(2)})`);
    $(`${id}_head`).setAttribute("transform", `translate(0 ${(Math.sin(v * 2.3) * 1.8).toFixed(2)}) rotate(${(Math.sin(v * 1.3) * 2.2).toFixed(2)})`);
    const lids = (v + 10) % 3.1 < 0.12 ? 0.12 : 1 + 0.18 * wonder;
    $(`${id}_eyes`).setAttribute("transform", `translate(0 ${-184 * (1 - lids)}) scale(1 ${lids})`);
    $(`${id}_mouth`).setAttribute("ry", (3 + 8 * wonder).toFixed(1));
    $(`${id}_mouth`).setAttribute("rx", (13 - 5 * wonder).toFixed(1));
    $(`${id}_armR`).setAttribute("transform", `translate(34 -128) rotate(${(-8 + Math.sin(v * 2.1) * 5 + HANDS[pose] * gesture).toFixed(2)})`);
    $(`${id}_armL`).setAttribute("transform", `translate(-34 -128) rotate(${(8 - Math.sin(v * 2.1) * 5).toFixed(2)})`);
  };
  const drawPop = (p: Pop, t: number, floor = 0) => {
    const k = t < p.at ? 0 : spring(t, p.at) * (1 - ease(t, p.until - 0.25, 0.25));
    p.el.style.visibility = k > 0.02 ? "visible" : "hidden";
    p.el.style.transform = `rotate(${p.tilt}deg) scale(${(floor + (1 - floor) * k).toFixed(4)})`;
  };

  return {
    draw(t) {
      const i = Math.max(0, lastIndex(from, (x) => t >= x));
      for (const o of shown) {
        const k = spring(t, o.enter, 0.5) * (1 - ease(t, o.leave - 0.25, 0.25));
        const visible = k > 0.02 && t < o.leave;
        o.outer.style.display = visible ? "" : "none";
        if (!visible) continue;
        o.outer.setAttribute("transform", `translate(${o.x} ${o.y}) scale(${(o.size * k).toFixed(4)}) translate(-100 -100)`);
        o.inner.setAttribute("transform", motion(o, t));
      }
      drawPerson("leo", 100, false, 0, i, t);
      drawPerson("mia", 712, true, 1.3, i, t);
      for (const p of pops) drawPop(p, t);
      for (const p of rows) drawPop(p, t);
      for (const p of notes) drawPop(p, t, 0.6);
      drawSubs(t);
    },
    destroy() {
      watcher.disconnect();
      root.innerHTML = "";
    },
  };
}
