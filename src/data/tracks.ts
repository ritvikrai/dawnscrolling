import type { FeedCard } from '../types';
import { ravioliFeed } from './ravioliFeed';
import { pastaDoughFeed } from './pastaDoughFeed';
import { sealBoilFeed } from './sealBoilFeed';

export type Track = {
  id: string;
  name: string;
  description: string;
  feed: FeedCard[];
};

export const tracks: Track[] = [
  {
    id: 'ravioli',
    name: 'Ravioli',
    description: 'A tiny track for making ravioli in a simple, repeatable way.',
    feed: ravioliFeed,
  },
  {
    id: 'pasta-dough',
    name: 'Pasta Dough',
    description: 'Make a smooth dough ball, then rest it so it rolls without snapping back.',
    feed: pastaDoughFeed,
  },
  {
    id: 'seal-boil',
    name: 'Seal + Boil',
    description: 'Seal so air stays trapped, then boil gently until tender.',
    feed: sealBoilFeed,
  },
];

