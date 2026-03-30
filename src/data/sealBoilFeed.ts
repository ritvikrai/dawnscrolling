import type { FeedCard } from '../types';

/** Topic stub: sealing + boiling (absorb + quiz + procedure) */
export const sealBoilFeed: FeedCard[] = [
  {
    kind: 'info',
    id: 's1',
    headline: 'Seal like you mean it',
    body: 'When you press the edges (and press from the filling outward), you squeeze out extra air. Less air = fewer “puffed up” pockets that can burst when boiled.',
  },
  {
    kind: 'quiz',
    id: 's2',
    question: 'Sealing: why press from “filling outward”?',
    options: [
      'It looks nicer',
      'It pushes air out of the pockets',
      'It makes the dough stick less',
      'It only works for eggless dough',
    ],
    correctIndex: 1,
    rationale: 'Trapped air expands when hot. Pressing outward helps “burp” the pocket so it stays intact.',
  },
  {
    kind: 'order',
    id: 's3',
    title: 'Boil steps (simple and steady)',
    steps: [
      'Bring salted water to a gentle boil',
      'Drop ravioli in carefully (don’t overcrowd)',
      'Simmer until they float, then give them a short extra cook',
      'Lift out and taste (skin should be tender; center hot)',
    ],
  },
];

