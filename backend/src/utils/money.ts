import Decimal from "decimal.js";

// Configure Decimal.js for precise financial math (up to 14,2 typical, default precision is enough for 2 decimal places math)
// but we set precision high enough to handle max decimal size
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export type MoneyInput = string | number | Decimal;

/**
 * Normalizes any valid input into a Decimal format.
 * Throws if input is purely invalid, null, or empty.
 */
export const toMoney = (value: MoneyInput): Decimal => {
  try {
    if (value === null || value === undefined || (value as any) === "") {
      throw new Error("Invalid money value: null or empty");
    }
    return new Decimal(value);
  } catch {
    throw new Error(`Invalid money value: ${value}`);
  }
};

/**
 * Adds two monetary values exactly.
 */
export const addMoney = (a: MoneyInput, b: MoneyInput): Decimal => {
  return toMoney(a).plus(toMoney(b));
};

/**
 * Subtracts monetary value b from a exactly.
 */
export const subMoney = (a: MoneyInput, b: MoneyInput): Decimal => {
  return toMoney(a).minus(toMoney(b));
};

/**
 * Checks if two monetary values are strictly equal.
 */
export const eqMoney = (a: MoneyInput, b: MoneyInput): boolean => {
  return toMoney(a).equals(toMoney(b));
};

/**
 * Formats monetary value to a standard 2-decimal string (e.g. "1234.56").
 */
export const formatMoney = (amount: MoneyInput): string => {
  return toMoney(amount).toFixed(2);
};
