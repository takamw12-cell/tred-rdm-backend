import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BookOpen, ChevronRight, Clapperboard, ClipboardList, File, FileCheck, GalleryVerticalEnd, Loader2, Plus, Search, Trash2, Upload } from "lucide-react";
import { Link, useLocation, useSearch } from "wouter";
import { DocumentLibrary } from "@/components/document-library";
import { DocumentViewer } from "@/components/document-viewer";
import { DocFlashcardsButton } from "@/components/flashcards-widget";
import { Modal } from "@/components/modal";
import { PageContainer, PageHeader } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { orpc } from "@/lib/api";
import { splitSubjectName, subjectTone } from "@/lib/subject-colors";
import { courseVideosOptions } from "@/queries/course-videos";
import { documentsListKey, documentsListOptions } from "@/queries/documents";
import { subjectCreateOptions, subjectRemoveOptions, subjectsListKey } from "@/queries/subjects";
import { toast } from "@/stores/toast";
import { useT } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * /courses — « Mes cours » (26 déc. 2026). Le fondateur ne trouvait pas ses
 * 207 documents : ils étaient tout en bas du tableau de bord, en vrac. Ici,
 * une matière = une grande case. On l'ouvre et on voit ses cours, ses
 * exercices, ses annales, ses vidéos et ses cartes.
 */

const NONE = "none";
const KINDS = [
  { kind: "vorlesung", icon: BookOpen },
  { kind: "uebung", icon: ClipboardList },
  { kind: "klausur", icon: FileCheck },
  { kind: "other", icon: File },
] as const;

export default function CoursesPage() {
  const { t } = useT();
  const [, navigate] = useLocation();
  const open = new URLSearchParams(useSearch()).get("fach");
  const docsQuery = useQuery(documentsListOptions());
  const videosQuery = useQuery(courseVideosOptions());
  const { data: decks = [], isSuccess: decksReady } = useQuery(orpc.flashcards.decks.queryOptions());
  const [adding, setAdding] = useState(false);

  const subjects = useMemo(() => {
    const docs = docsQuery.data ?? [];
    const list = videosQuery.data?.subjects ?? [];
    const known = new Set(list.map((s) => s.id));
    const inSubject = (id: string | null, key: string) => (id && known.has(id) ? id : NONE) === key;
    return [...list, { id: NONE, name: "", color: "slate", semesterName: null }]
      .map((s) => ({
        ...s,
        docs: docs.filter((d) => inSubject(d.subjectId, s.id)),
        videos: (videosQuery.data?.videos ?? []).filter((v) => inSubject(v.subjectId, s.id)).length,
        cards: decks.find((d) => d.key === s.id)?.total ?? 0,
      }))
      .filter((s) => s.id !== NONE || s.docs.length > 0);
  }, [docsQuery.data, videosQuery.data, decks]);

  // Vide = ni document, ni carte, ni vidéo. Tant que les cartes ne sont pas lues, rien n'est « vide ».
  const empty = decksReady ? subjects.filter((s) => s.id !== NONE && s.docs.length + s.cards + s.videos === 0) : [];
  const { create, remove, busy } = useSubjectChanges();
  const askRemove = (s: { id: string; name: string }, isEmpty: boolean) => {
    const question = t("courseHub.deleteConfirm", { name: s.name });
    return window.confirm(isEmpty ? question : `${question}\n\n${t("courseHub.deleteKeeps")}`) ? remove([s.id]) : Promise.resolve(false);
  };
  const removeEmpty = () => {
    if (window.confirm(`${t("courseHub.deleteEmptyConfirm")}\n\n${empty.map((s) => `• ${s.name}`).join("\n")}`)) void remove(empty.map((s) => s.id));
  };

  const loading = docsQuery.isLoading || videosQuery.isLoading;
  const current = subjects.find((s) => s.id === open);
  const nameOf = (s: { id: string; name: string }) => (s.id === NONE ? t("courseHub.unsorted") : s.name);

  const upload = (
    <Button data-tour="upload" onClick={() => setAdding(true)} className="h-11 rounded-xl bg-[#EAB308] px-5 font-semibold text-[#0F172A] hover:bg-[#CA8A04]">
      <Upload className="size-4" /> {t("courseHub.add")}
    </Button>
  );

  return (
    <PageContainer className="max-w-5xl">
      {loading ? (
        <p className="text-muted-foreground flex items-center justify-center gap-2 py-16 text-sm">
          <Loader2 className="size-4 animate-spin" /> {t("common.loading")}
        </p>
      ) : docsQuery.isError || videosQuery.isError ? (
        <Card className="p-5 text-sm" role="alert">
          {t("courseHub.loadError")}
        </Card>
      ) : current ? (
        <SubjectView
          key={current.id}
          subject={current}
          name={nameOf(current)}
          upload={upload}
          busy={busy}
          onRemove={current.id === NONE ? undefined : () => void askRemove(current, empty.includes(current)).then((done) => done && navigate("/courses"))}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <PageHeader title={t("nav.myCourses")} subtitle={t("courseHub.lede")} />
            <div className="flex flex-wrap gap-2">
              {upload}
              <NewSubject onCreate={create} busy={busy} />
            </div>
          </div>
          {empty.length > 1 && (
            <Card className="mb-4 flex-row flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm">{t("courseHub.emptyCount", { n: empty.length })}</p>
              <Button variant="outline" className="h-11 rounded-xl" disabled={busy} onClick={removeEmpty}>
                <Trash2 className="size-4" /> {t("courseHub.deleteEmpty")}
              </Button>
            </Card>
          )}
          {subjects.length === 0 ? (
            <Card className="items-center gap-3 border-dashed p-10 text-center">
              <BookOpen className="size-8 text-[#CA8A04]" />
              <p className="font-display text-lg font-semibold">{t("courseHub.emptyTitle")}</p>
              <p className="text-muted-foreground max-w-md text-sm">{t("courseHub.emptyText")}</p>
            </Card>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((s) => {
                const { code, label } = splitSubjectName(nameOf(s));
                return (
                  <li key={s.id} className="relative">
                    <Link to={`/courses?fach=${encodeURIComponent(s.id)}`} data-testid="subject-tile">
                      <Card className={cn("hover:border-foreground/30 h-full cursor-pointer gap-1 border-t-4 p-4 transition-colors", subjectTone(s.color).top)}>
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-display min-w-0 truncate text-xl font-bold">{code}</span>
                          {/* Vide : la corbeille prend la place de la flèche. */}
                          {empty.includes(s) ? <span className="w-8 shrink-0" /> : <ChevronRight className="text-muted-foreground size-5 shrink-0" />}
                        </span>
                        {label !== code && <span className="text-muted-foreground line-clamp-2 text-sm">{label}</span>}
                        <span className="text-muted-foreground mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-3 text-sm">
                          <Fact icon={BookOpen} n={s.docs.length} label={t("courseHub.docs", { n: s.docs.length })} />
                          <Fact icon={GalleryVerticalEnd} n={s.cards} label={t("courseHub.cards", { n: s.cards })} />
                          <Fact icon={Clapperboard} n={s.videos} label={t("courseHub.videos", { n: s.videos })} />
                        </span>
                      </Card>
                    </Link>
                    {/* À côté du lien, pas dedans : un bouton dans un lien ouvrirait la matière. */}
                    {empty.includes(s) && (
                      <Button variant="ghost" className="text-muted-foreground hover:text-destructive absolute top-1/2 right-2 size-11 -translate-y-1/2 rounded-xl" disabled={busy} onClick={() => void askRemove(s, true)} aria-label={t("subjects.remove", { name: s.name })}>
                        <Trash2 className="size-5" />
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title={t("courseHub.add")}>
        <div className="h-[60vh]">
          <DocumentLibrary pickOnOpen activeId={null} subjectId={current && current.id !== NONE ? current.id : null} subjectName={current?.name ?? ""} onSelect={() => setAdding(false)} />
        </div>
      </Modal>
    </PageContainer>
  );
}

/** Créer et supprimer une matière, puis relire tout ce qui la montre. */
function useSubjectChanges() {
  const { t } = useT();
  const qc = useQueryClient();
  const creation = useMutation(subjectCreateOptions());
  const removal = useMutation(subjectRemoveOptions());
  const [busy, setBusy] = useState(false);
  const change = async (work: () => Promise<unknown>) => {
    setBusy(true);
    let ok = true;
    try {
      await work();
    } catch {
      ok = false;
      toast(t("courseHub.changeError"), "error");
    }
    // Même après un échec : une partie des matières a pu être supprimée.
    await Promise.all([courseVideosOptions().queryKey, subjectsListKey(), documentsListKey(), orpc.flashcards.decks.key()].map((queryKey) => qc.invalidateQueries({ queryKey })));
    setBusy(false);
    return ok;
  };
  return {
    busy,
    create: (name: string) => change(() => creation.mutateAsync({ name })),
    remove: (ids: string[]) =>
      change(async () => {
        for (const id of ids) await removal.mutateAsync({ id });
      }),
  };
}

function NewSubject({ onCreate, busy }: { onCreate: (name: string) => Promise<boolean>; busy: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  const close = () => {
    setOpen(false);
    setName("");
  };
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="bg-card h-11 rounded-xl px-5 font-semibold">
        <Plus className="size-4" /> {t("subjects.new")}
      </Button>
      <Modal open={open} onClose={close} title={t("subjects.new")}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() && !busy) void onCreate(name.trim()).then((ok) => ok && close());
          }}
        >
          <Input ref={field} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={t("subjects.namePlaceholder")} aria-label={t("programme.name")} className="h-11 text-base" />
          <Button type="submit" disabled={!name.trim() || busy} className="h-11 rounded-xl">
            {t("courseHub.create")}
          </Button>
        </form>
      </Modal>
    </>
  );
}

function Fact({ icon: Icon, n, label }: { icon: typeof BookOpen; n: number; label: string }) {
  if (n === 0) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-4" aria-hidden />
      <span>
        <strong className="text-foreground tabular-nums">{n}</strong> {label}
      </span>
    </span>
  );
}

type Doc = { id: string; title: string; kind: string; pageCount: number };

function SubjectView({ subject, name, upload, busy, onRemove }: { subject: { id: string; color: string; docs: Doc[]; videos: number; cards: number }; name: string; upload: React.ReactNode; busy: boolean; onRemove?: () => void }) {
  const { t, locale } = useT();
  const [viewer, setViewer] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const docs = [...subject.docs]
    .filter((d) => !q || d.title.toLowerCase().includes(q))
    // « Kapitel 2 » avant « Kapitel 10 ».
    .sort((a, b) => a.title.localeCompare(b.title, locale, { numeric: true }));
  const { code, label } = splitSubjectName(name);
  return (
    <>
      <Link to="/courses" className="on-photo text-muted-foreground hover:text-foreground mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium">
        <ArrowLeft className="size-4" /> {t("nav.myCourses")}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title={code} subtitle={label === code ? undefined : label} />
        {upload}
      </div>

      {(subject.cards > 0 || subject.videos > 0) && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          {subject.cards > 0 && <Door to={`/flashcards?fach=${encodeURIComponent(subject.id)}`} icon={GalleryVerticalEnd} title={t("courseHub.reviewCards")} text={`${subject.cards} ${t("courseHub.cards", { n: subject.cards })}`} />}
          {subject.videos > 0 && <Door to={`/videos?fach=${encodeURIComponent(subject.id)}`} icon={Clapperboard} title={t("courseHub.watchVideos")} text={`${subject.videos} ${t("courseHub.videos", { n: subject.videos })}`} />}
        </div>
      )}

      {subject.docs.length > 8 && (
        <label className="relative mb-4 block">
          <span className="sr-only">{t("courseHub.search")}</span>
          <Search aria-hidden className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("courseHub.search")} className="border-border bg-card h-11 w-full rounded-xl border pr-3 pl-9 text-sm" />
        </label>
      )}

      <div className="space-y-4">
        {KINDS.map(({ kind, icon: Icon }) => {
          const list = docs.filter((d) => (KINDS.some((k) => k.kind === d.kind) ? d.kind : "other") === kind);
          if (list.length === 0) return null;
          return (
            <Card key={kind} className="gap-0 py-0">
              <h2 className="flex items-center gap-2 border-b px-4 py-3 font-semibold">
                <Icon className="size-4 text-[#CA8A04]" aria-hidden /> {t(`courseHub.kind.${kind}`)}
                <span className="text-muted-foreground ml-auto text-sm font-normal tabular-nums">{list.length}</span>
              </h2>
              <ul className="divide-y">
                {list.map((d) => (
                  <li key={d.id} className="flex items-center gap-2 pr-3">
                    <button type="button" onClick={() => setViewer(d.id)} className="hover:bg-accent/60 min-w-0 flex-1 px-4 py-3 text-left">
                      <span className="block text-sm font-medium break-words">{d.title}</span>
                      <span className="text-muted-foreground text-xs">{t("library.pages", { count: d.pageCount })}</span>
                    </button>
                    <DocFlashcardsButton documentId={d.id} />
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
        {docs.length === 0 && <Card className="text-muted-foreground p-5 text-sm">{q ? t("courseHub.noMatch") : t("courseHub.noDocs")}</Card>}
      </div>
      {onRemove && (
        <Button variant="outline" className="bg-card hover:text-destructive mt-6 h-11 rounded-xl" disabled={busy} onClick={onRemove}>
          <Trash2 className="size-4" /> {t("subjects.remove", { name: code })}
        </Button>
      )}
      <DocumentViewer docId={viewer} onClose={() => setViewer(null)} />
    </>
  );
}

function Door({ to, icon: Icon, title, text }: { to: string; icon: typeof BookOpen; title: string; text: string }) {
  return (
    <Link to={to}>
      <Card className="hover:border-foreground/30 cursor-pointer flex-row items-center gap-3 p-4 transition-colors">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#FEF3C7] text-[#854D0E]">
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{title}</span>
          <span className="text-muted-foreground text-sm">{text}</span>
        </span>
        <ChevronRight className="text-muted-foreground size-5" />
      </Card>
    </Link>
  );
}
