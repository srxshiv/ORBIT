import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { ProjectView } from './project-view';

export const metadata: Metadata = { title: 'Project' };

type Props = PageProps<'/projects/[id]'>;

export default function ProjectPage({ params }: Props) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Project params={params} />
    </Suspense>
  );
}

/** The identifier is known only at request time, so it is read inside the boundary. */
async function Project({ params }: Pick<Props, 'params'>) {
  const { id } = await params;
  return <ProjectView id={id} />;
}
