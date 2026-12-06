import { format, isToday } from 'date-fns';
import { de } from 'date-fns/locale';
import { ClockIcon, MapPinIcon, UserIcon } from '@heroicons/react/24/outline';
import { Skeleton, SkeletonRegion } from '../shared/Skeleton';
import TimetableLessonFields from './TimetableLessonFields';
import type { TimetableLayoutMode } from '../../types';

export const timetableDayLayout = 'scrollbar-hide -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 md:gap-4 xl:grid-cols-3 2xl:grid-cols-5';

const compactPlaceholderSlots = [
  [[0, 2], [2, 1], [3, 2], [5, 1], [6, 1]],
  [[0, 1], [1, 2], [3, 1], [4, 2], [7, 1]],
  [[0, 2], [2, 2], [4, 1], [5, 1], [6, 2]],
];

const LessonPlaceholder = ({ width }: { width: string }) => (
  <div className="rounded-xl border p-3">
    <TimetableLessonFields
      title={<div className="flex h-6 items-center"><Skeleton className={`h-4 ${width}`} /></div>}
      badges={<Skeleton className="h-5 w-14" />}
      details={[
        { icon: ClockIcon, value: <Skeleton className="h-2.5 w-24" /> },
        { icon: UserIcon, value: <Skeleton className="h-2.5 w-12" /> },
        { icon: MapPinIcon, value: <Skeleton className="h-2.5 w-10" /> },
      ]}
    />
  </div>
);

const TimetableSkeleton = ({ dates, layoutMode }: { dates: Date[]; layoutMode: TimetableLayoutMode }) => (
  <SkeletonRegion label="Stundenplan wird geladen">
    {layoutMode === 'compact' ? (
      <div className="overflow-hidden rounded-xl border border-surface-200 bg-white dark:border-surface-800 dark:bg-surface-900 sm:rounded-2xl">
        <div className="grid" style={{ gridTemplateColumns: `clamp(2.75rem, 10vw, 6rem) repeat(${dates.length}, minmax(0, 1fr))` }}>
          <div className="border-b border-r bg-surface-50 px-0.5 py-2 text-center text-[8px] font-semibold uppercase tracking-wide text-surface-400 dark:bg-surface-800/60 sm:px-3 sm:py-3 sm:text-left sm:text-xs">Std.</div>
          {dates.map(date => (
            <div key={date.toISOString()} className={`border-b px-0.5 py-2 text-center text-[10px] font-semibold sm:px-3 sm:py-3 sm:text-left sm:text-sm ${isToday(date) ? 'bg-primary-50 text-primary-800 dark:bg-primary-950/50 dark:text-primary-200' : ''}`}>
              <span className="sm:hidden">{format(date, 'EE', { locale: de })}</span>
              <span className="hidden sm:inline">{format(date, 'EEEE', { locale: de })}</span>
              <span className="mt-0.5 block text-[9px] font-normal text-surface-500 sm:text-xs">
                <span className="sm:hidden">{format(date, 'dd.MM.')}</span>
                <span className="hidden sm:inline">{format(date, 'd. MMMM', { locale: de })}</span>
              </span>
            </div>
          ))}
          <div className="border-r bg-surface-50 dark:bg-surface-800/40">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="flex h-16 flex-col items-center gap-1 border-t px-0.5 py-2 sm:items-start sm:px-3">
                <Skeleton className="h-3 w-3" />
                <Skeleton className="h-2 w-6 sm:w-9" />
                <Skeleton className="h-2 w-6 sm:w-9" />
              </div>
            ))}
          </div>
          {dates.map((date, dayIndex) => (
            <div key={date.toISOString()} className="relative border-r last:border-r-0">
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="h-16 border-t bg-surface-50/40 dark:bg-surface-800/10" />
              ))}
              {compactPlaceholderSlots[dayIndex % compactPlaceholderSlots.length].map(([start, span]) => (
                <div key={start} className="absolute inset-x-0 p-0.5 sm:p-1" style={{ top: `${start * 4}rem`, height: `${span * 4}rem` }}>
                  <div className="h-full space-y-1.5 overflow-hidden rounded-md border bg-surface-100 p-1 dark:bg-surface-800 sm:rounded-xl sm:p-2">
                    <div className="flex justify-between gap-1">
                      <Skeleton className="h-2.5 w-8" />
                      <Skeleton className="hidden h-2.5 w-6 shrink-0 sm:block" />
                    </div>
                    <Skeleton className="h-3 w-4/5" />
                    <Skeleton className="h-2.5 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    ) : (
      <div className={timetableDayLayout}>
        {dates.map(date => {
          const today = isToday(date);
          return (
            <section key={date.toISOString()} className={`card min-w-[84vw] snap-center !p-0 overflow-hidden sm:min-w-0 ${today ? '!border-primary-300 ring-2 ring-primary-500/10 dark:!border-primary-700' : ''}`}>
              <div className={`border-b px-4 py-3 ${today ? 'bg-primary-50 dark:bg-primary-950/60' : 'bg-surface-50 dark:bg-surface-800/50'}`}>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-surface-900 dark:text-surface-100">{format(date, 'EEEE', { locale: de })}</h2>
                  {today && <span className="badge badge-primary">Heute</span>}
                </div>
                <p className="mt-0.5 text-xs text-surface-500 dark:text-surface-400">{format(date, 'd. MMMM', { locale: de })}</p>
              </div>
              <div className="space-y-2 p-3">
                {['w-3/4', 'w-2/3', 'w-5/6', 'w-3/5'].map(width => <LessonPlaceholder key={width} width={width} />)}
              </div>
            </section>
          );
        })}
      </div>
    )}
  </SkeletonRegion>
);

export default TimetableSkeleton;
