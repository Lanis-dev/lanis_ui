import DemoPreview from './DemoPreview';
import LandingImage from './LandingImage';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../seo/SEO';
import AppIcon from '../AppIcon';
import { homepageAPI } from '../../services/api';
import type { HomepageUserMapResponse } from '../../types';
import UptimePreview from '../status/UptimePreview';
import { hasSchoolCoordinates } from './schoolMapCoordinates';
import {
  BookOpenIcon,
  ChatBubbleLeftRightIcon,
  ArrowPathIcon,
  ArrowRightIcon,
  ClockIcon,
  UserIcon,
  MapPinIcon,
} from '@heroicons/react/24/outline';

const FeatureRow: React.FC<{
  title: string; desc: React.ReactNode; reversed?: boolean; imagePath?: string; children?: React.ReactNode;
}> = ({ title, desc, reversed, imagePath, children }) => (
  <div className={`flex flex-col ${reversed ? 'md:flex-row-reverse' : 'md:flex-row'} items-center gap-6 md:gap-20`}>
    <div className="w-full flex-1">
      <h2 className="mb-3 text-2xl font-bold tracking-tight text-surface-900 dark:text-surface-100 md:text-3xl">{title}</h2>
      <div className="max-w-md leading-relaxed text-surface-600 dark:text-surface-400">{desc}</div>
    </div>
    <div className="flex-1 w-full">
      <div className="w-full aspect-[4/3] rounded-3xl bg-[#f5f5f2] dark:bg-surface-900 border border-black/[0.03] dark:border-white/[0.07] flex items-center justify-center overflow-hidden">
        {imagePath ? (
          <div className="w-full h-full select-none"><LandingImage src={imagePath} loading="lazy" decoding="async" alt={title} className="w-full h-full object-cover" /></div>
        ) : children}
      </div>
    </div>
  </div>
);

/* ─── Mockup: Stundenplan mit Hausaufgaben (Design aus Timetable.tsx) ─── */

const TimetableMock: React.FC = () => (
  <div className="w-full h-full p-4 sm:p-8 flex items-center justify-center">
    <section className="card !p-0 overflow-hidden w-full max-w-sm ring-2 ring-primary-500/10 !border-primary-300 dark:!border-primary-700">
      <div className="border-b px-4 py-3 bg-primary-50 dark:bg-primary-950/60">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-surface-900 dark:text-white">Montag</p>
          <span className="badge badge-primary">Heute</span>
        </div>
        <p className="mt-0.5 text-xs text-surface-500">24. August</p>
      </div>
      <div className="space-y-2 p-3">
        <article className="rounded-xl border p-3 bg-white dark:bg-surface-900">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-surface-900 dark:text-white">Mathematik</p>
              <p className="text-xs text-surface-500">GK</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="badge badge-surface">1–2 Std.</span>
            </div>
          </div>
          <div className="space-y-1 text-xs text-surface-500 dark:text-surface-400">
            <p className="flex items-center gap-1.5"><ClockIcon className="h-3.5 w-3.5" />08:00 – 09:30</p>
            <p className="flex items-center gap-1.5"><UserIcon className="h-3.5 w-3.5" />Wb</p>
            <p className="flex items-center gap-1.5"><MapPinIcon className="h-3.5 w-3.5" />A12</p>
          </div>
          <div className="mt-3 p-2.5 rounded-lg border-l-4 border-secondary-400 bg-secondary-50 dark:border-secondary-500 dark:bg-secondary-950/35">
            <div className="flex items-center justify-between gap-1 font-semibold text-[11px] text-secondary-800 dark:text-secondary-200">
              <span className="flex items-center gap-1"><BookOpenIcon className="h-3.5 w-3.5" />Hausaufgabe · nächste Stunde</span>
              <span className="flex items-center gap-0.5 text-secondary-700 dark:text-secondary-300">Offen</span>
            </div>
            <div className="mt-1.5 space-y-1">
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-secondary-900 dark:text-secondary-100">S. 34, Nr. 3–5</p>
            </div>
          </div>
        </article>
      </div>
    </section>
  </div>
);

/* ─── Mockup: Push-Benachrichtigungen ─── */

const NotificationsMock: React.FC = () => (
  <div className="w-full h-full p-4 sm:p-8 flex flex-col items-center justify-center gap-2.5">
    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-surface-900 border border-black/[0.05] dark:border-white/[0.08] shadow-soft-md p-3.5 flex gap-3">
      <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
        <ChatBubbleLeftRightIcon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-semibold text-[#111] dark:text-surface-100">Lanis</span>
          <span className="text-[10px] text-[#999] dark:text-surface-500">jetzt</span>
        </div>
        <div className="text-xs font-medium text-[#333] dark:text-surface-200 mt-0.5">Neue Nachricht von Frau Weber</div>
        <div className="text-[11px] text-[#888] dark:text-surface-500 truncate">Elternabend morgen, 19 Uhr, Aula …</div>
      </div>
    </div>
    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-surface-900 border border-black/[0.05] dark:border-white/[0.08] shadow-soft-md p-3.5 flex gap-3">
      <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
        <ArrowPathIcon className="w-5 h-5" />
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-xs font-semibold text-[#111] dark:text-surface-100">Lanis</span>
          <span className="text-[10px] text-[#999] dark:text-surface-500">vor 12 Min.</span>
        </div>
        <div className="text-xs font-medium text-[#333] dark:text-surface-200 mt-0.5">Vertretungsplan geändert</div>
        <div className="text-[11px] text-[#888] dark:text-surface-500 truncate">5. Stunde: Mathe entfällt · Hr. Müller</div>
      </div>
    </div>
  </div>
);

/* ─── Live map: Schulen, die Lanis nutzen ─── */

const OpenStreetSchoolMap = React.lazy(() => import('./OpenStreetSchoolMap'));
const formatCount = new Intl.NumberFormat('de-DE');

const growthDescription = (data: HomepageUserMapResponse) => {
  const schoolCount = data.known_schools;
  const userCount = data.known_users;
  const schoolText = schoolCount === 1 ? 'einer Schule' : `${formatCount.format(schoolCount)} Schulen`;
  const accountText = userCount === 1 ? 'einem Konto' : `${formatCount.format(userCount)} Konten`;
  return `Lanis wird an ${schoolText} mit ${accountText} genutzt.`;
};

type SchoolMapState =
  | { status: 'loading' }
  | { status: 'ready'; data: HomepageUserMapResponse }
  | { status: 'error' };

const SchoolMapPanel: React.FC<{ state: SchoolMapState }> = ({ state }) => {
  const [mapAllowed, setMapAllowed] = useState(false);

  if (state.status !== 'ready') {
    return (
      <div className="h-full w-full p-8 flex flex-col items-center justify-center text-center" role="status" aria-live="polite">
        <MapPinIcon className="h-8 w-8 text-primary-500/70" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-[#444] dark:text-surface-200">
          {state.status === 'loading' ? 'Schulkarte wird geladen' : 'Schulkarte ist gerade nicht verfügbar'}
        </p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#888] dark:text-surface-500">
          {state.status === 'loading'
            ? 'Die aktuellen Schulstandorte werden abgerufen.'
            : 'Die Live-Daten konnten nicht geladen werden. Bitte versuche es später erneut.'}
        </p>
      </div>
    );
  }

  const hasMappableSchool = state.data.schools.some(hasSchoolCoordinates);
  if (!hasMappableSchool) {
    return (
      <div className="h-full w-full p-8 flex flex-col items-center justify-center text-center" role="status">
        <MapPinIcon className="h-8 w-8 text-primary-500/70" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-[#444] dark:text-surface-200">Keine Standorte verfügbar</p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#888] dark:text-surface-500">
          Derzeit liegen für keine bekannte Schule Kartenkoordinaten vor.
        </p>
      </div>
    );
  }

  if (!mapAllowed) {
    return (
      <div className="h-full w-full p-8 flex flex-col items-center justify-center text-center">
        <MapPinIcon className="h-8 w-8 text-primary-500/70" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-[#444] dark:text-surface-200">Schulstandorte auf OpenStreetMap</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#888] dark:text-surface-500">
          Beim Laden stellt dein Browser eine Verbindung zu OpenStreetMap her. Dabei werden technische Verbindungsdaten und die Adresse dieser Seite übermittelt.
        </p>
        <button
          type="button"
          className="mt-4 rounded-xl bg-primary-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-500"
          onClick={() => setMapAllowed(true)}
        >
          Karte laden
        </button>
        <Link to="/privacy-policy" className="mt-3 text-[11px] text-[#999] underline underline-offset-2 hover:text-[#666] dark:text-surface-500 dark:hover:text-surface-300">
          Hinweise zum Datenschutz
        </Link>
      </div>
    );
  }

  return <React.Suspense fallback={<p role="status">Schulkarte wird geladen</p>}><OpenStreetSchoolMap schools={state.data.schools} /></React.Suspense>;
};

const variants = [
  { name: 'Übersicht', copyLayout: 'pt-10 pb-8 md:pt-16 md:pb-10' },
  { name: 'Nebeneinander', copyLayout: 'pt-10 pb-8 lg:py-0' },
  { name: 'Module entdecken', copyLayout: 'pt-10 pb-8 text-center md:pt-16 [&>p]:mx-auto [&>div]:justify-center' },
];

const demoViews = [
  { label: 'Übersicht', path: '/demo/dashboard' },
  { label: 'Stundenplan', path: '/demo/timetable' },
  { label: 'Vertretungsplan', path: '/demo/vertretungsplan' },
] as const;

const HOME_TITLE = 'App für das Schulportal Hessen';
const HOME_DESCRIPTION = 'Lanis bringt Stundenplan, Vertretungsplan, Hausaufgaben und Nachrichten aus dem Schulportal Hessen an einen Ort. Probiere die App ohne Anmeldung aus.';

interface LandingpageProps {
  hero?: React.ReactNode;
  seo?: { title: string; description: string; path: string; noindex?: boolean; structuredData?: Record<string, unknown> };
}

const Landingpage: React.FC<LandingpageProps> = ({ hero, seo }) => {
  const [variantIndex, setVariantIndex] = useState(0);
  const [demoView, setDemoView] = useState<(typeof demoViews)[number]>(demoViews[0]);
  const [schoolMap, setSchoolMap] = useState<SchoolMapState>({ status: 'loading' });
  const variant = variants[variantIndex];
  const split = variantIndex === 1;
  const showModules = variantIndex === 2;

  useEffect(() => {
    const controller = new AbortController();

    homepageAPI.getUserMap(controller.signal)
      .then((response) => {
        if (!response.success) throw new Error('The homepage user map request was not successful.');
        setSchoolMap({ status: 'ready', data: response });
      })
      .catch(() => {
        if (!controller.signal.aborted) setSchoolMap({ status: 'error' });
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen bg-[#fcfcf9] text-surface-900 dark:bg-surface-950 dark:text-surface-100">
      <SEO
        title={seo?.title ?? HOME_TITLE}
        description={seo?.description ?? HOME_DESCRIPTION}
        path={seo?.path ?? '/'}
        noindex={seo?.noindex}
        structuredData={seo?.structuredData}
        titleOrder={seo ? 'title-first' : 'site-first'}
      />

      {!hero && (
        <nav aria-label="Hauptnavigation" className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-6">
          <Link to="/" className="flex items-center gap-2.5 text-sm font-semibold">
            <AppIcon alt="" className="h-7 w-7 rounded-lg" />
            Lanis
          </Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <Link to="/schulen" className="text-sm font-medium text-surface-600 hover:text-surface-900 dark:text-surface-300 dark:hover:text-white">Schulen</Link>
            <Link to="/login" className="btn btn-secondary">Anmelden</Link>
          </div>
        </nav>
      )}
      <main>
        {hero ? <>{hero}<DemoPreview /></> : (
          <section aria-label="Lanis für das Schulportal Hessen" className={`mx-auto max-w-6xl px-6 pb-16 md:pb-24 ${split ? 'lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-10 lg:pt-12' : ''}`}>
            <div className={variant.copyLayout}>
              <h1 className={`font-bold leading-[1.04] tracking-tight ${split ? 'text-[clamp(2.4rem,5vw,3.8rem)]' : 'text-[clamp(2.4rem,6vw,5rem)]'}`}>
                Lanis für das <span className="block text-primary-700 dark:text-primary-400">Schulportal Hessen</span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-surface-600 dark:text-surface-400 sm:text-lg">
                Stundenplan, Vertretungsplan, Hausaufgaben und Nachrichten an einem Ort. Die Demo zeigt dir Lanis mit Beispieldaten.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/login" className="btn btn-primary">Mit Schulportal-Konto anmelden</Link>
                <Link to="/demo/dashboard" className="btn btn-secondary">Demo ohne Anmeldung öffnen</Link>
              </div>
            </div>

            <div className="min-w-0">
              {showModules && (
                <div role="group" aria-label="Demo-Modul wählen" className="mb-3 flex flex-wrap justify-center gap-2">
                  {demoViews.map((view) => (
                    <button
                      key={view.path}
                      type="button"
                      aria-pressed={demoView.path === view.path}
                      className={`btn !px-2.5 sm:!px-4 ${demoView.path === view.path ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setDemoView(view)}
                    >
                      {view.label}
                    </button>
                  ))}
                </div>
              )}
              <DemoPreview
                inline
                path={showModules ? demoView.path : undefined}
                label={showModules ? demoView.label : undefined}
                compact={split}
              />
            </div>
          </section>
        )}

        {/* ═══ Feature Rows ═══ */}
        <section className="max-w-6xl mx-auto px-6 pb-20 space-y-16 md:pb-28 md:space-y-24">
          <FeatureRow
            title="Zugriff bei Schulportal-Störungen"
            desc="Bereits geladene Inhalte kannst du bei einer Störung bis zu 24 Stunden lang weiter ansehen."
          >
            <UptimePreview />
          </FeatureRow>
          <FeatureRow
            title="Schulen, an denen Lanis genutzt wird"
            reversed
            desc={schoolMap.status === 'ready' ? (
              <p>{growthDescription(schoolMap.data)}</p>
            ) : (
              <p>
                {schoolMap.status === 'loading'
                  ? 'Die Nutzungszahlen werden geladen.'
                  : 'Die Nutzungszahlen sind gerade nicht verfügbar.'}
              </p>
            )}
          >
            <SchoolMapPanel state={schoolMap} />
          </FeatureRow>
          <FeatureRow
            title="Hausaufgaben im Stundenplan"
            desc="Im Stundenplan siehst du, welche Hausaufgaben bis zur nächsten Stunde fällig sind. Erledigte Aufgaben kannst du direkt abhaken."
          >
            <TimetableMock />
          </FeatureRow>
          <FeatureRow
            title="Benachrichtigungen für Nachrichten und Vertretungen"
            desc="Aktiviere Push-Benachrichtigungen in den Einstellungen. Dann kann Lanis dich über neue Nachrichten und Änderungen im Vertretungsplan informieren, auch wenn du Lanis gerade geschlossen hast."
            reversed
          >
            <NotificationsMock />
          </FeatureRow>
          <FeatureRow
            imagePath="/landing/themes.png"
            title="Dunkelmodus und Farben"
            desc="Wähle zwischen hellem und dunklem Design und passe die Farben an."
            reversed
          />
          <FeatureRow
            imagePath="/landing/navigation.png"
            title="Suche und Schnellzugriff"
            desc="Hefte häufig genutzte Schulportal-Module im Menü an oder finde sie über die Suche."
          />
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-20">
          <div className="rounded-3xl border border-surface-200 bg-surface-50 p-7 dark:border-surface-800 dark:bg-surface-900 sm:p-12">
            <h2 className="mb-3 text-2xl font-bold tracking-tight md:text-3xl">Wie melde ich mich bei Lanis an?</h2>
            <p className="mb-6 max-w-2xl leading-relaxed text-surface-600 dark:text-surface-400">
              Lanis ist eine inoffizielle App für das Schulportal Hessen. Wähle deine Schule aus und melde dich mit deinen bestehenden Schulportal-Zugangsdaten an.
            </p>
            <Link to="/schulen" className="btn btn-secondary">Schule in Hessen finden</Link>
          </div>
        </section>
      </main>

      {/* ═══ Footer ═══ */}
      <footer className="max-w-6xl mx-auto px-6 pb-24 text-center flex flex-wrap items-center justify-center gap-4">
        <Link to="/status" className="text-xs text-surface-500 hover:text-surface-700 dark:hover:text-surface-300">Status</Link>
        <Link to="/impressum" className="text-[11px] text-[#bbb] dark:text-surface-500 hover:text-[#888] dark:hover:text-surface-300 transition-colors">
          Impressum
        </Link>
        <Link to="/privacy-policy" className="text-[11px] text-[#bbb] dark:text-surface-500 hover:text-[#888] dark:hover:text-surface-300 transition-colors">
          Datenschutz
        </Link>
        <Link to="/terms-of-service" className="text-[11px] text-[#bbb] dark:text-surface-500 hover:text-[#888] dark:hover:text-surface-300 transition-colors">Nutzungsbedingungen</Link>
        <Link to="/set-custom-backend" className="text-[11px] text-[#bbb] dark:text-surface-500 hover:text-[#888] dark:hover:text-surface-300 transition-colors">
          Eigenes Backend
        </Link>
      </footer>
      {!hero && (
        <button
          type="button"
          className="btn btn-secondary fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-40 gap-2 shadow-sm"
          onClick={() => {
            setVariantIndex((index) => (index + 1) % variants.length);
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}
          aria-label="Nächste Startseitenvariante"
        >
          <span aria-live="polite">{variantIndex + 1}/{variants.length} · {variant.name}</span>
          <ArrowRightIcon className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

export default Landingpage;
