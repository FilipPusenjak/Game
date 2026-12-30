// The only door into the rules. The screens and the bots import from here and nowhere deeper.
export * from './types';
export { gameData, worldOf, cargoOf, goodOf, eventOf, midSentence, techOf } from './data';
export { calmRules, rulesFor, withEffects } from './rules';
export { met, stillNeeds } from './conditions';
export { checkData } from './checkData';
export { copyGame, newGame } from './game';
export { apply, tryTo, whyNot, breakCost } from './actions';
export { advance, finishMonth, skip, monthsOfCash } from './month';
export { fingerprint, fromCode, replay, toCode } from './replay';
export { needsYou, type Need } from './advice';
export { offersThisMonth, freePads, padIsBuilt, padsFreeBy, satelliteIncome, companyCost, expectedCash, payPercent, pricesFallFrom, usualMonthlyNet, contractKind, type Offer } from './company';
export * from './calendar';
export { planMonth, percentFromEarth, colonyMoney, type Flow, type Plan } from './colony';
export { cargoFor, dealToShips, flightPrice, loadPrice, loadTonnes, mostShips, nextPossibleLanding, peopleIn, shipsNeeded } from './flights';
export { forecast, lookAhead, FAR, type Outlook } from './outlook';
export { packEssentials, outlookAfter, checkLosses, moneyAfter, type LossCheck } from './pack';
export { rehearseHold, type Rehearsal } from './hold';
export { investorOffer, payoutOn, whyNotAsk } from './investors';
