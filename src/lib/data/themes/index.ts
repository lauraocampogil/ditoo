// The 12 theme banks (70 prompts each: 20 easy, 30 medium, 20 hard).
import type { PoolPrompt } from '../pool';
import { T02 } from './t02';
import { T03 } from './t03';
import { T04 } from './t04';
import { T05 } from './t05';
import { T06 } from './t06';
import { T07 } from './t07';
import { T08 } from './t08';
import { T09 } from './t09';
import { T10 } from './t10';
import { T11 } from './t11';
import { T12 } from './t12';
import { T13 } from './t13';

export const THEMES: [string, PoolPrompt[]][] = [
	['t12', T12], ['t02', T02], ['t05', T05], ['t03', T03], ['t04', T04], ['t08', T08],
	['t07', T07], ['t09', T09], ['t06', T06], ['t10', T10], ['t13', T13], ['t11', T11]
];
