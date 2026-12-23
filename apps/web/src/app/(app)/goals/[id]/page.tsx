import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ListSkeleton } from '@/components/patterns/list-skeleton';
import { GoalView } from './goal-view';

export const metadata: Metadata = { title: 'Goal' };

type Props = PageProps<'/goals/[id]'>;

export default function GoalPage({ params }: Props) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Goal params={params} />
    </Suspense>
  );
}

/** The identifier is known only at request time, so it is read inside the boundary. */
async function Goal({ params }: Pick<Props, 'params'>) {
  const { id } = await params;
  return <GoalView id={id} />;
}
