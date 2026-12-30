// Gathers the data files into one object that the rules can read.
import settings from '../data/settings.json';
import contracts from '../data/contracts.json';
import worlds from '../data/worlds.json';
import type { GameData } from './types';

export const gameData = { settings, contracts, worlds } as unknown as GameData;
