import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Download, Pencil, Plus, Trash2, X } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ProgrammeSuggestion } from "@/components/programme-suggestion";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import {
  DUREE_BLOC_MIN,
  addDays,
  blocMaintenant,
  chargeParMatiere,
  chargeParSemaine,
  compteARebours,
  diffDays,
  finDuBloc,
  lundiDe, premierJour,
  pauseEntre,
  programmeIcs,
  type VueBloc,
} from "@/lib/programme-vue";
import {
  programmeMineKey,
  programmeMineOptions,
  programmeRemoveFachOptions,
  programmeRemoveOptions,
  programmeSaveFachOptions,
  programmeSetupOptions,
  programmeSuggestKey,
  programmeToggleOptions,
} from "@/queries/programme";

/**
 * « Mein Klausurplan ».
 *
 * ── Ce que cette page est ────────────────────────────────────────────────
 *
 * L'étudiant écrit ses matières, ses dates d'examen et ses chapitres. Le
 * serveur calcule le calendrier (api/lib/klausur-plan.ts) : aucun modèle de
 * langage, donc aucun coût et deux lectures identiques du même état.
 *
 * ── Sa forme (2026-12-22) ────────────────────────────────────────────────
 *
 * Reprise de l'app de révision 9/9 du fondateur, qu'il utilise pour ses neuf
 * Klausuren, avec les couleurs de TRED (thème clair et sombre) :
 *
 *   — un compte à rebours par matière, « J−49 GWF » ;
 *   — le « plan de vol » du jour : chaque bloc avec son heure de début et de
 *     fin, les pauses et le repas écrits entre les blocs ;
 *   — à droite : ce qu'il faut faire maintenant, la semaine en barres, et
 *     l'avancement par matière ;
 *   — la semaine en sept colonnes, la charge qui reste par matière et par
 *     semaine, et un fichier .ics pour le calendrier du téléphone.
 *
 * Les calculs sont dans lib/programme-vue.ts (testés) ; ce fichier dessine.
 *
 * ── Le bouton d'un bloc ──────────────────────────────────────────────────
 *
 * Il POSE la question dans le champ du chat, il ne l'envoie pas — même
 * contrat que « Den Tutor fragen » de l'Explorateur (`tred.askDraft`) :
 * c'est l'étudiant qui décide de dépenser une question.
 */

const aujourdhuiIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const minutesMaintenant = (): number => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

/**
 * Une couleur par matière, stable : la position dans la liste, pas un hachage
 * du nom. Les classes sont écrites en entier pour que Tailwind les trouve.
 *
 * Ni violet, ni indigo, ni fuchsia : styles.css les remplace par l'encre ou le
 * jaune de TRED (« Pas de violet dans TRED »), deux matières y seraient noires.
 */
const COULEURS = [
  { bar: "bg-sky-500", ink: "text-sky-700 dark:text-sky-300", soft: "bg-sky-500/15", edge: "border-sky-500" },
  { bar: "bg-amber-500", ink: "text-amber-700 dark:text-amber-300", soft: "bg-amber-500/15", edge: "border-amber-500" },
  { bar: "bg-emerald-500", ink: "text-emerald-700 dark:text-emerald-300", soft: "bg-emerald-500/15", edge: "border-emerald-500" },
  { bar: "bg-rose-500", ink: "text-rose-700 dark:text-rose-300", soft: "bg-rose-500/15", edge: "border-rose-500" },
  { bar: "bg-orange-500", ink: "text-orange-700 dark:text-orange-300", soft: "bg-orange-500/15", edge: "border-orange-500" },
  { bar: "bg-cyan-500", ink: "text-cyan-700 dark:text-cyan-300", soft: "bg-cyan-500/15", edge: "border-cyan-500" },
  { bar: "bg-pink-500", ink: "text-pink-700 dark:text-pink-300", soft: "bg-pink-500/15", edge: "border-pink-500" },
  { bar: "bg-lime-600", ink: "text-lime-700 dark:text-lime-300", soft: "bg-lime-500/15", edge: "border-lime-600" },
  { bar: "bg-teal-500", ink: "text-teal-700 dark:text-teal-300", soft: "bg-teal-500/15", edge: "border-teal-500" },
  { bar: "bg-slate-500", ink: "text-slate-700 dark:text-slate-300", soft: "bg-slate-500/15", edge: "border-slate-500" },
] as const;
type Couleur = { bar: string; ink: string; soft: string; edge: string };
/** Le bilan du samedi n'appartient à aucune matière : il reste neutre. */
const NEUTRE: Couleur = { bar: "bg-muted-foreground/50", ink: "text-foreground", soft: "bg-muted", edge: "border-border" };

type Bloc = VueBloc & { hint: string };
type Jour = { date: string; exam: { fachId: string; code: string; name: string } | null; blocs: Bloc[]; repos: boolean };
type Fach = { id: string; subjectId: string | null; code: string; name: string; examDate: string; chapters: { title: string; blocks: number }[] };
type T = (k: string, v?: Record<string, string | number>) => string;

export default function ProgrammePage() {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const { data, isLoading } = useQuery(programmeMineOptions());

  const rafraichir = () => {
    void qc.invalidateQueries({ queryKey: programmeMineKey() });
    void qc.invalidateQueries({ queryKey: programmeSuggestKey() });
  };
  const setup = useMutation({ ...programmeSetupOptions(), onSuccess: rafraichir });
  const saveFach = useMutation({ ...programmeSaveFachOptions(), onSuccess: rafraichir });
  const removeFach = useMutation({ ...programmeRemoveFachOptions(), onSuccess: rafraichir });
  const removeAll = useMutation({ ...programmeRemoveOptions(), onSuccess: rafraichir });
  const toggle = useMutation({ ...programmeToggleOptions(), onSuccess: () => void qc.invalidateQueries({ queryKey: programmeMineKey() }) });

  const aujourdhui = aujourdhuiIso();
  const [semaine, setSemaine] = useState(() => lundiDe(aujourdhuiIso()));
  const [edite, setEdite] = useState<Fach | "nouveau" | null>(null);

  // L'heure fait avancer « Maintenant » : une lecture par minute suffit.
  const [maintenant, setMaintenant] = useState(minutesMaintenant);
  useEffect(() => {
    const id = window.setInterval(() => setMaintenant(minutesMaintenant()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const jours = useMemo<Jour[]>(() => (data?.jours as Jour[] | undefined) ?? [], [data?.jours]);
  const faecher = useMemo<Fach[]>(() => (data?.faecher as Fach[] | undefined) ?? [], [data?.faecher]);
  const done = useMemo(() => new Set<string>(data?.done ?? []), [data?.done]);
  const parJour = useMemo(() => new Map(jours.map((j) => [j.date, j])), [jours]);
  const couleurDe = useMemo(() => new Map<string, Couleur>(faecher.map((f, i) => [f.id, COULEURS[i % COULEURS.length]!])), [faecher]);
  const couleur = (fachId: string): Couleur => couleurDe.get(fachId) ?? NEUTRE;

  /* ── Les formats, dans la langue de l'étudiant ─────────────────────── */
  const dateLongue = (iso: string, avecJour = true) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC", day: "numeric", month: "long", ...(avecJour ? { weekday: "long" } : {}) });
  const dateCourte = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
  const initiale = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC", weekday: "narrow" });
  const duree = (minutes: number) => {
    const h = Math.floor(minutes / 60);
    const m = Math.round(minutes % 60);
    if (h === 0) return `${m} min`;
    return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
  };
  const heuresDecimales = (minutes: number) => `${(minutes / 60).toLocaleString(locale, { maximumFractionDigits: 1 })} h`;
  const nomDuType = (b: Bloc) => t(`programme.kind.${b.kind}`);
  const titreBloc = (b: Bloc) => (b.kind === "bilan" ? t("programme.kind.bilan") : b.title);
  const partie = (b: Bloc) => (b.part === "reprise" ? t("programme.review") : b.part);

  /* ── Ce que la page calcule ────────────────────────────────────────── */
  const tuiles = useMemo(() => compteARebours(faecher, aujourdhui), [faecher, aujourdhui]);
  const prochain = tuiles[0] ?? null;
  const tous = useMemo(() => jours.flatMap((j) => j.blocs), [jours]);
  const faits = tous.filter((b) => done.has(b.id)).length;
  const lundi = lundiDe(aujourdhui);
  const cetteSemaine = tous.filter((b) => lundiDe(b.date) === lundi);
  const faitsSemaine = cetteSemaine.filter((b) => done.has(b.id)).length;
  const charge = useMemo(() => chargeParMatiere(jours, faecher, aujourdhui, done), [jours, faecher, aujourdhui, done]);
  const semaines = useMemo(() => chargeParSemaine(jours, faecher, aujourdhui, done), [jours, faecher, aujourdhui, done]);

  /* ── Aujourd'hui, ou le prochain jour travaillé ────────────────────── */
  const jourAffiche = useMemo(() => {
    const ce = parJour.get(aujourdhui);
    if (ce && (ce.blocs.length > 0 || ce.exam)) return ce;
    return jours.find((j) => j.date > aujourdhui && (j.blocs.length > 0 || j.exam)) ?? null;
  }, [parJour, jours, aujourdhui]);
  const estAujourdhui = jourAffiche?.date === aujourdhui;
  const actuel = estAujourdhui && jourAffiche ? blocMaintenant(jourAffiche.blocs, maintenant, done) : null;

  /** Pose la question dans le chat, sans l'envoyer. */
  const ouvrirChat = (bloc: Bloc) => {
    const fach = faecher.find((f) => f.id === bloc.fachId);
    const question = t("programme.askDraft", { chapitre: bloc.title, matiere: fach?.name ?? bloc.code });
    try {
      sessionStorage.setItem("tred.askDraft", JSON.stringify(question));
    } catch {
      // Navigation privée : le chat s'ouvre quand même, sans question posée.
    }
    navigate("/chat");
  };
  /** Change un réglage et garde les autres. Les coches restent : un bloc nomme le travail, pas le jour. */
  const regler = (v: { startDate?: string; blocksPerDay?: number }) => {
    const p = data?.programme;
    if (!p) return;
    const n = v.blocksPerDay ?? p.blocksPerDay;
    const slots = p.slots.length >= n ? p.slots : ["08:30", "11:15", "15:00"].slice(0, Math.max(n, p.slots.length));
    setup.mutate({ startDate: v.startDate ?? p.startDate, blocksPerDay: n, daysPerWeek: p.daysPerWeek, slots: [...slots], rest: [...(p.rest ?? [])] });
  };
  const versSemaine = () => {
    setSemaine(lundiDe(aujourdhui));
    document.getElementById("programme-semaine")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (isLoading) {
    return <div className="text-muted-foreground mx-auto w-full max-w-3xl p-6 text-sm">{t("common.loading")}</div>;
  }

  /* ── Rien encore : on demande le strict nécessaire ─────────────────── */
  if (!data?.programme) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-3xl space-y-6 p-6 md:p-8">
        <h1 className="font-display text-2xl font-bold tracking-tight">{t("programme.title")}</h1>
        <p className="text-muted-foreground max-w-prose text-sm">{t("programme.emptyLede")}</p>
        <ProgrammeSuggestion />
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">{t("programme.byHand")}</summary>
          <div className="mt-3">
            <Card className="space-y-4 p-5">
              <label className="block text-sm font-medium">
                {t("programme.startLabel")}
                <input
                  type="date"
                  defaultValue={premierJour(aujourdhui, maintenant)}
                  id="programme-start"
                  className="border-border bg-background mt-1.5 block w-full rounded-md border px-3 py-2 text-sm"
                />
              </label>
              <p className="text-muted-foreground text-xs">{t("programme.startHint")}</p>
              <Button
                disabled={setup.isPending}
                onClick={() => {
                  const el = document.getElementById("programme-start") as HTMLInputElement | null;
                  const start = el?.value || aujourdhui;
                  setup.mutate({ startDate: start, blocksPerDay: 3, daysPerWeek: 6, slots: ["08:30", "11:15", "15:00"], rest: [] });
                }}
              >
                {t("programme.create")}
              </Button>
            </Card>
          </div>
        </details>
      </div>
    );
  }

  const blocsDuJour = jourAffiche?.blocs ?? [];
  const minutesDuJour = blocsDuJour.length * DUREE_BLOC_MIN;
  const avancementGlobal = tous.length ? Math.round((faits / tous.length) * 100) : 0;
  const joursSemaine = Array.from({ length: 7 }, (_, i) => addDays(lundi, i));
  const maxParJour = Math.max(1, data.programme.blocksPerDay, ...joursSemaine.map((d) => parJour.get(d)?.blocs.length ?? 0));

  return (
    <div className="mx-auto min-h-screen w-full max-w-6xl space-y-6 p-4 md:p-8">
      {/* ── L'en-tête : la date, et la prochaine Klausur en une phrase. ── */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight first-letter:uppercase md:text-3xl">{dateLongue(aujourdhui)}</h1>
        <p className="text-muted-foreground text-sm">
          {prochain ? (
            prochain.jours === 0 ? (
              <>
                {t("programme.examToday")} <strong className="text-foreground">{prochain.code}</strong>.
              </>
            ) : (
              <>
                {t("programme.nextExamColon")} <strong className="text-foreground">{prochain.code}</strong> {t("programme.inDays", { n: prochain.jours })},{" "}
                {dateLongue(prochain.examDate)}.
              </>
            )
          ) : (
            t("programme.lede")
          )}
        </p>
        </div>
        <Button variant="outline" className="h-11 rounded-xl" onClick={() => document.getElementById("programme-modifier")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          <Pencil className="size-4" /> {t("programme.change")}
        </Button>
      </header>

      {/* ── Un compte à rebours par matière. ── */}
      {tuiles.length > 0 ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
          {tuiles.map((f) => (
            <div key={f.id} className={cn("bg-card max-w-44 min-w-[5.5rem] shrink-0 rounded-lg border border-t-4 p-2.5 shadow-sm", couleur(f.id).edge)}>
              <div className="font-display text-2xl leading-none font-bold tabular-nums">{f.jours === 0 ? t("programme.dayZero") : `J−${f.jours}`}</div>
              <div className="mt-1.5 truncate text-xs font-semibold">{f.code}</div>
              {f.memeJour > 1 ? <div className="text-muted-foreground text-[11px]">{t("programme.sameDay", { n: f.memeJour })}</div> : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ── Le plan de vol : la journée, minutée. ── */}
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold">
                {t("programme.flightPlan")}
                {!estAujourdhui && jourAffiche ? <span className="text-muted-foreground font-normal"> · {dateCourte(jourAffiche.date)}</span> : null}
              </h2>
              <p className="text-muted-foreground text-xs">
                {estAujourdhui ? t("programme.plannedWork", { h: duree(minutesDuJour) }) : jourAffiche ? t("programme.nextWorkday") : ""}
              </p>
            </div>
            <Button size="sm" variant="ghost" onClick={versSemaine}>
              <CalendarDays className="size-4" /> {t("programme.seeWeek")}
            </Button>
          </div>

          {!jourAffiche ? (
            <Card className="text-muted-foreground gap-0 p-4 py-4 text-sm">{t("programme.nothingToday")}</Card>
          ) : jourAffiche.exam ? (
            <Card className="flex-row flex-wrap items-center gap-2 p-4 py-4">
              <span className="bg-foreground text-background rounded px-2 py-0.5 text-xs font-medium tracking-wide uppercase">Klausur</span>
              <strong className="text-sm">{jourAffiche.exam.code}</strong>
              <span className="text-muted-foreground text-sm">{jourAffiche.exam.name}</span>
            </Card>
          ) : (
            <ol className="space-y-0">
              {jourAffiche.blocs.map((b, i) => {
                const suivant = jourAffiche.blocs[i + 1];
                const pause = suivant ? pauseEntre(b.slot, suivant.slot) : null;
                return (
                  <li key={b.id}>
                    <LigneBloc
                      bloc={b}
                      couleur={couleur(b.fachId)}
                      coche={done.has(b.id)}
                      enCours={actuel?.etat === "en-cours" && actuel.bloc.id === b.id}
                      titre={titreBloc(b)}
                      type={nomDuType(b)}
                      partie={partie(b)}
                      onToggle={() => toggle.mutate({ blockId: b.id, done: !done.has(b.id) })}
                      onChat={() => ouvrirChat(b)}
                      t={t}
                    />
                    {suivant ? (
                      <div className="text-muted-foreground flex items-center gap-2 py-2 pl-3 text-xs" aria-hidden={pause ? undefined : true}>
                        <span className="border-border flex-1 border-t border-dashed" />
                        {pause ? <span className="bg-background/85 rounded-full px-2 py-0.5 tabular-nums">{pause.repas ? t("programme.meal", { h: duree(pause.minutes) }) : t("programme.pause", { n: pause.minutes })}</span> : null}
                        <span className="border-border w-6 border-t border-dashed" />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}

          <details className="group text-sm">
            <summary className="text-primary cursor-pointer list-none font-medium select-none">
              <span className="inline-block transition group-open:rotate-90">▸</span> {t("programme.why")}
            </summary>
            <ul className="text-muted-foreground mt-2 list-disc space-y-1 pl-5 text-xs">
              <li>{t("programme.method")}</li>
              <li>{t("programme.why1")}</li>
              <li>{t("programme.why2")}</li>
              <li>{t("programme.why3")}</li>
              <li>{t("programme.videoHint")}</li>
            </ul>
          </details>
        </section>

        {/* ── La colonne de droite : maintenant, la semaine, l'avancement. ── */}
        <aside className="min-w-0 space-y-4">
          <Card className="gap-3 p-4 py-4">
            <h2 className="font-display font-semibold">{t("programme.now")}</h2>
            {actuel ? (
              <div className={cn("rounded-md border-l-4 p-3", couleur(actuel.bloc.fachId).edge, couleur(actuel.bloc.fachId).soft)}>
                <div className="text-muted-foreground text-xs tabular-nums">
                  {actuel.etat === "en-cours" ? t("programme.nowRunning", { fin: finDuBloc(actuel.bloc.slot) }) : t("programme.nowNext", { debut: actuel.bloc.slot })}
                </div>
                <div className="mt-0.5 text-sm font-semibold">
                  <span className={couleur(actuel.bloc.fachId).ink}>{actuel.bloc.code}</span> · {titreBloc(actuel.bloc)}
                </div>
                <div className="text-muted-foreground text-xs">{nomDuType(actuel.bloc)}</div>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">{estAujourdhui ? t("programme.nowNone") : t("programme.nothingToday")}</p>
            )}
            <Button size="sm" variant="outline" className="self-start" onClick={versSemaine}>
              <CalendarDays className="size-4" /> {t("programme.seeWeek")}
            </Button>
          </Card>

          <Card className="gap-3 p-4 py-4">
            <h2 className="font-display font-semibold">{t("programme.myWeek")}</h2>
            <p className="text-muted-foreground text-xs">{t("programme.weekDone", { faits: faitsSemaine, prevus: cetteSemaine.length })}</p>
            <div className="grid grid-cols-7 gap-1.5">
              {joursSemaine.map((d) => {
                const j = parJour.get(d);
                const prevus = j?.blocs.length ?? 0;
                const fait = j?.blocs.filter((b) => done.has(b.id)).length ?? 0;
                return (
                  <div key={d} className="flex flex-col items-center gap-1">
                    <div className="bg-muted relative h-16 w-full overflow-hidden rounded" title={`${dateCourte(d)} · ${fait}/${prevus}`}>
                      <div className="bg-primary/20 absolute inset-x-0 bottom-0" style={{ height: `${(prevus / maxParJour) * 100}%` }} />
                      <div className="bg-primary absolute inset-x-0 bottom-0" style={{ height: `${(fait / maxParJour) * 100}%` }} />
                      {j?.exam ? <div className="bg-foreground absolute inset-x-0 top-0 h-1" /> : null}
                    </div>
                    <span className={cn("text-[11px] uppercase", d === aujourdhui ? "text-foreground font-bold" : "text-muted-foreground")}>{initiale(d)}</span>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="gap-3 p-4 py-4">
            <h2 className="font-display font-semibold">{t("programme.progress")}</h2>
            <Barre libelle={t("programme.overall")} valeur={`${avancementGlobal} %`} pourcent={avancementGlobal} />
            <Barre
              libelle={t("programme.thisWeek")}
              valeur={t("programme.hoursOf", { fait: duree(faitsSemaine * DUREE_BLOC_MIN), total: duree(cetteSemaine.length * DUREE_BLOC_MIN) })}
              pourcent={cetteSemaine.length ? (faitsSemaine / cetteSemaine.length) * 100 : 0}
            />
            <ul className="divide-border divide-y">
              {[...faecher]
                .sort((a, b) => (a.examDate < b.examDate ? -1 : 1))
                .map((f) => {
                  const prevus = (data.parFach as Record<string, number>)[f.id] ?? 0;
                  const faitsF = tous.filter((b) => b.fachId === f.id && done.has(b.id)).length;
                  const pct = prevus ? Math.round((faitsF / prevus) * 100) : 0;
                  const reste = diffDays(aujourdhui, f.examDate);
                  return (
                    <li key={f.id} className="py-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className={cn("size-2 shrink-0 rounded-full", couleur(f.id).bar)} />
                        <span className={cn("font-semibold", couleur(f.id).ink)}>{f.code}</span>
                        <span className="text-muted-foreground min-w-0 flex-1 truncate">{f.name}</span>
                        <span className="tabular-nums">{reste < 0 ? t("programme.past") : `J−${reste}`}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
                          <div className={cn("h-full rounded-full", couleur(f.id).bar)} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-muted-foreground w-9 text-right text-[11px] tabular-nums">{pct} %</span>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </Card>
        </aside>
      </div>

      {/* ── La semaine, en sept colonnes. ── */}
      <section id="programme-semaine" className="scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold">{t("programme.planning")}</h2>
            <p className="text-muted-foreground text-xs">{t("programme.weekOf", { debut: dateCourte(semaine), fin: dateCourte(addDays(semaine, 6)) })}</p>
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setSemaine(addDays(semaine, -7))} aria-label={t("programme.prevWeek")}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSemaine(lundi)}>
              {t("programme.today")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSemaine(addDays(semaine, 7))} aria-label={t("programme.nextWeek")}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
        <div className="-mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          <div className="grid min-w-[56rem] grid-cols-7 gap-2">
            {Array.from({ length: 7 }, (_, i) => addDays(semaine, i)).map((iso) => {
              const j = parJour.get(iso);
              const blocs = j?.blocs ?? [];
              return (
                <div key={iso} className={cn("bg-card flex flex-col gap-1.5 rounded-lg border p-2 shadow-sm", iso === aujourdhui && "border-t-primary border-t-4")}>
                  <div>
                    <div className={cn("text-sm font-semibold first-letter:uppercase", iso === aujourdhui && "text-primary")}>
                      {iso === aujourdhui ? t("programme.today") : dateCourte(iso)}
                    </div>
                    <div className="text-muted-foreground text-[11px]">
                      {blocs.length ? t("programme.ofWork", { h: duree(blocs.length * DUREE_BLOC_MIN) }) : j?.exam ? "" : t("programme.rest")}
                    </div>
                  </div>
                  {j?.exam ? (
                    <div className="bg-foreground text-background rounded px-1.5 py-1 text-[11px] font-medium">Klausur · {j.exam.code}</div>
                  ) : null}
                  {blocs.map((b) => (
                    <div key={b.id} className={cn("rounded border-l-2 bg-muted/40 px-1.5 py-1 text-[11px] leading-tight", couleur(b.fachId).edge, done.has(b.id) && "opacity-50")}>
                      <div className="tabular-nums">
                        <span className="text-muted-foreground">{b.slot}</span> <strong className={couleur(b.fachId).ink}>{b.code}</strong>
                      </div>
                      <div className={cn("text-muted-foreground", done.has(b.id) && "line-through")}>{nomDuType(b)}</div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── La charge qui reste, par matière. ── */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold">{t("programme.loadBySubject")}</h2>
        <Card className="gap-0 overflow-x-auto p-0 py-0">
          <div className="min-w-[34rem] text-sm">
            <div className="text-muted-foreground border-border grid grid-cols-[minmax(0,1.6fr)_4rem_minmax(0,1fr)_5rem_4.5rem] gap-3 border-b p-3 text-xs font-medium">
              <span>{t("programme.colSubject")}</span>
              <span className="text-right">{t("programme.colBlocks")}</span>
              <span />
              <span className="text-right">{t("programme.colHours")}</span>
              <span className="text-right">Klausur</span>
            </div>
            <ul className="divide-border divide-y">
              {charge.lignes.map((l) => {
                const max = Math.max(1, charge.lignes[0]?.blocs ?? 1);
                const reste = diffDays(aujourdhui, l.examDate);
                return (
                  <li key={l.id} className="grid grid-cols-[minmax(0,1.6fr)_4rem_minmax(0,1fr)_5rem_4.5rem] items-center gap-3 p-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={cn("size-2 shrink-0 rounded-full", couleur(l.id).bar)} />
                      <strong className={cn("text-xs", couleur(l.id).ink)}>{l.code}</strong>
                      <span className="text-muted-foreground truncate text-xs">{l.name}</span>
                    </span>
                    <span className="text-right tabular-nums">{l.blocs}</span>
                    <span className="bg-muted block h-1.5 overflow-hidden rounded-full">
                      <span className={cn("block h-full rounded-full", couleur(l.id).bar)} style={{ width: `${(l.blocs / max) * 100}%` }} />
                    </span>
                    <span className="text-right tabular-nums">{duree(l.minutes)}</span>
                    <span className="text-muted-foreground text-right tabular-nums">{reste < 0 ? t("programme.past") : `J−${reste}`}</span>
                  </li>
                );
              })}
            </ul>
            <div className="border-border grid grid-cols-[minmax(0,1.6fr)_4rem_minmax(0,1fr)_5rem_4.5rem] gap-3 border-t p-3 font-semibold">
              <span>{t("programme.total")}</span>
              <span className="text-right tabular-nums">{charge.total.blocs}</span>
              <span />
              <span className="text-right tabular-nums">{duree(charge.total.minutes)}</span>
              <span />
            </div>
          </div>
        </Card>
      </section>

      {/* ── La charge qui reste, par semaine. ── */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-semibold">{t("programme.loadByWeek")}</h2>
          <p className="text-muted-foreground text-xs">{t("programme.loadByWeekLede")}</p>
        </div>
        <Card className="divide-border gap-0 divide-y p-0 py-0">
          {semaines.length === 0 ? <div className="text-muted-foreground p-4 text-sm">{t("programme.noSubjects")}</div> : null}
          {semaines.map((s) => {
            const plein = Math.max(1, ...semaines.map((x) => x.minutes));
            return (
              <div key={s.lundi} className="space-y-2 p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <strong>{t("programme.weekStarting", { date: dateLongue(s.lundi, false) })}</strong>
                  <span className="text-muted-foreground text-xs">
                    <strong className="text-foreground tabular-nums">{heuresDecimales(s.minutes)}</strong> {t("programme.ofWorkSuffix")}
                  </span>
                </div>
                <div className="bg-muted flex h-2 overflow-hidden rounded-full" style={{ width: `${Math.max(8, (s.minutes / plein) * 100)}%` }}>
                  {s.parFach.map((p) => (
                    <div key={p.fachId || "bilan"} className={couleur(p.fachId).bar} style={{ width: `${(p.minutes / Math.max(1, s.minutes)) * 100}%` }} />
                  ))}
                </div>
                {s.parFach.length ? (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                    {s.parFach.map((p) => (
                      <span key={p.fachId || "bilan"} className="inline-flex items-center gap-1">
                        <span className={cn("size-2 rounded-full", couleur(p.fachId).bar)} />
                        <strong className={couleur(p.fachId).ink}>{p.fachId ? p.code : t("programme.kind.bilan")}</strong>
                        <span className="text-muted-foreground tabular-nums">{heuresDecimales(p.minutes)}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
                {s.exams.length ? (
                  <div className="bg-muted/60 rounded-md p-2.5 text-xs">
                    <div className="mb-0.5 font-semibold">{s.exams.length > 1 ? "Klausuren" : "Klausur"}</div>
                    {s.exams.map((e) => (
                      <div key={e.id}>
                        {dateCourte(e.examDate)} : <strong className={couleur(e.id).ink}>{e.code}</strong> <span className="text-muted-foreground">{e.name}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </Card>
      </section>

      {/* ── Le calendrier du téléphone. ── */}
      <ExportCalendrier
        t={t}
        aujourdhui={aujourdhui}
        dateCourte={dateCourte}
        fabrique={(periode, avecBlocs, rappels) =>
          programmeIcs({
            faecher,
            jours,
            aujourdhui,
            periode,
            avecBlocs,
            rappels,
            titreBloc: (b) => {
              const bloc = b as Bloc;
              return bloc.kind === "bilan" ? t("programme.kind.bilan") : `${bloc.code} · ${bloc.title} — ${nomDuType(bloc)}`;
            },
            titreKlausur: (f) => `Klausur ${f.code} — ${f.name}`,
            stamp: new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""),
          })
        }
      />

      {/* ── Les matières : la saisie. ── */}
      <section id="programme-modifier" className="scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">{t("programme.subjects")}</h2>
          <Button size="sm" variant="outline" onClick={() => setEdite("nouveau")}>
            <Plus className="size-4" /> {t("programme.addSubject")}
          </Button>
        </div>

        {edite ? (
          <FormulaireFach
            fach={edite === "nouveau" ? null : edite}
            enCours={saveFach.isPending}
            onCancel={() => setEdite(null)}
            onSave={(v) => saveFach.mutate(v, { onSuccess: () => setEdite(null) })}
            t={t}
          />
        ) : null}

        {edite ? null : <ProgrammeSuggestion existing />}

        <Card className="divide-border gap-0 divide-y p-0 py-0">
          {faecher.length === 0 ? (
            <div className="text-muted-foreground p-4 text-sm">{t("programme.noSubjects")}</div>
          ) : (
            [...faecher]
              .sort((a, b) => (a.examDate < b.examDate ? -1 : 1))
              .map((f) => {
                const reste = diffDays(aujourdhui, f.examDate);
                return (
                  <div key={f.id} className="flex flex-wrap items-center gap-3 p-4">
                    <span className={cn("rounded px-2 py-0.5 font-mono text-xs", couleur(f.id).soft, couleur(f.id).ink)}>{f.code}</span>
                    <div className="min-w-0 flex-1 basis-40">
                      <div className="truncate text-sm font-medium">{f.name}</div>
                      <div className="text-muted-foreground text-xs tabular-nums">
                        {dateCourte(f.examDate)} · {reste < 0 ? t("programme.past") : t("programme.inDays", { n: reste })} · {t("programme.chapters", { n: f.chapters.length })}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEdite(f)}>
                        {t("programme.edit")}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={removeFach.isPending} onClick={() => window.confirm(t("programme.deleteConfirm", { name: f.name })) && removeFach.mutate({ id: f.id })} aria-label={t("programme.delete")}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })
          )}
        </Card>

        <Card className="gap-4 p-4 py-4">
          <h3 className="text-sm font-semibold">{t("programme.settings")}</h3>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <label className="block text-sm">
              {t("programme.startLabel")}
              <input
                type="date"
                key={data.programme.startDate}
                defaultValue={data.programme.startDate}
                onBlur={(e) => e.target.value && e.target.value !== data.programme?.startDate && regler({ startDate: e.target.value })}
                className="border-border bg-background mt-1.5 block h-11 rounded-lg border px-3"
              />
            </label>
            <fieldset className="text-sm">
              <legend className="mb-1.5">{t("suggest.perDay")}</legend>
              <span className="flex gap-2">
                {[1, 2, 3].map((n) => (
                  <Button key={n} variant="outline" aria-pressed={data.programme?.blocksPerDay === n} disabled={setup.isPending} onClick={() => regler({ blocksPerDay: n })} className={cn("h-11 rounded-xl", data.programme?.blocksPerDay === n && "border-[#EAB308] bg-[#EAB308]/20 font-semibold dark:border-[#EAB308] dark:bg-[#EAB308]/25")}>
                    {duree(n * DUREE_BLOC_MIN)}
                  </Button>
                ))}
              </span>
            </fieldset>
          </div>
          <div className="border-t pt-4">
            <Button variant="outline" disabled={removeAll.isPending} onClick={() => window.confirm(t("programme.removeAllConfirm")) && removeAll.mutate({})} className="text-destructive h-11 rounded-xl">
              <Trash2 className="size-4" /> {t("programme.removeAll")}
            </Button>
            <p className="text-muted-foreground mt-2 text-xs">{t("programme.removeAllHint")}</p>
          </div>
          {setup.isError || removeAll.isError || removeFach.isError ? <p role="alert" className="text-destructive text-sm">{t("programme.changeError")}</p> : null}
        </Card>
      </section>
    </div>
  );
}

/* ── Une barre d'avancement avec son libellé ───────────────────────────── */

function Barre({ libelle, valeur, pourcent }: { libelle: string; valeur: string; pourcent: number }) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span>{libelle}</span>
        <span className="font-semibold tabular-nums">{valeur}</span>
      </div>
      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
        <div className="bg-primary h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, pourcent))}%` }} />
      </div>
    </div>
  );
}

/* ── Une ligne du plan de vol ──────────────────────────────────────────── */

function LigneBloc({
  bloc,
  couleur,
  coche,
  enCours,
  titre,
  type,
  partie,
  onToggle,
  onChat,
  t,
}: {
  bloc: Bloc;
  couleur: Couleur;
  coche: boolean;
  enCours: boolean;
  titre: string;
  type: string;
  partie: string;
  onToggle: () => void;
  onChat: () => void;
  t: T;
}) {
  return (
    <div className={cn("bg-card flex items-center gap-3 rounded-lg border border-l-4 p-3 shadow-sm", couleur.edge, enCours && "ring-primary/40 ring-2", coche && "opacity-60")}>
      <div className="w-12 shrink-0 font-mono tabular-nums">
        <div className="text-sm font-semibold">{bloc.slot || "—"}</div>
        <div className="text-muted-foreground text-xs">{finDuBloc(bloc.slot)}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm">
          <strong className={couleur.ink}>{bloc.code}</strong>
          {partie ? <span className="text-muted-foreground ml-1.5 font-mono text-xs">{partie}</span> : null}
        </div>
        <div className={cn("text-sm", coche && "line-through")}>
          {type}
          {bloc.kind === "bilan" ? null : <span className="text-muted-foreground"> — {titre}</span>}
        </div>
        {bloc.kind === "bilan" ? null : (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={onChat}>
              {t("programme.practise")}
            </Button>
            {/* Les cartes se fabriquent a partir d'un DOCUMENT (routes/flashcards.ts),
                pas d'un chapitre : on mene a l'ecran, on ne promet pas un paquet
                deja fait pour ce bloc. */}
            <Link href="/flashcards" className="text-muted-foreground hover:text-foreground text-xs underline-offset-2 hover:underline">
              {t("programme.cards")}
            </Link>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={coche}
        aria-label={coche ? t("programme.undo") : t("programme.markDone")}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition",
          coche ? "bg-primary border-primary text-primary-foreground" : "border-border text-muted-foreground/40 hover:border-primary hover:text-primary",
        )}
      >
        <Check className="size-4" />
      </button>
    </div>
  );
}

/* ── L'export vers le calendrier du téléphone ──────────────────────────── */

function ExportCalendrier({
  t,
  aujourdhui,
  dateCourte,
  fabrique,
}: {
  t: T;
  aujourdhui: string;
  dateCourte: (iso: string) => string;
  fabrique: (periode: number, avecBlocs: boolean, rappels: boolean) => string;
}) {
  const [periode, setPeriode] = useState(7);
  const [avecBlocs, setAvecBlocs] = useState(true);
  const [rappels, setRappels] = useState(true);

  const telecharger = () => {
    const blob = new Blob([fabrique(periode, avecBlocs, rappels)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tred-klausurplan-${aujourdhui}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const choix = (actif: boolean) =>
    cn("flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition", actif ? "border-primary bg-primary/10" : "border-border hover:bg-muted");

  return (
    <section className="space-y-3">
      <h2 className="font-display text-lg font-semibold">{t("programme.phoneCalendar")}</h2>
      <Card className="gap-4 p-4 py-4">
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold">{t("programme.period")}</legend>
          <div className="flex flex-wrap gap-2">
            {[7, 14, 30].map((n) => (
              <label key={n} className={choix(periode === n)}>
                <input type="radio" name="ics-periode" className="accent-primary" checked={periode === n} onChange={() => setPeriode(n)} />
                {t("programme.daysN", { n })}
              </label>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">
            {t("programme.periodRange", { debut: dateCourte(aujourdhui), fin: dateCourte(addDays(aujourdhui, periode - 1)) })}
          </p>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold">{t("programme.content")}</legend>
          <div className="flex flex-wrap gap-2">
            <label className={choix(!avecBlocs)}>
              <input type="radio" name="ics-contenu" className="accent-primary" checked={!avecBlocs} onChange={() => setAvecBlocs(false)} />
              {t("programme.examsOnly")}
            </label>
            <label className={choix(avecBlocs)}>
              <input type="radio" name="ics-contenu" className="accent-primary" checked={avecBlocs} onChange={() => setAvecBlocs(true)} />
              {t("programme.examsAndBlocks")}
            </label>
          </div>
          <p className="text-muted-foreground text-xs">{t("programme.periodHint")}</p>
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-primary size-4" checked={rappels} onChange={(e) => setRappels(e.target.checked)} />
          {t("programme.reminders")}
        </label>
        <Button className="self-start" onClick={telecharger}>
          <Download className="size-4" /> {t("programme.download")}
        </Button>
        <div className="text-muted-foreground space-y-1 text-xs">
          <p>{t("programme.icsHelp")}</p>
          <p>{t("programme.icsUpdate")}</p>
          <p>{t("programme.icsAllDay")}</p>
        </div>
      </Card>
    </section>
  );
}

/* ── Le formulaire d'une matière ───────────────────────────────────────── */

type Saisie = { id?: string; subjectId: string | null; code: string; name: string; examDate: string; chapters: { title: string; blocks: number }[] };

function FormulaireFach({ fach, enCours, onCancel, onSave, t }: { fach: Fach | null; enCours: boolean; onCancel: () => void; onSave: (v: Saisie) => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  const [code, setCode] = useState(fach?.code ?? "");
  const [name, setName] = useState(fach?.name ?? "");
  const [examDate, setExamDate] = useState(fach?.examDate ?? "");
  /**
   * Les chapitres se saisissent en TEXTE, une ligne chacun, « titre | blocs ».
   *
   * Un tableau de champs pour trente chapitres est une corvée ; une zone de
   * texte se colle depuis le sommaire du polycopié en une fois. Le nombre de
   * blocs est facultatif — sans lui, un chapitre vaut deux blocs.
   */
  const [texte, setTexte] = useState(() => (fach?.chapters ?? []).map((c) => `${c.title} | ${c.blocks}`).join("\n"));

  const chapitres = useMemo(
    () =>
      texte
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const i = l.lastIndexOf("|");
          const titre = (i > 0 ? l.slice(0, i) : l).trim();
          const n = i > 0 ? Number.parseInt(l.slice(i + 1).trim(), 10) : NaN;
          return { title: titre.slice(0, 160), blocks: Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 2 };
        })
        .filter((c) => c.title.length > 0)
        .slice(0, 60),
    [texte],
  );

  const pret = code.trim().length > 0 && name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(examDate);

  return (
    <Card className="space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-medium">
          {t("programme.code")}
          <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} placeholder="TM3" className="border-border bg-background mt-1.5 block w-full rounded-md border px-3 py-2 text-sm" />
        </label>
        <label className="block text-sm font-medium sm:col-span-2">
          {t("programme.name")}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="border-border bg-background mt-1.5 block w-full rounded-md border px-3 py-2 text-sm" />
        </label>
      </div>
      <label className="block text-sm font-medium">
        {t("programme.examDate")}
        <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="border-border bg-background mt-1.5 block w-full rounded-md border px-3 py-2 text-sm" />
      </label>
      <label className="block text-sm font-medium">
        {t("programme.chaptersLabel")}
        <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={8} spellCheck={false} className="border-border bg-background mt-1.5 block w-full rounded-md border px-3 py-2 font-mono text-xs" />
      </label>
      <p className="text-muted-foreground text-xs">{t("programme.chaptersHint", { n: chapitres.length })}</p>
      <div className="flex gap-2">
        <Button disabled={!pret || enCours} onClick={() => onSave({ id: fach?.id, subjectId: fach?.subjectId ?? null, code: code.trim(), name: name.trim(), examDate, chapters: chapitres })}>
          {t("common.save")}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          <X className="size-4" /> {t("common.cancel")}
        </Button>
      </div>
    </Card>
  );
}
