import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { CalendarDays, Check, Plus, Trash2, X } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";
import {
  programmeMineKey,
  programmeMineOptions,
  programmeRemoveFachOptions,
  programmeSaveFachOptions,
  programmeSetupOptions,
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
 * Elle répond à une question précise : « j'ai quatre examens, je ne sais pas
 * par où commencer. » La réponse n'est pas une liste de conseils, c'est
 * UN bloc à faire maintenant.
 *
 * ── L'ordre de la page ───────────────────────────────────────────────────
 *
 * Le prochain examen et l'avancement, puis AUJOURD'HUI, puis les matières,
 * puis la semaine. Aujourd'hui vient avant la semaine parce que c'est la
 * seule section sur laquelle on agit dans l'heure ; la semaine rassure, elle
 * ne fait pas travailler.
 *
 * ── Le bouton d'un bloc ──────────────────────────────────────────────────
 *
 * Il POSE la question dans le champ du chat, il ne l'envoie pas — même
 * contrat que « Den Tutor fragen » de l'Explorateur (`tred.askDraft`) :
 * c'est l'étudiant qui décide de dépenser une question.
 */

const JOURS = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"] as const;

const aujourdhuiIso = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const addDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const diffDays = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);

const lundiDe = (iso: string): string => {
  const w = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((w + 6) % 7));
};

const courte = (iso: string): string => `${Number(iso.slice(8))}.${iso.slice(5, 7)}.`;

/** Une couleur par matière, stable : la position dans la liste, pas un hachage du nom. */
const TEINTES = ["bg-sky-500/15 text-sky-700 dark:text-sky-300", "bg-amber-500/15 text-amber-700 dark:text-amber-300", "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", "bg-violet-500/15 text-violet-700 dark:text-violet-300", "bg-rose-500/15 text-rose-700 dark:text-rose-300", "bg-teal-500/15 text-teal-700 dark:text-teal-300"];

type Bloc = { id: string; date: string; slot: string; fachId: string; code: string; kind: string; title: string; part: string; hint: string };
type Jour = { date: string; exam: { fachId: string; code: string; name: string } | null; blocs: Bloc[]; repos: boolean };
type Fach = { id: string; subjectId: string | null; code: string; name: string; examDate: string; chapters: { title: string; blocks: number }[] };

export default function ProgrammePage() {
  const { t } = useT();
  const qc = useQueryClient();
  const [, navigate] = useLocation();
  const { data, isLoading } = useQuery(programmeMineOptions());

  const rafraichir = () => void qc.invalidateQueries({ queryKey: programmeMineKey() });
  const setup = useMutation({ ...programmeSetupOptions(), onSuccess: rafraichir });
  const saveFach = useMutation({ ...programmeSaveFachOptions(), onSuccess: rafraichir });
  const removeFach = useMutation({ ...programmeRemoveFachOptions(), onSuccess: rafraichir });
  const toggle = useMutation({ ...programmeToggleOptions(), onSuccess: rafraichir });

  const aujourdhui = aujourdhuiIso();
  const [semaine, setSemaine] = useState(() => lundiDe(aujourdhuiIso()));
  const [edite, setEdite] = useState<Fach | "nouveau" | null>(null);

  const jours: Jour[] = (data?.jours as Jour[] | undefined) ?? [];
  const faecher: Fach[] = (data?.faecher as Fach[] | undefined) ?? [];
  const done = useMemo(() => new Set<string>(data?.done ?? []), [data?.done]);
  const parJour = useMemo(() => new Map(jours.map((j) => [j.date, j])), [jours]);
  const teinteDe = useMemo(() => new Map(faecher.map((f, i) => [f.id, TEINTES[i % TEINTES.length]!])), [faecher]);

  /* ── Le bandeau ────────────────────────────────────────────────────── */
  const prochain = useMemo(() => [...faecher].filter((f) => f.examDate >= aujourdhui).sort((a, b) => (a.examDate < b.examDate ? -1 : 1))[0] ?? null, [faecher, aujourdhui]);
  const tous = useMemo(() => jours.flatMap((j) => j.blocs), [jours]);
  const faits = tous.filter((b) => done.has(b.id)).length;
  const lundi = lundiDe(aujourdhui);
  const cetteSemaine = tous.filter((b) => lundiDe(b.date) === lundi);
  const faitsSemaine = cetteSemaine.filter((b) => done.has(b.id)).length;

  /* ── Aujourd'hui, ou le prochain jour travaillé ────────────────────── */
  const jourAffiche = useMemo(() => {
    const ce = parJour.get(aujourdhui);
    if (ce && (ce.blocs.length > 0 || ce.exam)) return ce;
    return jours.find((j) => j.date > aujourdhui && (j.blocs.length > 0 || j.exam)) ?? null;
  }, [parJour, jours, aujourdhui]);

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

  if (isLoading) {
    return <div className="text-muted-foreground mx-auto w-full max-w-3xl p-6 text-sm">{t("common.loading")}</div>;
  }

  /* ── Rien encore : on demande le strict nécessaire ─────────────────── */
  if (!data?.programme) {
    return (
      <div className="mx-auto min-h-screen w-full max-w-3xl space-y-6 p-6 md:p-8">
        <h1 className="font-display text-2xl font-bold tracking-tight">{t("programme.title")}</h1>
        <p className="text-muted-foreground max-w-prose text-sm">{t("programme.emptyLede")}</p>
        <Card className="space-y-4 p-5">
          <label className="block text-sm font-medium">
            {t("programme.startLabel")}
            <input
              type="date"
              defaultValue={aujourdhui}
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
    );
  }

  const slots = data.programme.slots ?? [];

  return (
    <div className="mx-auto min-h-screen w-full max-w-3xl space-y-8 p-6 md:p-8">
      <header className="space-y-1.5">
        <h1 className="font-display text-2xl font-bold tracking-tight">{t("programme.title")}</h1>
        <p className="text-muted-foreground max-w-prose text-sm">{t("programme.lede")}</p>
      </header>

      {/* Le bandeau : où j'en suis, en trois nombres. */}
      <div className="border-border grid grid-cols-1 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
        <div className="bg-card p-4">
          <div className="text-muted-foreground text-xs">{t("programme.nextExam")}</div>
          <div className="font-display text-2xl font-semibold tabular-nums">
            {prochain ? (diffDays(aujourdhui, prochain.examDate) === 0 ? t("programme.today") : `J−${diffDays(aujourdhui, prochain.examDate)}`) : "—"}
          </div>
          <div className="text-muted-foreground text-xs">{prochain ? `${prochain.code} · ${courte(prochain.examDate)}` : t("programme.noExam")}</div>
        </div>
        <div className="bg-card p-4">
          <div className="text-muted-foreground text-xs">{t("programme.thisWeek")}</div>
          <div className="font-display text-2xl font-semibold tabular-nums">{faitsSemaine} / {cetteSemaine.length}</div>
          <div className="text-muted-foreground text-xs">{t("programme.blocksDone")}</div>
        </div>
        <div className="bg-card p-4">
          <div className="text-muted-foreground text-xs">{t("programme.sinceStart")}</div>
          <div className="font-display text-2xl font-semibold tabular-nums">{faits} / {tous.length}</div>
          <div className="text-muted-foreground text-xs">{t("programme.hoursDone", { n: Math.round(faits * 2.25) })}</div>
        </div>
      </div>

      {/* Aujourd'hui : la seule section sur laquelle on agit dans l'heure. */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">{jourAffiche?.date === aujourdhui ? t("programme.today") : t("programme.nextWorkday")}</h2>
          <span className="text-muted-foreground text-xs tabular-nums">{jourAffiche ? courte(jourAffiche.date) : ""}</span>
        </div>
        <Card className="divide-border divide-y p-0">
          {!jourAffiche || (jourAffiche.blocs.length === 0 && !jourAffiche.exam) ? (
            <div className="text-muted-foreground p-4 text-sm">{t("programme.nothingToday")}</div>
          ) : jourAffiche.exam ? (
            <div className="flex flex-wrap items-center gap-2 p-4">
              <span className="bg-foreground text-background rounded px-2 py-0.5 text-xs font-medium tracking-wide uppercase">Klausur</span>
              <strong className="text-sm">{jourAffiche.exam.code}</strong>
              <span className="text-muted-foreground text-sm">{jourAffiche.exam.name}</span>
            </div>
          ) : (
            jourAffiche.blocs.map((b, i) => (
              <LigneBloc
                key={b.id}
                bloc={b}
                slot={slots[i] ?? b.slot}
                teinte={teinteDe.get(b.fachId) ?? TEINTES[0]!}
                coche={done.has(b.id)}
                onToggle={() => toggle.mutate({ blockId: b.id, done: !done.has(b.id) })}
                onChat={() => ouvrirChat(b)}
                t={t}
              />
            ))
          )}
        </Card>
        <p className="text-muted-foreground text-xs">{t("programme.method")}</p>
        <p className="text-muted-foreground text-xs">{t("programme.videoHint")}</p>
      </section>

      {/* Les matières : la saisie, et l'avancement par matière. */}
      <section className="space-y-3">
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

        <Card className="divide-border divide-y p-0">
          {faecher.length === 0 ? (
            <div className="text-muted-foreground p-4 text-sm">{t("programme.noSubjects")}</div>
          ) : (
            [...faecher]
              .sort((a, b) => (a.examDate < b.examDate ? -1 : 1))
              .map((f) => {
                const prevus = (data.parFach as Record<string, number>)[f.id] ?? 0;
                const faitsF = tous.filter((b) => b.fachId === f.id && done.has(b.id)).length;
                const reste = diffDays(aujourdhui, f.examDate);
                return (
                  <div key={f.id} className="flex flex-wrap items-center gap-3 p-4">
                    <span className={cn("rounded px-2 py-0.5 font-mono text-xs", teinteDe.get(f.id))}>{f.code}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{f.name}</div>
                      <div className="text-muted-foreground text-xs tabular-nums">
                        {courte(f.examDate)} · {reste < 0 ? t("programme.past") : t("programme.inDays", { n: reste })} · {t("programme.chapters", { n: f.chapters.length })}
                      </div>
                    </div>
                    <div className="w-28 shrink-0">
                      <div className="text-muted-foreground mb-1 text-right text-xs tabular-nums">{faitsF} / {prevus}</div>
                      <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                        <div className="bg-primary h-full rounded-full" style={{ width: `${prevus ? Math.round((faitsF / prevus) * 100) : 0}%` }} />
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEdite(f)}>{t("programme.edit")}</Button>
                      <Button size="sm" variant="ghost" onClick={() => removeFach.mutate({ id: f.id })} aria-label={t("programme.delete")}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })
          )}
        </Card>
      </section>

      {/* La semaine : elle rassure, elle ne fait pas travailler. */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">
            {t("programme.weekOf", { debut: courte(semaine), fin: courte(addDays(semaine, 6)) })}
          </h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setSemaine(addDays(semaine, -7))}>←</Button>
            <Button size="sm" variant="outline" onClick={() => setSemaine(lundiDe(aujourdhui))}><CalendarDays className="size-4" /></Button>
            <Button size="sm" variant="outline" onClick={() => setSemaine(addDays(semaine, 7))}>→</Button>
          </div>
        </div>
        <Card className="divide-border divide-y p-0">
          {Array.from({ length: 7 }, (_, i) => addDays(semaine, i)).map((iso) => {
            const j = parJour.get(iso);
            return (
              <div key={iso} className={cn("grid grid-cols-1 gap-1 p-3 sm:grid-cols-[110px_minmax(0,1fr)]", iso === aujourdhui && "bg-muted/40")}>
                <div className="flex items-baseline gap-2 sm:flex-col sm:gap-0">
                  <span className={cn("text-sm font-medium capitalize", iso === aujourdhui && "text-primary")}>{t(`programme.${JOURS[new Date(`${iso}T00:00:00Z`).getUTCDay()]}`)}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">{courte(iso)}</span>
                </div>
                <div className="min-w-0 space-y-1">
                  {j?.exam ? <div className="text-sm font-medium">Klausur · {j.exam.code}</div> : null}
                  {!j || j.blocs.length === 0 ? (
                    <div className="text-muted-foreground text-sm">{j?.exam ? "" : t("programme.rest")}</div>
                  ) : (
                    j.blocs.map((b) => (
                      <div key={b.id} className="flex items-center gap-2 text-sm">
                        <span className={cn("rounded px-1.5 py-0.5 font-mono text-[11px]", teinteDe.get(b.fachId) ?? "bg-muted")}>{b.code}</span>
                        <span className={cn("truncate", done.has(b.id) && "text-muted-foreground line-through")}>{b.title}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      </section>
    </div>
  );
}

/* ── Une ligne de bloc ─────────────────────────────────────────────────── */

function LigneBloc({ bloc, slot, teinte, coche, onToggle, onChat, t }: { bloc: Bloc; slot: string; teinte: string; coche: boolean; onToggle: () => void; onChat: () => void; t: (k: string, v?: Record<string, string | number>) => string }) {
  return (
    <div className="flex items-start gap-3 p-4">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={coche}
        aria-label={coche ? t("programme.undo") : t("programme.markDone")}
        className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition", coche ? "bg-primary border-primary text-primary-foreground" : "border-border")}
      >
        {coche ? <Check className="size-3.5" /> : null}
      </button>
      <span className={cn("shrink-0 rounded px-2 py-0.5 font-mono text-xs", teinte)}>{bloc.code}</span>
      <div className="min-w-0 flex-1">
        <div className={cn("text-sm font-medium", coche && "text-muted-foreground")}>
          {bloc.title}
          {bloc.part ? <span className="text-muted-foreground ml-1.5 font-mono text-xs">{bloc.part}</span> : null}
        </div>
        <div className="text-muted-foreground text-xs">
          {slot ? <span className="font-mono">{slot} · </span> : null}
          {bloc.hint}
        </div>
      </div>
      {bloc.kind === "bilan" ? null : (
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Button size="sm" variant="outline" onClick={onChat}>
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
          <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} placeholder="TM3" className="border-border bg-background mt-1.5 block w-full rounded-md border px-3 py-2 text-sm" />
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
