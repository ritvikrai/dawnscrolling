import type { FeedCard } from '../types';

/** Topic stub: simple pasta dough (absorb + quiz + procedure) */
export const pastaDoughFeed: FeedCard[] = [
  {
    kind: 'info',
    id: 'd1',
    headline: 'Pasta dough in 5 moves',
    body: 'Flour + eggs (plus a pinch of salt), mix into a shaggy mess, knead until it feels smooth, then rest. Resting makes the dough easier to roll thin without snapping back.',
  },
  {
    kind: 'quiz',
    id: 'd2',
    question: 'Why rest pasta dough?',
    options: [
      'So it relaxes and rolls thinner',
      'So eggs get warmer faster',
      'So it turns into cheese',
      'So it boils without breaking',
    ],
    correctIndex: 0,
    rationale: 'Resting relaxes the gluten. That’s why the dough stretches more easily and stays even.',
  },
  {
    kind: 'order',
    id: 'd3',
    title: 'Build the dough (from start to wrap)',
    steps: [
      'Mound flour; make a well',
      'Add eggs (and pinch salt) to the well',
      'Mix with fork/fingers until shaggy',
      'Knead until smooth',
      'Wrap; rest ~30–60 min',
    ],
  },
];

