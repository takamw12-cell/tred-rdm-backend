import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CalendarDays, Check, ChevronRight, GalleryVerticalEnd, Loader2, MessagesSquare, PartyPopper, Upload } from "lucide-react";
import { Link, useLocation } from "wouter";
import { PageContainer, Reveal } from "@/components/page";
import { DocumentLibrary } from "@/components/document-library";
import { Modal } from "@/components/modal";
import { CreditsChip } from "@/components/credits-chip";
import { ExplainerVideosWidget } from "@/components/explainer-video";
import { StreakFlame } from "@/components/streak-flame";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useIdentity } from "@/hooks/use-identity";
import { orpc } from "@/lib/api";
import { compteARebours } from "@/lib/programme-vue";
import { CARDS_PER_SESSION, nextStep } from "@/lib/today";
import { documentsListOptions } from "@/queries/documents";
import { programmeMineKey, programmeMineOptions, programmeToggleOptions } from "@/queries/programme";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * /dashboard — « Aujourd'hui » (26 déc. 2026).
 *
 * Demande du fondateur : « que même un enfant de 12 ans, quand il entre dans
 * l'application, comprenne directement de quoi il est question ». Donc :
 *
 *   1. une grande carte : LA chose à faire maintenant, avec un bouton ;
 *   2. la liste du jour, à cocher, et les examens qui approchent ;
 *   3. trois portes : mes cours, mes cartes, demander à TRED.
 *
 * L'ancien tableau de bord n'a rien perdu : il est à /overview (« Vue
 * d'ensemble », dans « Plus »).
 */

const isoToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

type Block = { id: string; slot: string; code: string; kind: string; title: string; fachId: string };

export default function TodayPage() {
  const { t, locale } = useT();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const identity = useIdentity();
  const [now] = useState(() => new Date());
  const today = isoToday();
  const [adding, setAdding] = useState(false);

  const docs = useQuery(documentsListOptions());
  const cards = useQuery(orpc.flashcards.summary.queryOptions());
  const plan = useQuery(programmeMineOptions());
  const toggle = useMutation({ ...programmeToggleOptions(), onSuccess: () => void qc.invalidateQueries({ queryKey: programmeMineKey() }) });

  const done = useMemo(() => new Set<string>(plan.data?.done ?? []), [plan.data?.done]);
  const day = plan.data?.jours.find((j) => j.date === today);
  const blocks = (day?.blocs ?? []) as Block[];
  const open = blocks.filter((b) => !done.has(b.id));
  const cardsDue = cards.data?.dueToday ?? 0;
  const session = Math.min(CARDS_PER_SESSION, cardsDue);
  const docCount = docs.data?.length ?? 0;
  const exams = useMemo(() => compteARebours(plan.data?.faecher ?? [], today).slice(0, 4), [plan.data?.faecher, today]);

  const loading = docs.isLoading || cards.isLoading || plan.isLoading;
  const step = nextStep({ docs: docCount, hasPlan: exams.length > 0, blocksLeft: open.length, cardsDue });
  const block = open[0];
  // Programme fait le soir : il commence demain. « Tout est fait » serait faux.
  const soon = (plan.data?.programme?.startDate ?? "") > today ? plan.data?.jours.find((j) => j.blocs.length > 0) : undefined;
  const blockTitle = (b: Block) => (b.kind === "bilan" ? t("programme.kind.bilan") : b.title);

  /** Pose la question dans le chat, sans l'envoyer (même contrat que pages/programme.tsx). */
  const startBlock = (b: Block) => {
    if (b.kind === "bilan") return navigate("/programme");
    const subject = plan.data?.faecher.find((f) => f.id === b.fachId)?.name ?? b.code;
    try {
      sessionStorage.setItem("tred.askDraft", JSON.stringify(t("programme.askDraft", { chapitre: b.title, matiere: subject })));
    } catch {
      // Navigation privée : le chat s'ouvre quand même, sans question posée.
    }
    navigate("/chat");
  };

  const hero = {
    upload: { icon: Upload, title: t("today.uploadTitle"), text: t("today.uploadText"), action: t("today.uploadAction"), run: () => setAdding(true) },
    block: { icon: BookOpen, title: block ? blockTitle(block) : "", text: block ? `${block.code} · ${t(`programme.kind.${block.kind}`)}` : "", action: t("today.start"), run: () => block && startBlock(block) },
    cards: { icon: GalleryVerticalEnd, title: t("today.cardsTitle", { n: session }), text: t("today.cardsText"), action: t("today.start"), run: () => navigate("/flashcards") },
    plan: { icon: CalendarDays, title: t("today.planTitle"), text: t("today.planText"), action: t("today.planAction"), run: () => navigate("/programme") },
    done: { icon: PartyPopper, title: t(soon ? "today.soonTitle" : "today.doneTitle"), text: soon ? t("today.soonText", { date: new Date(`${soon.date}T12:00:00`).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" }) }) : t("today.doneText"), action: t("today.doneAction"), run: () => navigate("/courses") },
  }[step];
  const HeroIcon = hero.icon;

  return (
    <PageContainer className="max-w-3xl">
      <Reveal className="mb-6">
        <p className="on-photo text-sm text-white/75 first-letter:uppercase">{now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="on-photo font-display mt-1 text-3xl font-bold text-white sm:text-4xl">{t("dashboard.greeting", { name: identity.first })}</h1>
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <StreakFlame />
          <CreditsChip />
        </div>
      </Reveal>

      {loading ? (
        <Card className="items-center p-10">
          <Loader2 className="size-6 animate-spin" aria-label={t("common.loading")} />
        </Card>
      ) : (
        <>
          <Reveal className="mb-4">
            <Card data-testid="today-hero" data-step={step} className="gap-0 border-2 border-[#EAB308] p-5 sm:p-7">
              <p className="text-sm font-semibold text-[#854D0E] dark:text-[#FACC15]">{t("today.now")}</p>
              <div className="mt-3 flex items-start gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#EAB308] text-[#0F172A]">
                  <HeroIcon className="size-7" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl leading-tight font-bold break-words">{hero.title}</h2>
                  <p className="text-muted-foreground mt-1">{hero.text}</p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button onClick={hero.run} data-tour={step === "upload" ? "upload" : undefined} className="h-12 flex-1 rounded-xl bg-[#EAB308] px-8 text-base font-bold text-[#0F172A] hover:bg-[#CA8A04] sm:flex-none">
                  {hero.action}
                </Button>
                {step === "block" && block && (
                  <Button variant="outline" disabled={toggle.isPending} onClick={() => toggle.mutate({ blockId: block.id, done: true })} className="h-12 rounded-xl px-5">
                    <Check className="size-4" /> {t("today.markDone")}
                  </Button>
                )}
              </div>
            </Card>
          </Reveal>

          {(blocks.length > 0 || (cardsDue > 0 && step !== "cards")) && (
            <Reveal className="mb-4">
              <Card className="gap-0 py-0">
                <h2 className="border-b px-5 py-3.5 font-semibold">{t("today.list")}</h2>
                <ul className="divide-y">
                  {blocks.map((b) => {
                    const ok = done.has(b.id);
                    return (
                      <li key={b.id} className="flex items-center gap-3 px-5 py-2.5">
                        <button
                          type="button"
                          aria-pressed={ok}
                          aria-label={`${ok ? t("programme.undo") : t("programme.markDone")} : ${blockTitle(b)}`}
                          disabled={toggle.isPending}
                          onClick={() => toggle.mutate({ blockId: b.id, done: !ok })}
                          className={cn("grid size-10 shrink-0 place-items-center rounded-full border-2", ok ? "border-emerald-600 bg-emerald-600 text-white" : "border-muted-foreground/50 text-transparent hover:border-emerald-600")}
                        >
                          <Check className="size-5" />
                        </button>
                        <span className={cn("min-w-0 flex-1 text-sm", ok && "text-muted-foreground line-through")}>
                          <strong>{b.code}</strong> {blockTitle(b)}
                        </span>
                        <span className="text-muted-foreground text-sm tabular-nums">{b.slot}</span>
                      </li>
                    );
                  })}
                  {cardsDue > 0 && step !== "cards" && (
                    <li>
                      <Link to="/flashcards" className="hover:bg-accent/60 flex items-center gap-3 px-5 py-2.5">
                        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#FEF3C7] text-[#854D0E]">
                          <GalleryVerticalEnd className="size-5" />
                        </span>
                        <span className="flex-1 text-sm">{t("today.cardsTitle", { n: session })}</span>
                        <ChevronRight className="text-muted-foreground size-5" />
                      </Link>
                    </li>
                  )}
                </ul>
              </Card>
            </Reveal>
          )}

          {exams.length > 0 && (
            <Reveal className="mb-4">
              <Link to="/programme">
                <Card className="hover:border-foreground/30 cursor-pointer gap-3 p-5 transition-colors">
                  <span className="flex items-center justify-between font-semibold">
                    {t("today.exams")} <ChevronRight className="text-muted-foreground size-5" />
                  </span>
                  <span className="flex flex-wrap gap-x-6 gap-y-2">
                    {exams.map((e) => (
                      <span key={e.id} className="text-sm">
                        <strong className="font-display text-lg">{e.code}</strong> <span className="text-muted-foreground">{e.jours === 0 ? t("programme.dayZero") : t("programme.inDays", { n: e.jours })}</span>
                      </span>
                    ))}
                  </span>
                </Card>
              </Link>
            </Reveal>
          )}

          <Reveal>
            <nav aria-label={t("today.doors")} className="grid gap-3 sm:grid-cols-3">
              <Door to="/courses" icon={BookOpen} title={t("nav.myCourses")} text={t("today.coursesDoor", { n: docCount })} />
              <Door to="/flashcards" icon={GalleryVerticalEnd} title={t("nav.cards")} text={t("today.cardsDoor", { n: cards.data?.total ?? 0 })} />
              <Door to="/chat" icon={MessagesSquare} title={t("nav.ask")} text={t("today.askDoor")} />
            </nav>
          </Reveal>
          <ExplainerVideosWidget hideEmpty />
        </>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title={t("courseHub.add")}>
        <div className="h-[60vh]">
          <DocumentLibrary pickOnOpen activeId={null} onSelect={() => setAdding(false)} />
        </div>
      </Modal>
    </PageContainer>
  );
}

function Door({ to, icon: Icon, title, text }: { to: string; icon: typeof BookOpen; title: string; text: string }) {
  return (
    <Link to={to}>
      <Card className="hover:border-foreground/30 h-full cursor-pointer flex-row items-center gap-3 p-4 transition-colors sm:flex-col sm:items-start">
        <Icon className="size-7 shrink-0 text-[#CA8A04]" aria-hidden />
        <span className="min-w-0">
          <span className="block font-semibold">{title}</span>
          <span className="text-muted-foreground text-sm">{text}</span>
        </span>
      </Card>
    </Link>
  );
}
