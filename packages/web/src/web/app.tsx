import { publicRoutes } from "./pages/public-routes";
import { Route, Switch, Redirect, useLocation, useSearch } from "wouter";
import { PageTransition } from "./components/page-transition";
import LegalPage from "@/pages/legal";
import SecurityPage from "@/pages/security";
import LandingPage from "@/pages/landing";
import ResetPasswordPage from "@/pages/reset-password";
import { ErrorBoundary, installGlobalErrorReporting } from "@/components/error-boundary";
import { Loader2 } from "lucide-react";
import { Provider } from "./components/provider";
import { AppLayout } from "./components/layout";
import { useUserStore } from "./stores/user";
import { authClient } from "./lib/auth";
import { LogoMark } from "./components/logo";
import OnboardingPage from "./pages/onboarding";
import LoginPage from "./pages/login";
import TodayPage from "./pages/today";
import ProgrammePage from "./pages/programme";
import { Suspense, useEffect, useLayoutEffect, useState, type ComponentType } from "react";
import { hydrateProfile } from "./lib/profile-sync";
import { AdminGate } from "./components/admin-gate";
import { useQueryClient } from "@tanstack/react-query";
import { identifyUser } from "./lib/analytics";
import { AnalyticsConsent } from "./components/analytics-consent";
import { OfflineBanner } from "./components/offline-banner";
import { captureReferralFromUrl, redeemPendingReferral } from "./lib/referral-link";
import { toast } from "./stores/toast";
import { useT } from "@/i18n";
import { safeLazy } from "@/lib/lazy-import";

// Un lien de parrainage (/?ref=…) est noté dès l'arrivée, avant toute connexion.
captureReferralFromUrl();

/**
 * Performance (audit du 5 nov. 2026) : seules les pages d'entrée — Dashboard,
 * connexion, onboarding, landing, mentions légales — sont dans le bundle
 * initial. Les autres se chargent à la première visite. Avant, le chat
 * (2 200 lignes), l'admin et l'examen pesaient sur l'ouverture du Dashboard.
 */
function lazyPage<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  // safeLazy : un morceau de code manquant ne fait plus planter la page (lib/lazy-import.ts).
  const Page = safeLazy(load);
  return function LazyPage(props: P) {
    return (
      <Suspense fallback={<PageFallback />}>
        <Page {...props} />
      </Suspense>
    );
  };
}

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="text-muted-foreground size-6 animate-spin" />
    </div>
  );
}

const VirtualClassroom = lazyPage(() => import("@/components/virtual-classroom"));
const ChatPage = lazyPage(() => import("./pages/chat"));
const DictionaryPage = lazyPage(() => import("./pages/dictionary"));
const DnaPage = lazyPage(() => import("./pages/dna"));
const ExercisesPage = lazyPage(() => import("./pages/exercises"));
/** L'ancien tableau de bord complet : « Vue d'ensemble », dans « Plus ». */
const DashboardPage = lazyPage(() => import("./pages/dashboard"));
/** « Mes cours » : une case par matière (26 déc. 2026). */
const CoursesPage = lazyPage(() => import("./pages/courses"));
const FlashcardsPage = lazyPage(() => import("./pages/flashcards"));
const VideosPage = lazyPage(() => import("./pages/videos"));
// Explorateur 3D : Three.js ne se charge qu'à l'ouverture de cette page.
const ExplorerPage = lazyPage(() => import("./pages/explorer"));
// Mini-jeu : Phaser ne se charge qu'à l'ouverture de cette page.
const MiniGamePage = lazyPage(() => import("./pages/minigame"));
// Fall-Check : des cas tirés d'un document de l'étudiant.
const FallCheckPage = lazyPage(() => import("./pages/fall-check"));
const FormulasPage = lazyPage(() => import("./pages/formulas"));
const ExamPage = lazyPage(() => import("./pages/exam"));
const SettingsPage = lazyPage(() => import("./pages/settings"));
const PricingPage = lazyPage(() => import("./pages/pricing"));
const CreditsPage = lazyPage(() => import("./pages/credits"));
const InvitePage = lazyPage(() => import("./pages/invite"));
const AdminPage = lazyPage(() => import("./pages/admin"));
const AdminAnalyticsPage = lazyPage(() => import("./pages/admin-analytics"));
const AdminFeedbackPage = lazyPage(() => import("./pages/admin-feedback"));
const AdminRetentionPage = lazyPage(() => import("./pages/admin-retention"));
const AdminVideoDemoPage = lazyPage(() => import("./pages/admin-video-demo"));
const ProfessorsPage = lazyPage(() => import("./pages/professors"));

function RootRedirect() {
  const onboarded = useUserStore((s) => s.onboarded);
  return <Redirect to={onboarded ? "/dashboard" : "/onboarding"} />;
}

/**
 * /login?redirect=/landing : la page de connexion est rendue par <Gate /> tant
 * qu'il n'y a pas de session. Dès que la session existe, on arrive ici et on
 * renvoie vers `redirect`. Chemin interne uniquement (« /x », jamais « //x »
 * ni « /\x ») : sinon n'importe quel lien pourrait rediriger hors du site.
 */
function LoginRedirect() {
  const target = new URLSearchParams(useSearch()).get("redirect");
  const safe = !!target && target.startsWith("/") && !/^\/[/\\]/.test(target);
  return safe ? <Redirect to={target} /> : <RootRedirect />;
}

function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <LogoMark className="size-12 animate-pulse" />
      <Loader2 className="text-muted-foreground size-5 animate-spin" />
    </div>
  );
}

function AuthedApp() {
  const [location] = useLocation();
  const { t } = useT();
  // Un code de parrainage reçu par lien (/?ref=…) est appliqué une fois connecté (lib/referral-link.ts).
  useEffect(() => {
    void redeemPendingReferral((n) => toast(t("invite.redeemed", { n })));
  }, [t]);
  return (
    <Switch>
      <Route path="/" component={RootRedirect} />
      <Route path="/login" component={LoginRedirect} />
      <Route path="/onboarding" component={OnboardingPage} />
      <Route path="/exam" component={ExamPage} />
      <Route>
        <ErrorBoundary area="app">
        <AppLayout>
          {/* Une page qui plante n'emporte plus la barre latérale : seule la
              zone de la page affiche l'écran de secours ; changer de page
              réessaie (resetKey). La barrière « app » reste le dernier filet. */}
          <ErrorBoundary area="page" resetKey={location}>
          <PageTransition location={location}>
          <Switch>
            <Route path="/dashboard" component={TodayPage} />
            <Route path="/overview" component={DashboardPage} />
            <Route path="/courses" component={CoursesPage} />
            <Route path="/chat" component={ChatPage} />
            <Route path="/dictionary" component={DictionaryPage} />
            <Route path="/dna" component={DnaPage} />
            {/* Le programme guidé jusqu'aux Klausuren : l'étudiant saisit ses
                matières, le serveur calcule le calendrier (routes/programme.ts). */}
            <Route path="/programme" component={ProgrammePage} />
            <Route path="/exercises" component={ExercisesPage} />
            <Route path="/flashcards" component={FlashcardsPage} />
            {/* Vidéos de cours par Fach et chapitre, et la copie depuis 9/9 (api/videos/routes.ts). */}
            <Route path="/videos" component={VideosPage} />
            <Route path="/explorer" component={ExplorerPage} />
            <Route path="/minigame" component={MiniGamePage} />
            <Route path="/fall-check" component={FallCheckPage} />
            {/* Arcade : le Fall-Check chronométré, avec Bestenliste (pages/fall-check.tsx). */}
            <Route path="/arcade" component={FallCheckPage} />
            <Route path="/formulas" component={FormulasPage} />
            <Route path="/settings" component={SettingsPage} />
            <Route path="/pricing" component={PricingPage} />
            {/* Séparée de /pricing : le mur du quota tombe sur quelqu'un qui
                révise, et qui veut dix questions ce soir — pas un abonnement. */}
            <Route path="/credits" component={CreditsPage} />
            <Route path="/invite" component={InvitePage} />
            <Route path="/professors" component={ProfessorsPage} />
            {/* Serverseitig durch die Admin-Rolle geschützt, nicht durch Verstecken. */}
            {/* Rien de l'administration n'est monté avant le « oui » du serveur (AdminGate). */}
            <Route path="/admin/analytics">{() => <AdminGate><AdminAnalyticsPage /></AdminGate>}</Route>
            <Route path="/admin/feedback">{() => <AdminGate><AdminFeedbackPage /></AdminGate>}</Route>
            <Route path="/admin/retention">{() => <AdminGate><AdminRetentionPage /></AdminGate>}</Route>
            <Route path="/admin/video-demo">{() => <AdminGate><AdminVideoDemoPage /></AdminGate>}</Route>
            <Route path="/admin">{() => <AdminGate><AdminPage /></AdminGate>}</Route>
            <Route component={RootRedirect} />
          </Switch>
          </PageTransition>
          </ErrorBoundary>
        </AppLayout>
        </ErrorBoundary>
      </Route>
    </Switch>
  );
}

/**
 * Le serveur n'envoie la landing pré-rendue sur `/` qu'à une requête sans
 * cookie de session (src/__server.ts). Lu AVANT le premier rendu de React,
 * qui remplace ce contenu : dans ce cas, pendant la vérification de session,
 * on garde la landing à l'écran plutôt qu'un écran de chargement.
 */
const ROOT_PRERENDERED =
  typeof document !== "undefined" && document.getElementById("root")?.dataset.prerendered === "/";

function Gate() {
  const { data: session, isPending } = authClient.useSession();
  const [location] = useLocation();
  // ID pseudonyme pour l'analyse (no-op sans consentement). Jamais l'e-mail.
  const userId = session?.user.id;
  useEffect(() => identifyUser(userId), [userId]);
  // Le profil local (localStorage) est rattaché au compte connecté AVANT le
  // premier rendu de l'app : un autre compte sur le même appareil repart d'un
  // profil vide, et le cache des requêtes du compte précédent est jeté.
  const email = session?.user.email;
  const qc = useQueryClient();
  const ownerId = useUserStore((s) => s.ownerId);
  useLayoutEffect(() => {
    if (!userId || ownerId === userId) return;
    if (ownerId) qc.clear();
    useUserStore.getState().claim(userId, email);
  }, [userId, email, ownerId, qc]);
  // Le profil d'études suit le compte : il est lu sur le serveur à la
  // connexion. Sur un appareil qui a déjà le profil de ce compte, l'app
  // s'affiche tout de suite ; sur un appareil neuf, on attend la réponse
  // (2,5 s au plus) pour ne pas renvoyer l'étudiant vers l'onboarding.
  const hasLocalProfile = useUserStore((s) => s.onboarded || !!s.profile.degree);
  const [profileReadyFor, setProfileReadyFor] = useState<string | null>(null);
  useEffect(() => {
    if (!userId || ownerId !== userId) return;
    let live = true;
    const done = () => live && setProfileReadyFor(userId);
    const timeout = setTimeout(done, 2500);
    void hydrateProfile(userId).finally(done);
    return () => {
      live = false;
      clearTimeout(timeout);
    };
  }, [userId, ownerId]);
  // `/` sans session : la page d'accueil publique (robots et AdSense la
  // lisent aussi). Connecté : AuthedApp renvoie vers le Dashboard.
  const atRoot = location === "/";
  if (isPending) return atRoot && ROOT_PRERENDERED ? <LandingPage /> : <LoadingScreen />;
  if (!session) return atRoot ? <LandingPage /> : <LoginPage />;
  // Tant que le profil local n'est pas rattaché à ce compte, on n'affiche rien de lui.
  if (ownerId !== userId) return <LoadingScreen />;
  if (!hasLocalProfile && profileReadyFor !== userId) return <LoadingScreen />;
  return <AuthedApp />;
}

installGlobalErrorReporting();

function App() {
  return (
    <Provider>
      {/* ── Routes publiques ────────────────────────────────────────────────
          Montées AVANT <Gate />, qui renvoie l'écran de connexion dès qu'il
          n'y a pas de session.

          • Les mentions légales : § 5 DDG exige que l'Impressum soit
            « unmittelbar erreichbar » — joignable sans détour, donc sans
            connexion. Derrière un mur de connexion, l'obligation n'est pas
            remplie.

          • La réinitialisation du mot de passe : on arrive dessus DÉCONNECTÉ,
            par un lien reçu par e-mail. Placée dans la zone authentifiée, elle
            ne s'ouvrait jamais — le lien renvoyait à la page de connexion, et
            personne ne pouvait changer son mot de passe. */}
      <Switch>
        <Route path="/impressum">{() => <LegalPage doc="impressum" />}</Route>
        <Route path="/datenschutz">{() => <LegalPage doc="datenschutz" />}</Route>
        <Route path="/widerruf">{() => <LegalPage doc="widerruf" />}</Route>
        <Route path="/agb">{() => <LegalPage doc="agb" />}</Route>
        {/* Sécurité & RGPD : lisible AVANT de créer un compte. */}
        <Route path="/security" component={SecurityPage} />
        <Route path="/reset-password" component={ResetPasswordPage} />
        {/* Page de vente : publique, un visiteur sans compte doit la voir. */}
        <Route path="/landing" component={LandingPage} />
        {/* Accueil par langue et pages par sujet, pour Google (data/seo/routes.ts). */}
        {publicRoutes}
        {/* TEMPORAIRE : maquette « Digitaler Hörsaal », sans données. */}
        <Route path="/classroom" component={VirtualClassroom} />
        <Route>
          <Gate />
        </Route>
      </Switch>
      <OfflineBanner />
      <AnalyticsConsent />
    </Provider>
  );
}

export default App;
