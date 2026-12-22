import { lazy, Suspense, useState } from "react";
import { NotebookPen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import type { HandNoteCard } from "./hand-note-dialog";

// Fenêtre chargée au premier clic : roughjs, KaTeX et la police manuscrite ne pèsent pas sur le reste de l'app.
const HandNoteDialog = lazy(() => import("./hand-note-dialog"));

/** Bouton « Note manuscrite » d'une carte (repris de 9/9). `compact` : icône seule sur téléphone. */
export function HandNoteButton({ card, compact = false }: { card: HandNoteCard; compact?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const label = t("handnote.make");
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          setMounted(true);
          setOpen(true);
        }}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        aria-haspopup="dialog"
      >
        <NotebookPen aria-hidden className="size-4" />
        {compact ? <span className="hidden sm:inline">{t("handnote.short")}</span> : label}
      </Button>
      {mounted ? (
        <Suspense fallback={null}>
          <HandNoteDialog open={open} onOpenChange={setOpen} card={card} />
        </Suspense>
      ) : null}
    </>
  );
}
