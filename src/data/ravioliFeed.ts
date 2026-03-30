import type { FeedCard } from '../types';

/** Bite-sized feed: facts, retrieval quizzes, procedural ordering — ravioli track */
export const ravioliFeed: FeedCard[] = [
  {
    kind: 'info',
    id: 'r1',
    headline: 'Ravioli in one breath',
    body: 'Thin egg dough + a small bit of filling + a second sheet + a good seal + a quick boil. The texture win or fail usually comes from dough thickness and trapped air—not secret ingredients.',
  },
  {
    kind: 'quiz',
    id: 'r2',
    question: 'Why rest pasta dough before you roll it?',
    options: [
      'Gluten relaxes so it rolls thin without snapping back',
      'So eggs spoil faster',
      'To melt the flour',
      'Resting is only for stuffed pasta (not ravioli)',
    ],
    correctIndex: 0,
    rationale: 'Resting lets gluten relax; you get even thickness and fewer tears when you stretch the sheet.',
  },
  {
    kind: 'info',
    id: 'r3',
    headline: 'Filling that behaves',
    body: 'Keep the filling fairly dry and cool. If it’s wet, it steams inside the sealed pocket and can burst. For cheese and veggies: “sweat” them first (hang/spin ricotta dry, squeeze greens).',
  },
  {
    kind: 'order',
    id: 'r4',
    title: 'Tap the steps in the order you’d do them',
    steps: [
      'Mix dough; knead; rest',
      'Roll two thin sheets',
      'Pipe or spoon filling in a grid on one sheet',
      'Lay second sheet; press from between mounds outward to push air out',
      'Cut; boil briefly in salted water',
    ],
  },
  {
    kind: 'quiz',
    id: 'r5',
    question: 'When sealing ravioli, why press “from filling outward”?',
    options: [
      'It looks nicer on Instagram',
      'It pushes air out so pockets don’t balloon and burst',
      'It makes the dough stick less',
      'It is required for eggless dough only',
    ],
    correctIndex: 1,
    rationale: 'Trapped air expands when boiled; burping the pocket by pressing outward reduces blowouts.',
  },
  {
    kind: 'info',
    id: 'r6',
    headline: 'Doneness cue',
    body: 'Fresh ravioli float when nearly done — short time after float, taste one: al dente skin, hot center. Overcook → fragile skins.',
  },
  {
    kind: 'quiz',
    id: 'r7',
    question: 'A simple starting ratio for egg pasta dough?',
    options: [
      '100g flour : 1 whole egg per person-ish, adjust feel',
      'Only water, no eggs, always',
      'Equal parts flour and oil by volume',
      'Flour until the mixer smokes',
    ],
    correctIndex: 0,
    rationale: 'A common home starting point is about 100g flour per 1 egg (per person-ish). Then adjust by feel after resting.',
  },
  {
    kind: 'order',
    id: 'r8',
    title: 'From memory: flour → finished dough ball',
    steps: [
      'Mound flour; well in center',
      'Eggs (and pinch salt) in the well',
      'Gradually incorporate flour with fork/fingers',
      'Knead until smooth (several minutes)',
      'Wrap; rest at room temp ~30–60 min',
    ],
  },
];
