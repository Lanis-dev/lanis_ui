import { ChartBarIcon } from '@heroicons/react/24/outline';
import { Skeleton, SkeletonRegion } from './Skeleton';

export const FileStorageSkeleton = () => (
  <SkeletonRegion label="Dateispeicher wird geladen">
    <section className="mb-6">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-surface-500 dark:text-surface-400">
        Ordner
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="card flex items-start gap-3">
            <Skeleton className="mt-0.5 h-6 w-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex h-6 items-center"><Skeleton className={`h-3.5 ${i % 2 === 0 ? 'w-32' : 'w-24'}`} /></div>
              <div className="mt-1 flex h-5 items-center"><Skeleton className="h-3 w-36" /></div>
            </div>
            <Skeleton className="mt-0.5 h-4 w-4 shrink-0" />
          </div>
        ))}
      </div>
    </section>
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-surface-500 dark:text-surface-400">
        Dateien
      </h2>
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="card flex items-start gap-3">
            <Skeleton className="h-10 w-10 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex h-6 items-center"><Skeleton className={`h-3.5 ${i % 2 === 0 ? 'w-48' : 'w-36'}`} /></div>
              <div className="mt-1 flex h-4 items-center"><Skeleton className="h-2.5 w-24" /></div>
            </div>
            <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
          </div>
        ))}
      </div>
    </section>
  </SkeletonRegion>
);

export const FileDistributionSkeleton = () => (
  <SkeletonRegion label="Verteilte Dateien werden geladen">
    <div className="space-y-8">
      {[0, 1].map((i) => (
        <section
          key={i}
          className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-5"
        >
          <div className="flex items-center gap-2.5 md:block">
            <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
            <Skeleton className="h-5 w-28 md:mt-2" />
          </div>
          <div className="min-w-0 rounded-2xl border border-surface-200 bg-white p-4 shadow-soft dark:border-surface-800 dark:bg-surface-900 sm:p-5">
            <div className="flex h-6 items-center"><Skeleton className="h-4 w-48" /></div>
            <div className="mt-1 flex h-4 items-center"><Skeleton className="h-2.5 w-32" /></div>
            <div className="mt-3 flex h-6 items-center"><Skeleton className={`h-3 ${i === 0 ? 'w-11/12' : 'w-3/4'}`} /></div>
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-surface-200 bg-surface-50 p-2.5 dark:border-surface-700 dark:bg-surface-950/60">
              <Skeleton className="h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-2.5 w-16" />
              </div>
              <Skeleton className="h-10 w-10 shrink-0 rounded-xl sm:w-36" />
            </div>
          </div>
        </section>
      ))}
    </div>
  </SkeletonRegion>
);

export const VideoRoomsSkeleton = () => (
  <SkeletonRegion label="Videoräume werden geladen">
    <div className="mb-3 flex h-5 items-center"><Skeleton className="h-3.5 w-48" /></div>
    <div className="space-y-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 max-w-full sm:flex-1">
              <div className="flex h-6 items-center"><Skeleton className={`h-4 ${i === 1 ? 'w-36' : 'w-48'}`} /></div>
              <div className="mt-1 flex h-5 items-center"><Skeleton className="h-3 w-32" /></div>
              <div className="mt-1 flex h-5 items-center"><Skeleton className="h-3 w-24" /></div>
            </div>
            {i === 0 && <Skeleton className="h-10 w-36 shrink-0 rounded-xl" />}
          </div>
        </div>
      ))}
    </div>
  </SkeletonRegion>
);

export const SubstitutionPlanSkeleton = () => (
  <SkeletonRegion label="Vertretungsplan wird geladen">
    <div className="mb-4 flex gap-2 overflow-hidden pb-1">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-10 w-32 shrink-0 rounded-xl" />
      ))}
    </div>
    <div className="mb-5 flex h-4 items-center"><Skeleton className="h-3 w-64" /></div>
    <div className="mb-5 flex items-center gap-2">
      <span className="text-sm font-medium text-surface-600 dark:text-surface-300">
        Klasse
      </span>
      <Skeleton className="h-10 w-36" />
    </div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card !p-0 overflow-hidden">
          <div className="flex items-start justify-between gap-3 border-b border-surface-100 bg-surface-50 px-4 py-3 dark:border-surface-800 dark:bg-surface-800/50">
            <div className="min-w-0">
              <div className="flex h-4 items-center"><Skeleton className="h-2.5 w-20" /></div>
              <div className="mt-0.5 flex h-6 items-center"><Skeleton className={`h-4 ${i === 1 ? 'w-24' : 'w-32'}`} /></div>
            </div>
            <Skeleton className="h-6 w-12 shrink-0 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4">
            {['Klasse', 'Raum', 'Lehrkraft', 'Vertretung', 'Lerngruppe'].map(
              (label) => (
                <div key={label}>
                  <p className="text-xs text-surface-500 dark:text-surface-400">
                    {label}
                  </p>
                  <div className="mt-1 flex h-5 items-center"><Skeleton className="h-3 w-16" /></div>
                </div>
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  </SkeletonRegion>
);

export const AttendanceSkeleton = () => (
  <SkeletonRegion label="Anwesenheit wird geladen">
    <div className="mb-6 rounded-xl border border-primary-100 bg-primary-50/70 p-4 dark:border-primary-900 dark:bg-primary-950/40">
      <div className="flex h-5 items-center"><Skeleton className="h-3.5 w-72" /></div>
    </div>
    <section className="mb-8">
      <div className="mb-3 flex items-center gap-2">
        <ChartBarIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
        <h2 className="section-title">Gesamt</h2>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {['Anwesend', 'Entschuldigt', 'Unentschuldigt', 'Fehlend'].map(
          (label) => (
            <div
              key={label}
              className="min-w-0 rounded-xl border border-surface-100 bg-surface-50 p-3 dark:border-surface-800 dark:bg-surface-800/60"
            >
              <span className="text-xs font-medium text-surface-500 dark:text-surface-400">
                {label}
              </span>
              <div className="mt-2 flex h-7 items-center"><Skeleton className="h-5 w-8" /></div>
              <p className="text-xs text-surface-400 dark:text-surface-500">
                Unterrichtsstunden
              </p>
            </div>
          ),
        )}
      </div>
    </section>
    <section>
      <h2 className="mb-3 section-title">Nach Kurs</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {[0, 1].map((i) => (
          <div key={i} className="card">
            <div className="flex h-6 items-center"><Skeleton className="h-4 w-40" /></div>
            <div className="mt-1 flex h-5 items-center"><Skeleton className="h-3 w-28" /></div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[0, 1, 2, 3].map((j) => (
                <div key={j} className="space-y-2 rounded-lg border p-2">
                  <Skeleton className="h-2.5 w-16" />
                  <Skeleton className="h-3.5 w-6" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  </SkeletonRegion>
);

export const ConversationSkeleton = () => (
  <SkeletonRegion label="Nachrichtenverlauf wird geladen" className="mx-auto max-w-3xl space-y-3">
    <div className="flex h-8 items-center gap-3 before:h-px before:flex-1 before:bg-surface-200 after:h-px after:flex-1 after:bg-surface-200 dark:before:bg-surface-700 dark:after:bg-surface-700">
      <Skeleton className="h-2.5 w-14" />
    </div>
    {[
      [['w-1/2'], ['w-full', 'w-11/12', 'w-3/4']],
      [['w-4/5', 'w-2/3']],
      [['w-5/6', 'w-3/5'], ['w-full', 'w-11/12', 'w-1/2']],
    ].map((paragraphs, index) => (
      <div key={index} className="card p-3 sm:p-4">
        <div className="mb-2 flex h-5 items-center justify-between gap-3">
          <Skeleton className={`h-3.5 ${index === 1 ? 'w-20' : 'w-28'}`} />
          <Skeleton className="h-2.5 w-9 shrink-0" />
        </div>
        <div className="space-y-3">
          {paragraphs.map(lines => (
            <div key={lines[0]}>
              {lines.map(width => (
                <div key={width} className="flex h-5 items-center"><Skeleton className={`h-3 ${width}`} /></div>
              ))}
            </div>
          ))}
        </div>
      </div>
    ))}
  </SkeletonRegion>
);
