import { DT } from './constants';

/** One charge lasts for a house and the sewer after it. */
export const FULL_CHARGE = 9999;
const CHARGE_SECONDS = 360;
/** Below this it warns, and the headlamp gets shorter. */
export const LOW_CHARGE = 2000;
/** For so many seconds from then on he is told about it. */
const NEWS_SECONDS = 5;

const PER_SECOND = FULL_CHARGE / CHARGE_SECONDS;

/** What is left of a charge after one more DT. */
export const drained = (charge: number): number => Math.max(0, charge - PER_SECOND * DT);

/** Whether it has only just become low: once per charge. */
export const isNews = (charge: number): boolean => charge < LOW_CHARGE && charge > LOW_CHARGE - NEWS_SECONDS * PER_SECOND;
