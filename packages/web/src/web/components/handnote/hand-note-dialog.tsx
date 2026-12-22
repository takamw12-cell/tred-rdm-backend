import { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Printer, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { authClient } from "@/lib/auth";
import { cardMaterial, digest, handNoteId, paperFor, parseHandNote, plainLabel } from "@/lib/handnote/handnote";
import { loadHandNote, newSeed, noteKey, saveHandNoteLocal } from "@/lib/handnote/store";
import type { HandNote, LearningProfile } from "@/lib/handnote/types";
import { registerHandFont } from "./fonts";
import { HandNotePage } from "./hand-note-page";

/*
  Fenêtre « Note manuscrite » d'une carte, reprise de HandNoteDialog de 9/9. Sans note gardée sur l'appareil, la
  génération part à l'ouverture ; ensuite la note est relue sans nouvel appel. Claude écrit la note (POST
  /api/handnote, consignes de 9/9 mot pour mot) ; l'app relit tout avec parseHandNote et dessine le croquis elle-même.
*/

export interface HandNoteCard {
  id: string;
  front: string;
  back: string;
  topic: string;
}

const inFlight = new Map<string, Promise<void>>();

type Reason = "failed" | "too_thin" | "rate_limited" | "not_configured" | "paywall";

async function requestNote(cardId: string): Promise<{ note: unknown; profile: LearningProfile; subject: string }> {
  const res = await fetch("/api/handnote", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cardId }),
  });
  if (res.ok) return res.json();
  const err = (await res.json().catch(() => ({}))) as { error?: string };
  const reason: Reason =
    res.status === 422
      ? "too_thin"
      : res.status === 429
        ? "rate_limited"
        : res.status === 503
          ? "not_configured"
          : res.status === 402
            ? "paywall"
            : "failed";
  throw Object.assign(new Error(err.error ?? reason), { reason });
}

/** Page qui s'écrit pendant que l'IA travaille (repris de 9/9). */
function Writing() {
  return (
    <div className="hn-page hn-paper-squared mx-auto max-w-2xl" aria-hidden>
      <svg className="hn-writing" viewBox="0 0 420 120" width="100%" height="120">
        <path
          d="M10 40 C 60 20, 90 60, 140 38 S 220 22, 260 44 S 340 58, 410 30 M10 90 C 70 76, 120 104, 180 86 S 270 74, 330 92"
          fill="none"
          stroke="#2a46a8"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function HandNoteDialog({
  open,
  onOpenChange,
  card,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: HandNoteCard;
}) {
  const { t } = useT();
  const { data: session } = authClient.useSession();
  const key = noteKey(session?.user.id ?? "anon", card.id);
  const material = cardMaterial(card);
  // undefined : lecture en cours ; null : aucune note pour cette carte.
  const [stored, setStored] = useState<HandNote | null | undefined>(undefined);
  const content = useMemo(() => (stored ? parseHandNote(stored.content) : null), [stored]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<Reason | null>(null);
  const [done, setDone] = useState(false);
  const started = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const changed = stored ? stored.sourceDigest !== digest(material) : false;
  const profile = (stored as (HandNote & { profile?: LearningProfile }) | null | undefined)?.profile ?? null;
  const subjectName = (stored as (HandNote & { subjectName?: string }) | null | undefined)?.subjectName ?? "";

  useEffect(() => registerHandFont(), []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setStored(undefined);
    void loadHandNote(key).then((n) => alive && setStored(n));
    return () => {
      alive = false;
    };
  }, [open, key]);

  async function generate() {
    if (working) return;
    scrollRef.current?.focus({ preventScroll: true });
    setWorking(true);
    setError(null);
    setDone(false);
    try {
      let run = inFlight.get(key);
      if (!run) {
        const launched = (async () => {
          const res = await requestNote(card.id);
          if (!parseHandNote(res.note)) throw Object.assign(new Error("bad_answer"), { reason: "failed" });
          const note = {
            id: handNoteId("card", card.id),
            sourceKind: "card" as const,
            sourceId: card.id,
            subjectId: "",
            sourceDigest: digest(material),
            content: res.note as HandNote["content"],
            seed: newSeed(),
            createdAt: new Date().toISOString(),
            profile: res.profile,
            subjectName: res.subject,
          };
          await saveHandNoteLocal(key, note);
          setStored(note);
        })();
        const clear = () => {
          if (inFlight.get(key) === launched) inFlight.delete(key);
        };
        void launched.then(clear, clear);
        inFlight.set(key, launched);
        run = launched;
      } else {
        await run;
        setStored(await loadHandNote(key));
      }
      await run;
      setDone(true);
    } catch (e) {
      setError(((e as { reason?: Reason }).reason ?? "failed") as Reason);
    } finally {
      setWorking(false);
    }
  }

  useEffect(() => {
    if (open && stored === null && started.current !== key) {
      started.current = key;
      void generate();
    }
    // generate lit l'état courant ; seule l'arrivée de la lecture locale doit relancer cet effet.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [open, stored, key]);

  const shortTitle = plainLabel(card.front, 160).replace(/[{}]/g, "");
  const errorText =
    error === "too_thin"
      ? t("handnote.tooThin")
      : error === "rate_limited"
        ? t("handnote.rateLimited")
        : error === "not_configured"
          ? t("handnote.notConfigured")
          : error
            ? t("handnote.failed")
            : "";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="hn-noprint fixed inset-0 z-50 bg-black/50" />
        <DialogPrimitive.Content
          className="hn-print-root fixed inset-0 z-50 mx-auto flex max-w-3xl flex-col bg-background shadow-xl outline-none sm:inset-y-6 sm:rounded-xl sm:border"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            scrollRef.current?.focus();
          }}
        >
          <header className="hn-noprint flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-2 sm:px-4">
            <div className="min-w-0 flex-1 basis-48">
              <DialogPrimitive.Title className="font-semibold">{t("handnote.title")}</DialogPrimitive.Title>
              <DialogPrimitive.Description lang="de" className="truncate text-sm text-muted-foreground">
                {shortTitle}
              </DialogPrimitive.Description>
            </div>
            <div className="flex items-center gap-1">
              {stored ? (
                <Button variant="ghost" size="sm" disabled={working} onClick={() => void generate()}>
                  <RefreshCw aria-hidden className="size-4" />
                  {t("handnote.regenerate")}
                </Button>
              ) : null}
              {content ? (
                <Button variant="ghost" size="sm" disabled={working} onClick={() => window.print()}>
                  <Printer aria-hidden className="size-4" />
                  <span className="hidden sm:inline">{t("handnote.print")}</span>
                  <span className="sr-only sm:hidden">{t("handnote.print")}</span>
                </Button>
              ) : null}
              <DialogPrimitive.Close asChild>
                <Button variant="outline" size="sm">
                  <X aria-hidden className="size-4" />
                  {t("handnote.close")}
                </Button>
              </DialogPrimitive.Close>
            </div>
          </header>

          <div ref={scrollRef} tabIndex={-1} className="hn-scroll flex-1 overflow-y-auto px-2 py-4 outline-none sm:px-6 sm:py-6">
            <p aria-live="polite" className="hn-noprint mb-3 text-center text-sm text-muted-foreground empty:hidden">
              {working ? (content ? t("handnote.rewriting") : t("handnote.writing")) : ""}
            </p>
            <p aria-live="polite" className="sr-only">
              {done && !working && content ? t("handnote.ready") : ""}
            </p>

            {errorText ? (
              <div role="alert" className="hn-noprint mx-auto mb-4 max-w-2xl rounded-lg border border-destructive/50 px-4 py-3">
                <p className="text-destructive">{errorText}</p>
                <Button className="mt-2" size="sm" onClick={() => void generate()} disabled={working}>
                  <RefreshCw aria-hidden className="size-4" />
                  {t("handnote.retry")}
                </Button>
              </div>
            ) : null}

            {content && changed && !working ? (
              <output className="hn-noprint mx-auto mb-4 flex max-w-2xl flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-4 py-2.5">
                <p className="text-sm">{t("handnote.changed")}</p>
                <Button size="sm" variant="outline" onClick={() => void generate()}>
                  <RefreshCw aria-hidden className="size-4" />
                  {t("handnote.regenerate")}
                </Button>
              </output>
            ) : null}

            {stored && content ? (
              <div className={`mx-auto max-w-2xl transition-opacity ${working ? "opacity-50" : ""}`}>
                <HandNotePage
                  content={content}
                  seed={stored.seed}
                  paper={paperFor(profile)}
                  subject={subjectName || undefined}
                  chapter={card.topic || undefined}
                  createdAt={stored.createdAt}
                />
              </div>
            ) : working ? (
              <Writing />
            ) : stored && !content && !error ? (
              <div className="hn-noprint mx-auto max-w-2xl">
                <p className="text-muted-foreground">{t("handnote.unreadable")}</p>
                <Button className="mt-2" size="sm" onClick={() => void generate()}>
                  <RefreshCw aria-hidden className="size-4" />
                  {t("handnote.regenerate")}
                </Button>
              </div>
            ) : null}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
