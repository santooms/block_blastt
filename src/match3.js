// Match-3 rules engine. Pure and deterministic: randomness is injected.
// S1 stub. See SPEC.md "Shared contract (S1)".
export const ROWS=7
export const COLS=8
export const TARGET=600
export const MOVES=20
export const OVERDRIVE_MS=3000
export const GOLD_BONUS=30
export const WEIGHTS=Object.freeze([22,22,22,22,12])

const pending=name=>{throw Error('match3.'+name+' is not implemented')}
export function fresh(rng){return pending('fresh')}
export function shift(board,from,to){return pending('shift')}
export function findGroups(board){return pending('findGroups')}
export function hasLegalMove(board){return pending('hasLegalMove')}
export function release(state,from,to,rng){return pending('release')}
export function tick(state,ms){return pending('tick')}
