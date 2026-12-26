import { useEffect, useRef, useState } from "react";
import { Maximize, Pause, Play, RotateCcw } from "lucide-react";
import { useT } from "@/i18n";
import { formatDuration, type ExplainerVideo } from "@/lib/explainer-video";
import { createStage, loadStageFonts, type Stage, type StageLayout } from "./conte-stage";

/** Les voix dont la licence (CC BY 4.0) demande de citer la source — voir api/video-engine/VOICES.md. */
const VOICE_CREDIT: Record<string, string> = { fr: "SIWIS (CC BY 4.0)" };

/**
 * Le lecteur d'une vidéo conte : la scène suit la voix, image par image. Rien
 * n'est rendu sur le serveur. Pause, avance et reprise passent par l'audio.
 */
export default function ContePlayer({ video, layout }: { video: ExplainerVideo; layout: StageLayout }) {
  const { t } = useT();
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [failed, setFailed] = useState(false);
  const total = video.durationMs / 1000;
  const conte = video.conte;

  useEffect(() => {
    if (!host.current || !conte) return;
    let stage: Stage | null = null;
    let frame = 0;
    let closed = false;
    void loadStageFonts().then(() => {
      if (closed || !host.current) return;
      stage = createStage(host.current, { film: conte.film, timing: conte.timing, durationMs: video.durationMs, textLanguage: conte.textLanguage, voiceLanguage: video.language, layout });
      let shown = -1;
      const tick = () => {
        const now = audio.current?.currentTime ?? 0;
        stage?.draw(now);
        if (Math.floor(now * 4) !== shown) {
          shown = Math.floor(now * 4);
          setSeconds(now);
        }
        frame = requestAnimationFrame(tick);
      };
      tick();
    });
    return () => {
      closed = true;
      cancelAnimationFrame(frame);
      stage?.destroy();
    };
  }, [conte, video.durationMs, video.language, layout]);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setPlaying(false));
    else a.pause();
  };
  const ended = !playing && seconds >= total - 0.6;
  const label = playing ? t("explainer.pause") : t("explainer.play");
  const Icon = playing ? Pause : ended ? RotateCcw : Play;

  return (
    <div ref={box} className="[&:fullscreen]:bg-background flex flex-col justify-center gap-2" data-slot="conte-player">
      {/* La voix est aussi écrite mot à mot dans la scène ; la piste sert aux lecteurs d'écran. */}
      <audio ref={audio} src={video.audioUrl || undefined} autoPlay preload="auto" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}>
        <track kind="captions" src={`/api/video/${video.id}/captions`} srcLang={video.language} label={video.language.toUpperCase()} />
      </audio>
      <button type="button" onClick={toggle} aria-label={label} className="focus-visible:ring-ring/50 border-border block w-full overflow-hidden rounded-xl border focus-visible:ring-[3px] focus-visible:outline-none">
        <div ref={host} />
      </button>
      <div className="flex items-center gap-2">
        <button type="button" onClick={toggle} aria-label={label} className="bg-primary text-primary-foreground focus-visible:ring-ring/50 grid size-11 shrink-0 place-items-center rounded-full focus-visible:ring-[3px] focus-visible:outline-none">
          <Icon className="size-5" aria-hidden />
        </button>
        <input
          type="range"
          min={0}
          max={total}
          step={0.1}
          value={Math.min(seconds, total)}
          onChange={(e) => {
            const next = Number(e.target.value);
            if (audio.current) audio.current.currentTime = next;
            setSeconds(next);
          }}
          aria-label={t("explainer.position")}
          aria-valuetext={formatDuration(seconds * 1000)}
          className="h-11 min-w-0 flex-1 [accent-color:var(--primary)]"
        />
        <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
          {formatDuration(seconds * 1000)} / {formatDuration(video.durationMs)}
        </span>
        {typeof document !== "undefined" && document.fullscreenEnabled && (
          <button type="button" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())} aria-label={t("explainer.fullscreen")} className="focus-visible:ring-ring/50 grid size-11 shrink-0 place-items-center rounded-full focus-visible:ring-[3px] focus-visible:outline-none">
            <Maximize className="size-5" aria-hidden />
          </button>
        )}
      </div>
      {video.conte?.voice !== "victoria" && VOICE_CREDIT[video.language] && (
        <p className="text-muted-foreground text-xs">
          {t("explainer.voiceBy")} {VOICE_CREDIT[video.language]}
        </p>
      )}
      {failed && (
        <p className="text-destructive text-sm" role="alert">
          {t("explainer.errorAudio")}
        </p>
      )}
    </div>
  );
}
