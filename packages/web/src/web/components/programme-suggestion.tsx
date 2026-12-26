import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DUREE_BLOC_MIN, premierJour } from "@/lib/programme-vue";
import { programmeAdoptOptions, programmeMineKey, programmeSuggestKey, programmeSuggestOptions } from "@/queries/programme";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Le programme proposé à partir des cours (26 déc. 2026).
 *
 * L'étudiant ne fait que deux choses : donner la date de ses examens, puis
 * cliquer. Les chapitres sont déjà lus dans ses fichiers ; il peut en décocher.
 * Une matière sans date n'entre pas dans le programme.
 */

const HOURS = [1, 2, 3] as const;
/** Les cours pas encore rangés (`UNSORTED`, lib/programme-suggest.ts) : l'étudiant leur donne un nom. */
const UNSORTED = "none";

const minutesNow = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

export function ProgrammeSuggestion({ existing = false }: { existing?: boolean }) {
  const { t, locale } = useT();
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery(programmeSuggestOptions());
  const adopt = useMutation({
    ...programmeAdoptOptions(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: programmeMineKey() });
      void qc.invalidateQueries({ queryKey: programmeSuggestKey() });
    },
  });
  const [dates, setDates] = useState<Record<string, string>>({});
  /** Les cases que l'étudiant a changées : « matière:document » → coché. */
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [typed, setTyped] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [perDay, setPerDay] = useState<1 | 2 | 3>(2);

  const [today] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });

  if (isLoading)
    return (
      <Card className="items-center p-8">
        <Loader2 className="size-5 animate-spin" aria-label={t("common.loading")} />
      </Card>
    );
  if (isError || !data?.length) return null;

  const subjects = data.map((s) => {
    const chapters = s.chapters.map((c, i) => ({ ...c, key: `${s.subjectId}:${i}` })).map((c) => ({ ...c, on: picked[c.key] ?? c.keep }));
    const named = s.subjectId === UNSORTED ? { name: typed ?? s.name, code: (typed ?? s.name).trim() } : {};
    return { ...s, ...named, chapters, kept: chapters.filter((c) => c.on) };
  });
  const ready = subjects.filter((s) => (dates[s.subjectId] ?? "") >= today && s.code);
  const hours = (blocks: number) => Math.round((blocks * DUREE_BLOC_MIN) / 60).toLocaleString(locale);

  const save = () =>
    adopt.mutate({
      startDate: premierJour(today, minutesNow(), ready.map((s) => dates[s.subjectId]!)),
      blocksPerDay: perDay,
      faecher: ready.map((s) => ({ subjectId: s.subjectId, code: s.code, name: s.name, examDate: dates[s.subjectId]!, chapters: s.kept.map((c) => ({ title: c.title, blocks: c.blocks })) })),
    });

  return (
    <Card data-testid="programme-suggestion" className="gap-0 overflow-hidden py-0">
      <div className="border-b p-5">
        <h2 className="font-display text-xl font-bold">{t("suggest.title")}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{t("suggest.text")}</p>
      </div>
      <ul className="divide-y">
        {subjects.map((s) => {
          const shown = open === s.subjectId;
          return (
            <li key={s.subjectId} className="px-5 py-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1 basis-40">
                  {s.subjectId === UNSORTED ? (
                    <input
                      value={s.name}
                      maxLength={120}
                      onChange={(e) => setTyped(e.target.value)}
                      aria-label={t("suggest.subjectName")}
                      placeholder={t("suggest.subjectName")}
                      className="bg-background h-11 w-full max-w-sm rounded-lg border px-3 font-semibold"
                    />
                  ) : (
                    <p className="font-semibold">{s.code}</p>
                  )}
                  <button
                    type="button"
                    disabled={s.chapters.length === 0}
                    aria-expanded={shown}
                    onClick={() => setOpen(shown ? null : s.subjectId)}
                    className="text-muted-foreground enabled:hover:text-foreground inline-flex min-h-8 items-center gap-1 text-left text-sm"
                  >
                    {s.chapters.length === 0 ? t("suggest.noChapters") : t("suggest.chapters", { n: s.kept.length, h: hours(s.kept.reduce((sum, c) => sum + c.blocks, 0)) })}
                    {s.chapters.length > 0 && <ChevronDown className={cn("size-4 transition-transform", shown && "rotate-180")} aria-hidden />}
                  </button>
                </div>
                <label className="text-sm">
                  <span className={s.subjectId === UNSORTED ? "text-muted-foreground mb-1 block text-xs" : "sr-only"}>{`${t("programme.examDate")} ${s.subjectId === UNSORTED ? "" : s.code}`}</span>
                  <input
                    type="date"
                    min={today}
                    value={dates[s.subjectId] ?? ""}
                    onChange={(e) => setDates((d) => ({ ...d, [s.subjectId]: e.target.value }))}
                    className={cn("bg-background h-11 rounded-lg border px-3", dates[s.subjectId] && "border-[#EAB308]")}
                  />
                </label>
              </div>
              {shown && (
                <ul className="mt-2 space-y-0.5 pb-1">
                  {s.chapters.map((c) => (
                    <li key={c.key}>
                      <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
                        <input type="checkbox" checked={c.on} onChange={(e) => setPicked((p) => ({ ...p, [c.key]: e.target.checked }))} className="size-4 shrink-0 accent-[#CA8A04]" />
                        <span className={cn("min-w-0 flex-1 break-words", !c.on && "text-muted-foreground")}>{c.title}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <div className="space-y-4 border-t p-5">
        {!existing && (
          <fieldset>
            <legend className="text-sm font-medium">{t("suggest.perDay")}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {HOURS.map((n) => (
                <Button key={n} type="button" variant="outline" aria-pressed={perDay === n} onClick={() => setPerDay(n)} className={cn("h-11 rounded-xl", perDay === n && "border-[#EAB308] bg-[#FEF3C7] text-[#713F12] hover:bg-[#FEF3C7] dark:border-[#EAB308] dark:bg-[#EAB308]/20 dark:text-[#FACC15]")}>
                  {t(`suggest.day${n}`)}
                </Button>
              ))}
            </div>
          </fieldset>
        )}
        <Button disabled={ready.length === 0 || adopt.isPending} onClick={save} className="h-12 w-full rounded-xl bg-[#EAB308] text-base font-bold text-[#0F172A] hover:bg-[#CA8A04] sm:w-auto sm:px-8">
          {adopt.isPending ? <Loader2 className="size-4 animate-spin" /> : <CalendarCheck className="size-5" />}
          {existing ? t("suggest.add") : t("programme.create")}
        </Button>
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {adopt.isError ? t("suggest.error") : ready.length === 0 ? t("suggest.needDate") : t("suggest.ready", { n: ready.length })}
        </p>
      </div>
    </Card>
  );
}
