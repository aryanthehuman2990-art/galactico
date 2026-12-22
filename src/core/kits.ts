import type { World } from './data';
export type Pattern = 'plain' | 'stripes' | 'hoops' | 'sash' | 'halves' | 'checks' | 'band' | 'pin';
export interface Kit { a: string; b: string; p: Pattern; n: string; name?: string }
/** The managers' kits. Each manager is recognised everywhere by this shirt: bid button, table row, pitch token. */
export const KITS: Kit[] = [
  { a: '#ff2e63', b: '#ffffff', p: 'stripes', n: '#1d0b45', name: 'Hot pink stripes' },
  { a: '#00b3ff', b: '#062a7a', p: 'halves', n: '#ffffff', name: 'Blue halves' },
  { a: '#ffcf1f', b: '#0c8a4a', p: 'sash', n: '#0b3d22', name: 'Canary sash' },
  { a: '#1fd18a', b: '#ffffff', p: 'hoops', n: '#063c2a', name: 'Mint hoops' },
  { a: '#ff7a1a', b: '#1b1b2e', p: 'band', n: '#ffffff', name: 'Orange band' },
  { a: '#9a5bff', b: '#f4e8ff', p: 'checks', n: '#26105c', name: 'Violet checks' },
  { a: '#f4f4fb', b: '#e0102e', p: 'sash', n: '#1a1a2e', name: 'White with a red sash' },
  { a: '#14142b', b: '#ffcf1f', p: 'pin', n: '#ffffff', name: 'Black and gold pinstripe' },
];
let extra: Kit[] = [];
export const installKits = (w: World & { kits?: Kit[] }) => { extra = w.kits ?? []; };
export const kitOf = (i: number): Kit => (i >= 100 ? extra[i - 100] : KITS[i % KITS.length]) ?? KITS[0];
