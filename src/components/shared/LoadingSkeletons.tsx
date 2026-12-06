import { Skeleton, SkeletonRegion } from './Skeleton';

export const dashboardGridColumns = (isEditMode: boolean) => (
  isEditMode ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
);

export const DashboardModulesSkeleton = ({
  viewMode,
  isEditMode,
}: {
  viewMode: 'grid' | 'list';
  isEditMode: boolean;
}) => (
  <SkeletonRegion
    label="Module werden geladen"
    className={`grid gap-4 ${viewMode === 'grid' ? dashboardGridColumns(isEditMode) : 'grid-cols-1'}`}
  >
    {['w-20', 'w-24', 'w-16', 'w-28', 'w-28', 'w-20', 'w-24', 'w-16'].map((width, index) => (
      <div key={index} className={`card ${viewMode === 'grid' ? 'p-3 md:p-5' : 'flex items-center gap-3 p-3 sm:gap-4 sm:p-4'}`}>
        {viewMode === 'grid' ? (
          <div className="flex flex-col items-center">
            <Skeleton className="h-12 w-12 rounded-xl md:h-16 md:w-16 md:rounded-2xl" />
            <div className="mt-3 flex h-5 max-w-full items-center md:mt-4"><Skeleton className={`h-3.5 ${width}`} /></div>
            <Skeleton className="mt-2 h-5 w-16" />
          </div>
        ) : (
          <>
            <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex h-5 items-center"><Skeleton className={`h-3.5 ${width}`} /></div>
              <Skeleton className="h-5 w-20" />
            </div>
            <Skeleton className="h-4 w-4 shrink-0" />
          </>
        )}
      </div>
    ))}
  </SkeletonRegion>
);

export const MessagesListSkeleton = () => (
  <SkeletonRegion label="Nachrichten werden geladen" className="divide-y divide-surface-100 dark:divide-surface-800">
    {['w-4/5', 'w-3/5', 'w-11/12', 'w-2/3', 'w-3/4', 'w-1/2', 'w-5/6', 'w-3/5'].map((width, index) => (
      <div key={index} className="grid grid-cols-[0.5rem_minmax(0,1fr)_auto] items-start gap-2.5 py-3 pl-[15px] pr-3">
        {index % 3 === 0 ? <Skeleton className="mt-1.5 h-2 w-2 rounded-full" /> : <span />}
        <div className="min-w-0">
          <div className="flex h-5 items-center"><Skeleton className={`h-3.5 ${width}`} /></div>
          <div className="mt-0.5 flex h-4 items-center"><Skeleton className={`h-2.5 ${index % 2 === 0 ? 'w-1/2' : 'w-2/5'}`} /></div>
        </div>
        <div className="flex h-[18px] items-center"><Skeleton className="h-2.5 w-8" /></div>
      </div>
    ))}
  </SkeletonRegion>
);

export const CoursesGridSkeleton = () => (
  <SkeletonRegion label="Kurse werden geladen" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
    {['w-3/4', 'w-2/3', 'w-5/6', 'w-3/5', 'w-full', 'w-2/3'].map((width, index) => (
      <div key={index} className="card">
        <div className="mb-4 flex items-center gap-4">
          <Skeleton className="h-12 w-12 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2 py-1">
            <Skeleton className={`h-4 ${width}`} />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-4 w-4 shrink-0" />
        </div>
        <div className="space-y-2">
          <div className="flex h-5 items-center gap-2">
            <Skeleton className="h-4 w-4 shrink-0" /><Skeleton className="h-3 w-4/5" />
          </div>
          <div className="flex h-5 items-center gap-1">
            <Skeleton className="h-4 w-4 shrink-0" /><Skeleton className="h-3 w-20" />
          </div>
          {index % 3 !== 2 && (
            <div className="space-y-2 rounded border p-2">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="h-3 w-4/5" />
            </div>
          )}
        </div>
      </div>
    ))}
  </SkeletonRegion>
);

export const CourseEntriesSkeleton = () => (
  <SkeletonRegion label="Kurs wird geladen" className="space-y-4">
    {['w-3/4', 'w-2/3', 'w-4/5'].map(width => (
      <div key={width} className="card bg-transparent">
        <div className="mb-4 flex items-center gap-3 border-b pb-3">
          <Skeleton className="h-10 w-10 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
        </div>
        <div className="space-y-2 py-1">
          <Skeleton className={`h-3.5 ${width}`} />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    ))}
  </SkeletonRegion>
);

export const CoursePerformanceSkeleton = () => (
  <SkeletonRegion label="Leistungen werden geladen" className="space-y-3">
    {['w-40', 'w-32', 'w-36'].map(width => (
      <div key={width} className="card flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex h-6 items-center"><Skeleton className={`h-4 ${width}`} /></div>
          <div className="mt-1 flex h-5 items-center"><Skeleton className="h-3 w-20" /></div>
        </div>
        <Skeleton className="h-5 w-8 shrink-0" />
      </div>
    ))}
  </SkeletonRegion>
);

export const CourseExamsSkeleton = () => (
  <SkeletonRegion label="Klausuren werden geladen" className="space-y-3">
    {['w-36', 'w-48'].map(width => (
      <div key={width} className="card flex items-start gap-3">
        <Skeleton className="h-10 w-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex h-6 items-center"><Skeleton className={`h-4 ${width}`} /></div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {['w-16', 'w-12', 'w-20'].map(detailWidth => (
              <div key={detailWidth} className="flex items-start gap-2 rounded-lg bg-surface-50 px-3 py-2 dark:bg-surface-800/60">
                <Skeleton className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2 py-1">
                  <Skeleton className="h-2.5 w-10" />
                  <Skeleton className={`h-3 ${detailWidth}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ))}
  </SkeletonRegion>
);

export const WeeklyCourseEntriesSkeleton = () => (
  <SkeletonRegion label="Unterrichtseinträge werden geladen" className="space-y-3">
    {['w-3/5', 'w-4/5', 'w-2/3', 'w-3/4'].map(width => (
      <div key={width} className="card flex items-center">
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex h-6 items-center justify-between gap-3">
            <Skeleton className={`h-3.5 ${width}`} />
            <Skeleton className="h-3 w-16 shrink-0" />
          </div>
          <div className="flex h-5 items-center"><Skeleton className="h-3 w-24" /></div>
        </div>
        <Skeleton className="ml-1 h-4 w-4 shrink-0" />
      </div>
    ))}
  </SkeletonRegion>
);
