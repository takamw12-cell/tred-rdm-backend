import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CloudDownload, Film, Loader2, Play, Trash2, Upload, X } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Vidéos de cours, rangées par Fach puis par chapitre (api/videos/routes.ts).
 * Chaque étudiant y dépose ses vidéos ; le fondateur y retrouve aussi celles
 * de son app de révision 9/9 (bouton « Copier depuis 9/9 »).
 */

interface Video {
  id: string;
  subjectId: string | null;
  chapter: string;
  title: string;
  size: number;
  position: number;
  source: string;
}
interface SubjectRow {
  id: string;
  name: string;
  color: string;
  semesterName: string | null;
}
interface Counter {
  added: number;
  skipped: number;
  total: number;
}
interface ImportStatus {
  state: "idle" | "running" | "done" | "failed";
  step: string;
  documents: Counter;
  cards: Counter;
  videos: Counter;
  failures: number;
  error: string | null;
}
interface VideosResponse {
  videos: Video[];
  subjects: SubjectRow[];
  import: { available: boolean; status: ImportStatus };
}

const KEY = ["course-videos"];

async function fetchVideos(): Promise<VideosResponse> {
  const res = await fetch("/api/videos", { credentials: "include" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const DOT: Record<string, string> = {
  slate: "bg-slate-500",
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  rose: "bg-rose-500",
};

export default function VideosPage() {
  const { t } = useT();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: KEY,
    queryFn: fetchVideos,
    // Pendant une copie, l'état et la liste se relisent toutes les 3 s.
    refetchInterval: (q) => (q.state.data?.import.status.state === "running" ? 3000 : false),
  });
  const [filter, setFilter] = useState<string>(() => new URLSearchParams(window.location.search).get("fach") ?? "all");
  const [playing, setPlaying] = useState<Video | null>(null);

  const data = query.data;
  const subjects = useMemo(() => data?.subjects ?? [], [data?.subjects]);
  const subjectName = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  // Fach → chapitre → vidéos, dans l'ordre des Fächer puis des positions.
  const groups = useMemo(() => {
    const videos = (data?.videos ?? []).filter((v) => filter === "all" || (filter === "none" ? !v.subjectId : v.subjectId === filter));
    const bySubject = new Map<string, Map<string, Video[]>>();
    for (const v of videos) {
      const sk = v.subjectId && subjectName.has(v.subjectId) ? v.subjectId : "none";
      const chapters = bySubject.get(sk) ?? new Map<string, Video[]>();
      const list = chapters.get(v.chapter) ?? [];
      list.push(v);
      chapters.set(v.chapter, list);
      bySubject.set(sk, chapters);
    }
    const order = [...subjects.map((s) => s.id), "none"];
    return order.filter((k) => bySubject.has(k)).map((k) => ({ key: k, chapters: [...bySubject.get(k)!.entries()] }));
  }, [data?.videos, filter, subjects, subjectName]);

  const usedSubjects = useMemo(() => {
    const used = new Set((data?.videos ?? []).map((v) => v.subjectId ?? "none"));
    return subjects.filter((s) => used.has(s.id));
  }, [data?.videos, subjects]);

  const remove = async (v: Video) => {
    if (!window.confirm(t("videos.confirmDelete", { title: v.title }))) return;
    await fetch(`/api/videos/${encodeURIComponent(v.id)}`, { method: "DELETE", credentials: "include" });
    if (playing?.id === v.id) setPlaying(null);
    void qc.invalidateQueries({ queryKey: KEY });
  };

  return (
    <PageContainer>
      <PageHeader title={t("videos.title")} subtitle={t("videos.subtitle")} />

      {data?.import.available && <ImportCard status={data.import.status} onStarted={() => void qc.invalidateQueries({ queryKey: KEY })} />}

      <UploadCard subjects={subjects} onDone={() => void qc.invalidateQueries({ queryKey: KEY })} />

      {playing && (
        <Card className="mb-6 overflow-hidden p-0">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <p className="min-w-0 truncate text-sm font-semibold">{playing.title}</p>
            <Button variant="ghost" size="sm" onClick={() => setPlaying(null)} aria-label={t("videos.close")}>
              <X className="size-4" />
            </Button>
          </div>
          {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- vidéos déposées par l'étudiant, sans piste de sous-titres */}
          <video key={playing.id} src={`/api/videos/${encodeURIComponent(playing.id)}/stream`} controls autoPlay playsInline className="aspect-video w-full bg-black" />
        </Card>
      )}

      {usedSubjects.length > 1 && (
        <fieldset className="mb-5 flex flex-wrap gap-2 border-0 p-0" aria-label={t("videos.filter")}>
          {[{ id: "all", name: t("videos.all") }, ...usedSubjects].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setFilter(s.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                filter === s.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background/80 hover:bg-muted",
              )}
            >
              {s.name}
            </button>
          ))}
        </fieldset>
      )}

      {query.isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="text-muted-foreground size-6 animate-spin" />
        </div>
      ) : query.isError ? (
        <Card className="p-5 text-sm">{t("videos.loadFailed")}</Card>
      ) : groups.length === 0 ? (
        <Card className="flex flex-col items-center gap-2 p-10 text-center">
          <Film className="text-muted-foreground size-8" />
          <p className="font-semibold">{t("videos.emptyTitle")}</p>
          <p className="text-muted-foreground text-sm">{t("videos.emptyBody")}</p>
        </Card>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => {
            const s = g.key === "none" ? null : subjectName.get(g.key);
            return (
              <section key={g.key} aria-label={s?.name ?? t("videos.noSubject")}>
                <h2 className="on-photo mb-3 flex items-center gap-2 text-lg font-bold">
                  <span className={cn("size-2.5 rounded-full", DOT[s?.color ?? "slate"] ?? DOT.slate)} />
                  {s?.name ?? t("videos.noSubject")}
                </h2>
                <div className="space-y-4">
                  {g.chapters.map(([chapter, videos]) => (
                    <Card key={chapter || "_"} className="p-4">
                      <h3 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{chapter || t("videos.noChapter")}</h3>
                      <ul className="divide-border divide-y">
                        {videos.map((v) => (
                          <li key={v.id} className="flex items-center gap-3 py-2">
                            <button
                              type="button"
                              onClick={() => setPlaying(v)}
                              className={cn(
                                "flex min-w-0 flex-1 items-center gap-3 rounded-md text-left text-sm hover:underline",
                                playing?.id === v.id && "text-primary font-semibold",
                              )}
                            >
                              <span className="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-full">
                                <Play className="size-3.5" />
                              </span>
                              <span className="truncate">{v.title}</span>
                            </button>
                            {v.source === "9sur9" && <span className="text-muted-foreground shrink-0 text-[11px]">9/9</span>}
                            <span className="text-muted-foreground hidden shrink-0 text-xs sm:inline">{(v.size / 1e6).toFixed(1)} MB</span>
                            <Button variant="ghost" size="sm" onClick={() => void remove(v)} aria-label={t("videos.delete")}>
                              <Trash2 className="size-4" />
                            </Button>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}

function UploadCard({ subjects, onDone }: { subjects: SubjectRow[]; onDone: () => void }) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [subjectId, setSubjectId] = useState("");
  const [chapter, setChapter] = useState("");
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const send = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files];
    setMessage(null);
    let failed = 0;
    for (const [i, f] of list.entries()) {
      setBusy({ done: i, total: list.length });
      const form = new FormData();
      form.append("file", f);
      if (subjectId) form.append("subjectId", subjectId);
      if (chapter.trim()) form.append("chapter", chapter.trim());
      const res = await fetch("/api/videos/upload", { method: "POST", body: form, credentials: "include" }).catch(() => null);
      if (!res?.ok) {
        failed++;
        const code = res ? ((await res.json().catch(() => ({}))) as { error?: string }).error : "upload_failed";
        setMessage(code === "file_too_large" ? t("videos.tooLarge") : code === "unsupported_format" ? t("videos.badFormat") : code === "rate_limited" ? t("videos.rateLimited") : t("videos.uploadFailed"));
      }
    }
    setBusy(null);
    if (!failed) setMessage(t("videos.uploaded", { n: list.length }));
    if (input.current) input.current.value = "";
    onDone();
  };

  return (
    <Card className="mb-6 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
          {t("videos.subject")}
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="border-input bg-background h-9 rounded-md border px-2 text-sm">
            <option value="">{t("videos.noSubject")}</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.semesterName ? `${s.name} · ${s.semesterName}` : s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
          {t("videos.chapter")}
          <input
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            maxLength={200}
            placeholder={t("videos.chapterPlaceholder")}
            className="border-input bg-background h-9 rounded-md border px-2 text-sm"
          />
        </label>
        <input ref={input} type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" multiple hidden onChange={(e) => void send(e.target.files)} />
        <Button onClick={() => input.current?.click()} disabled={Boolean(busy)} className="shrink-0">
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {busy ? t("videos.uploading", { done: busy.done + 1, total: busy.total }) : t("videos.upload")}
        </Button>
      </div>
      <p className="text-muted-foreground mt-2 text-xs">{message ?? t("videos.uploadHint")}</p>
    </Card>
  );
}

function ImportCard({ status, onStarted }: { status: ImportStatus; onStarted: () => void }) {
  const { t } = useT();
  const [error, setError] = useState<string | null>(null);
  const running = status.state === "running";

  const start = async () => {
    setError(null);
    const res = await fetch("/api/import-9sur9", { method: "POST", credentials: "include" }).catch(() => null);
    if (!res || !res.ok) setError(t("videos.importFailed"));
    onStarted();
  };

  const line = (label: string, c: Counter) => t("videos.importLine", { label, added: c.added, skipped: c.skipped, total: c.total });

  return (
    <Card className="border-primary/30 bg-primary/5 mb-6 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{t("videos.importTitle")}</p>
          <p className="text-muted-foreground text-xs">{t("videos.importBody")}</p>
        </div>
        <Button onClick={() => void start()} disabled={running} variant="outline" className="shrink-0">
          {running ? <Loader2 className="size-4 animate-spin" /> : <CloudDownload className="size-4" />}
          {running ? t("videos.importRunning") : t("videos.importStart")}
        </Button>
      </div>
      {status.state !== "idle" && (
        <output className="mt-3 block space-y-0.5 text-xs">
          {status.state === "failed" ? (
            <p className="text-destructive">{status.error === "no_account" ? t("videos.importNoAccount") : t("videos.importFailed")}</p>
          ) : (
            <>
              <p>{line(t("videos.importDocs"), status.documents)}</p>
              <p>{line(t("videos.importCards"), status.cards)}</p>
              <p>{line(t("videos.importVideos"), status.videos)}</p>
              {status.state === "done" && <p className="font-semibold">{t("videos.importDone")}</p>}
              {status.failures > 0 && <p className="text-destructive">{t("videos.importFailures", { n: status.failures })}</p>}
            </>
          )}
        </output>
      )}
      {error && <p className="text-destructive mt-2 text-xs">{error}</p>}
    </Card>
  );
}
