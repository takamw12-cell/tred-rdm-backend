import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, PartyPopper, RotateCcw, Search, Sparkles, Trash2 } from "lucide-react";
import { useLocation, useSearch } from "wouter";
import { PageContainer, PageHeader } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/markdown-content";
import { HandNoteButton } from "@/components/handnote/hand-note-button";
import { orpc } from "@/lib/api";
import { documentsListOptions } from "@/queries/documents";
import { useFeatures } from "@/queries/features";
import { useGenerateFlashcards } from "@/lib/flashcards-api";
import { splitSubjectName, subjectTone } from "@/lib/subject-colors";
import { track } from "@/lib/analytics";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * /flashcards — les cartes, comme dans l'app de révision 9/9 du fondateur
 * (demande du 26 déc. 2026) :
 *
 *   — un filtre par matière, avec le nombre de cartes à réviser ;
 *   — la question en haut, « Afficher la réponse », la réponse dessous ;
 *   — quatre notes, avec le moment où la carte revient écrit sur le bouton ;
 *   — « Toutes les cartes » : par matière, avec une recherche.
 *
 * Clavier : Espace affiche la réponse, 1 à 4 notent la carte.
 *
 * Une séance fait VINGT cartes : 532 cartes d'un coup ne donnent pas envie de
 * commencer. À la fin, un bouton prend les vingt suivantes.
 *
 * `?fach=<id>` ouvre la page sur une matière.
 */

const SESSION = 20;
const NONE = "none";
type Grade = 1 | 2 | 3 | 4;
const GRADES: Grade[] = [1, 2, 3, 4];
type Deck = { key: string; name: string; color: string; total: number; due: number };

type CardRow = {
  id: string;
  deck: string;
  front: string;
  back: string;
  topic: string;
  sourceLabel: string;
  reviews: number;
  nextReviewDate: Date | string;
  preview: Record<Grade, number>;
};

export default function FlashcardsPage() {
  const { t } = useT();
  const features = useFeatures();
  const params = new URLSearchParams(useSearch());
  const [, navigate] = useLocation();
  const summary = useQuery(orpc.flashcards.summary.queryOptions());
  const available = summary.data?.available ?? false;
  const { data: decks = [], isLoading } = useQuery({ ...orpc.flashcards.decks.queryOptions(), enabled: available });

  const asked = params.get("fach");
  const deck = decks.find((d) => d.key === asked)?.key ?? null;
  const showAll = params.get("vue") === "alle";
  const go = (next: { fach?: string | null; all?: boolean }) => {
    const q = new URLSearchParams();
    const fach = next.fach === undefined ? deck : next.fach;
    if (fach) q.set("fach", fach);
    if (next.all ?? showAll) q.set("vue", "alle");
    const str = q.toString();
    navigate(str ? `/flashcards?${str}` : "/flashcards", { replace: true });
  };

  const total = decks.reduce((n, d) => n + d.total, 0);
  const due = decks.reduce((n, d) => n + d.due, 0);

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title={t("nav.cards")} subtitle={t("flashcards.subtitle")} />

      {summary.data && !available ? (
        <Card className="p-5 text-sm">{t("flashcards.errUnavailable")}</Card>
      ) : isLoading || !summary.data ? (
        <p className="text-muted-foreground flex items-center justify-center gap-2 py-16 text-sm">
          <Loader2 className="size-4 animate-spin" /> {t("common.loading")}
        </p>
      ) : total === 0 ? (
        <>
          <Card className="mb-6 border-dashed">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Sparkles className="text-signature size-6" />
              <p className="font-display text-base font-semibold">{t("flashcards.emptyTitle")}</p>
              <p className="text-muted-foreground max-w-md text-sm">{t("flashcards.emptyHint")}</p>
            </CardContent>
          </Card>
          {features.flashcards && <GeneratePanel />}
        </>
      ) : (
        <div className="space-y-4">
          <fieldset className="bg-card inline-flex rounded-xl border p-1" aria-label={t("nav.cards")}>
            <Tab active={!showAll} onClick={() => go({ all: false })}>
              {t("flashcards.tabReview")} <Count n={due} />
            </Tab>
            <Tab active={showAll} onClick={() => go({ all: true })}>
              {t("flashcards.tabAll")} <Count n={total} />
            </Tab>
          </fieldset>

          <DeckChips decks={decks} active={showAll ? (deck ?? decks[0]!.key) : deck} count={showAll ? "total" : "due"} onPick={(key) => go({ fach: key })} />

          {/* `key` : changer de matière commence une nouvelle séance. */}
          {showAll ? <AllCards key={deck ?? "all"} decks={decks} deck={deck ?? decks[0]!.key} /> : <Session key={deck ?? "all"} decks={decks} deck={deck} onAll={() => go({ all: true })} />}

          {features.flashcards && <GeneratePanel />}
        </div>
      )}
    </PageContainer>
  );
}

const Count = ({ n }: { n: number }) => <span className="tabular-nums opacity-75">{n}</span>;

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold transition-colors", active ? "bg-[#EAB308] text-[#0F172A]" : "text-muted-foreground hover:text-foreground")}
    >
      {children}
    </button>
  );
}

function DeckChips({ decks, active, count, onPick }: { decks: Deck[]; active: string | null; count: "due" | "total"; onPick: (key: string | null) => void }) {
  const { t } = useT();
  const sum = decks.reduce((n, d) => n + d[count], 0);
  const chip = (key: string | null, label: ReactNode, n: number, title: string) => (
    <button
      key={key ?? "all"}
      type="button"
      aria-pressed={active === key}
      title={title}
      onClick={() => onPick(key)}
      className={cn(
        "inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
        active === key ? "text-foreground border-[#EAB308] bg-[#FEF3C7] font-semibold dark:bg-[#EAB308]/25" : "bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {label} <Count n={n} />
    </button>
  );
  return (
    <fieldset aria-label={t("flashcards.filter")} className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {count === "due" && chip(null, t("flashcards.allSubjects"), sum, t("flashcards.allSubjects"))}
      {decks.map((d) => {
        const name = d.key === NONE ? t("flashcards.noSubject") : splitSubjectName(d.name).code;
        return chip(
          d.key,
          <>
            <span aria-hidden className={cn("size-2.5 rounded-full", subjectTone(d.color).dot)} />
            <span className="max-w-40 truncate">{name}</span>
          </>,
          d[count],
          d.name || name,
        );
      })}
    </fieldset>
  );
}

function Session({ decks, deck, onAll }: { decks: Deck[]; deck: string | null; onAll: () => void }) {
  const { t } = useT();
  const qc = useQueryClient();
  const [round, setRound] = useState(0);
  // Figée pour la séance : une carte notée ne revient pas pendant qu'on révise.
  // `gcTime: 0` : revenir sur la page relit les cartes au lieu d'une vieille file vide.
  const { data } = useQuery({
    ...orpc.flashcards.due.queryOptions({ input: { limit: SESSION, ...(deck ? { deck } : {}) } }),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnMount: "always",
  });
  const [queue, setQueue] = useState<CardRow[] | null>(null);
  const [pos, setPos] = useState(0);
  const [shown, setShown] = useState(false);
  const [tally, setTally] = useState({ knew: 0, forgot: 0 });

  useEffect(() => {
    if (queue === null && data) setQueue(data as CardRow[]);
  }, [data, queue]);

  const review = useMutation({
    ...orpc.flashcards.review.mutationOptions(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: orpc.flashcards.summary.key() });
      void qc.invalidateQueries({ queryKey: orpc.flashcards.decks.key() });
    },
  });

  const current = queue?.[pos] ?? null;
  const answer = useCallback(
    (grade: Grade) => {
      if (!current || !shown || review.isPending) return;
      review.mutate(
        { id: current.id, grade },
        {
          // La carte suivante n'arrive qu'une fois la note enregistrée : rien ne se perd sans le dire.
          onSuccess: () => {
            setTally((s) => (grade === 1 ? { ...s, forgot: s.forgot + 1 } : { ...s, knew: s.knew + 1 }));
            setShown(false);
            setPos((p) => p + 1);
            if (queue && pos + 1 >= queue.length) track("flashcards_session_done", { cards: queue.length });
          },
        },
      );
    },
    [current, shown, review, queue, pos],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (!current || e.altKey || e.ctrlKey || e.metaKey || ["INPUT", "TEXTAREA", "SELECT"].includes(el?.tagName ?? "")) return;
      // Une fenêtre ouverte (note manuscrite) : ses touches ne notent pas la carte restée derrière.
      if (document.querySelector('[role="dialog"]')) return;
      if (e.key === " " && !shown) {
        if (el?.closest?.("button, a")) return;
        e.preventDefault();
        setShown(true);
      } else if (shown && !e.repeat && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        answer(Number(e.key) as Grade);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, shown, answer]);

  async function next() {
    await qc.resetQueries({ queryKey: orpc.flashcards.due.key() });
    setQueue(null);
    setPos(0);
    setTally({ knew: 0, forgot: 0 });
    setRound((r) => r + 1);
  }

  if (queue === null)
    return (
      <p className="text-muted-foreground flex items-center justify-center gap-2 py-16 text-sm">
        <Loader2 className="size-4 animate-spin" /> {t("common.loading")}
      </p>
    );

  const left = decks.filter((d) => !deck || d.key === deck).reduce((n, d) => n + d.due, 0);
  if (!current) {
    const did = queue.length > 0;
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <PartyPopper className="size-7 text-[#EAB308]" />
          <p className="font-display text-lg font-semibold">{did ? t("flashcards.sessionDone") : t("flashcards.allDone")}</p>
          <output className="text-muted-foreground text-sm tabular-nums">{did ? t("flashcards.sessionTally", tally) : t("flashcards.allDoneHint")}</output>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {left > 0 && (
              <Button onClick={() => void next()} className="bg-[#EAB308] font-semibold text-[#0F172A] hover:bg-[#CA8A04]">
                <RotateCcw className="size-4" /> {t("flashcards.nextRound", { n: Math.min(SESSION, left) })}
              </Button>
            )}
            <Button variant="outline" onClick={onAll}>
              {t("flashcards.tabAll")}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const info = decks.find((d) => d.key === current.deck);
  const code = info && info.key !== NONE ? splitSubjectName(info.name).code : "";
  const again = (g: Grade) => (current.preview[g] === 1 ? t("flashcards.tomorrow") : t("flashcards.inDays", { n: current.preview[g] }));

  return (
    <section aria-label={t("flashcards.sessionLabel")} data-round={round}>
      <p className="text-muted-foreground mb-2 text-sm tabular-nums" aria-live="polite">
        {t("flashcards.progress", { n: pos + 1, total: queue.length })}
      </p>
      <div className="bg-secondary mb-3 h-2 overflow-hidden rounded-full" aria-hidden>
        <div className="h-full rounded-full bg-[#EAB308] transition-all" style={{ width: `${(pos / queue.length) * 100}%` }} />
      </div>

      <article data-testid="flashcard" className={cn("rounded-xl border border-l-4 bg-white shadow-sm dark:bg-[#111c33]", subjectTone(info?.color).edge)}>
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-3 sm:px-6">
          {code && (
            <span className="inline-flex items-center gap-2 text-sm font-bold">
              <span aria-hidden className={cn("size-2.5 rounded-full", subjectTone(info?.color).dot)} />
              {code}
            </span>
          )}
          <span className="text-muted-foreground min-w-0 truncate text-sm">{current.topic || current.sourceLabel}</span>
          {current.reviews === 0 && <span className="ml-auto rounded bg-[#FEF3C7] px-2 py-0.5 text-xs font-semibold text-[#713F12]">{t("flashcards.new")}</span>}
        </header>

        <div className="px-4 py-6 sm:px-6 sm:py-8">
          <p className="text-muted-foreground text-xs font-semibold">{t("flashcards.front")}</p>
          <MarkdownContent content={current.front} className="mt-1 text-xl leading-snug font-medium sm:text-2xl [&_p]:my-0" />
          {shown && (
            <div className="mt-6 border-t border-dashed pt-6" aria-live="polite">
              <p className="text-muted-foreground text-xs font-semibold">{t("flashcards.back")}</p>
              <MarkdownContent content={current.back} className="mt-1 text-lg leading-relaxed [&_p]:my-1" />
              <div className="mt-5">
                <HandNoteButton key={current.id} card={{ id: current.id, front: current.front, back: current.back, topic: current.topic }} />
              </div>
            </div>
          )}
        </div>

        {/* Collé en bas sur téléphone (au-dessus de la barre du menu) : la réponse peut être longue. */}
        <div className="sticky bottom-16 rounded-b-xl border-t bg-white px-4 py-3 lg:bottom-0 dark:bg-[#111c33]">
          {shown ? (
            <fieldset aria-label={t("flashcards.rate")} className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADES.map((g) => (
                <Button
                  key={g}
                  data-grade={g}
                  variant="outline"
                  disabled={review.isPending}
                  aria-keyshortcuts={String(g)}
                  onClick={() => answer(g)}
                  className={cn(
                    "h-14 w-full flex-col gap-0 rounded-xl leading-tight font-semibold",
                    g === 1 && "border-rose-600/50 text-rose-700 hover:bg-rose-600/10 dark:text-rose-300",
                    g === 3 && "border-[#EAB308] bg-[#EAB308] text-[#0F172A] hover:bg-[#CA8A04] hover:text-[#0F172A] dark:border-[#EAB308] dark:bg-[#EAB308] dark:hover:bg-[#CA8A04]",
                  )}
                >
                  <span>{t(`flashcards.grade${g}`)}</span>
                  <span className="text-xs font-normal">{again(g)}</span>
                </Button>
              ))}
            </fieldset>
          ) : (
            <Button data-reveal onClick={() => setShown(true)} className="h-12 w-full rounded-xl bg-[#EAB308] text-base font-semibold text-[#0F172A] hover:bg-[#CA8A04] sm:w-auto sm:px-8">
              {t("flashcards.showBack")}
            </Button>
          )}
        </div>
      </article>
      {review.isError && (
        <p role="alert" className="text-destructive mt-3 text-sm">
          {t("flashcards.errReview")}
        </p>
      )}
      <p className="text-muted-foreground mt-3 hidden text-center text-xs lg:block">{t("flashcards.hintKeys4")}</p>
    </section>
  );
}

/** « Aus einem Dokument erstellen » : la même génération que dans la bibliothèque. */
function GeneratePanel() {
  const { t } = useT();
  const { data: docs = [] } = useQuery(documentsListOptions(null));
  const [docId, setDocId] = useState("");
  const gen = useGenerateFlashcards();
  const usable = useMemo(() => docs.filter((d) => (d.charCount ?? 0) > 200 || d.pageCount > 0), [docs]);
  if (usable.length === 0) return null;
  return (
    <Card>
      <CardContent className="pt-0">
        <h2 className="font-display mb-1 text-base font-semibold">{t("flashcards.fromDocTitle")}</h2>
        <p className="text-muted-foreground mb-3 text-xs">{t("flashcards.fromDocHint")}</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="fc-doc">
            {t("flashcards.pickDoc")}
          </label>
          <select
            id="fc-doc"
            value={docId}
            onChange={(e) => setDocId(e.target.value)}
            className="border-border bg-card min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
          >
            <option value="">{t("flashcards.pickDoc")}</option>
            {usable.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <Button
            disabled={!docId || gen.isPending}
            onClick={() => gen.mutate({ source: "document", documentId: docId })}
            className="bg-[#EAB308] font-semibold text-[#0F172A] hover:bg-[#CA8A04] hover:text-[#0F172A]"
          >
            {gen.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {gen.isPending ? t("flashcards.generating") : t("flashcards.generate")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");

function AllCards({ decks, deck }: { decks: Deck[]; deck: string }) {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const { data: cards = [], isLoading } = useQuery(orpc.flashcards.list.queryOptions({ input: { limit: 1000, deck } }));
  const remove = useMutation({
    ...orpc.flashcards.remove.mutationOptions(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: orpc.flashcards.key() }),
  });
  const shown = useMemo(() => {
    const q = plain(query.trim());
    return q ? cards.filter((c) => plain(`${c.front} ${c.back} ${c.topic}`).includes(q)) : cards;
  }, [cards, query]);
  const info = decks.find((d) => d.key === deck);
  const fmt = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit" });
  const now = Date.now();
  return (
    <Card className="gap-0 py-0">
      <div className="space-y-3 border-b p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", subjectTone(info?.color).dot)} />
          <span className="min-w-0 flex-1 truncate">{info?.name || t("flashcards.noSubject")}</span>
          <Count n={shown.length} />
        </h2>
        <label className="relative block">
          <span className="sr-only">{t("flashcards.search")}</span>
          <Search aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("flashcards.search")} className="border-border bg-background h-11 w-full rounded-lg border pr-3 pl-9 text-sm" />
        </label>
      </div>
      {isLoading ? (
        <Loader2 className="m-4 size-4 animate-spin" />
      ) : (
        <ul className="divide-y">
          {shown.map((c) => (
            <li key={c.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <details className="min-w-0 flex-1">
                <summary className="cursor-pointer">
                  <MarkdownContent content={c.front} className="inline font-medium [&_p]:my-0 [&_p]:inline" />
                  <span className="text-muted-foreground mt-1 block text-xs">
                    {c.topic}
                    {c.topic ? " · " : ""}
                    {c.reviews === 0 ? t("flashcards.new") : new Date(c.nextReviewDate).getTime() <= now ? t("flashcards.dueNow") : t("flashcards.nextOn", { date: fmt.format(new Date(c.nextReviewDate)) })}
                  </span>
                </summary>
                <MarkdownContent content={c.back} className="mt-2 border-t border-dashed pt-2 [&_p]:my-1" />
              </details>
              <HandNoteButton compact card={{ id: c.id, front: c.front, back: c.back, topic: c.topic }} />
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(t("flashcards.deleteConfirm"))) remove.mutate({ id: c.id });
                }}
                className="text-muted-foreground hover:text-destructive grid size-9 shrink-0 place-items-center"
                aria-label={t("flashcards.delete")}
                title={t("flashcards.delete")}
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
