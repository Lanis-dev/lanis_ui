import type { ReactNode } from 'react';

export function Skeleton({ className }: { className: string }) {
  return <span aria-hidden="true" className={`skeleton ${className}`} />;
}

export function SkeletonStatus({ children }: { children: string }) {
  return <span role="status" className="sr-only">{children}</span>;
}

export function SkeletonRegion({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <>
      <SkeletonStatus>{label}</SkeletonStatus>
      <div aria-hidden="true" className={className}>{children}</div>
    </>
  );
}
