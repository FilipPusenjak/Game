// The only door into the rules. The screens and the bots import from here and nowhere deeper.
export * from './types';
export { gameData } from './data';
export { newGame } from './game';
export { apply, whyNot, breakCost } from './actions';
export { advance, skip, monthsOfCash } from './month';
export { replay } from './replay';
export { offersThisMonth, freePads, padIsBuilt, satelliteIncome, companyCost, usualMonthlyNet, contractKind, type Offer } from './company';
export * from './calendar';
