import type { DineroCalculator, Dinero, DineroTransformer } from '../types';
import { isArray, getDivisors, computeBase, greaterThan } from '../utils';

export type ToUnitsParams<
  TAmount,
  TOutput,
  TCurrency extends string = string,
> = readonly [
  dineroObject: Dinero<TAmount, TCurrency>,
  transformer?: DineroTransformer<
    TAmount,
    TOutput,
    readonly TAmount[],
    TCurrency
  >,
];

export function toUnits<TAmount, TOutput>(
  calculator: DineroCalculator<TAmount>
) {
  const getDivisorsFn = getDivisors(calculator);
  const computeBaseFn = computeBase(calculator);
  const greaterThanFn = greaterThan(calculator);

  return function toUnitsFn<TCurrency extends string>(
    ...[dineroObject, transformer]: ToUnitsParams<TAmount, TOutput, TCurrency>
  ) {
    const { amount, currency, scale } = dineroObject.toJSON();
    const { power, integerDivide, modulo, multiply, subtract, increment } =
      calculator;
    const zero = calculator.zero();

    const bases = isArray(currency.base) ? currency.base : [currency.base];
    // Scale counts powers of the whole base (the product of the subdivisions,
    // as in transformScale), so each subdivision's divisor is its suffix
    // product scaled by totalBase^(scale - 1). Raising every base to `scale`
    // separately over-scales the intermediary subdivisions: at scale 2,
    // [20, 12] would divide by [240^2, 12^2] instead of [240^2, 12 * 240].
    const divisors = greaterThanFn(scale, zero)
      ? getDivisorsFn(bases).map((divisor) =>
          multiply(
            divisor,
            power(
              computeBaseFn(currency.base),
              subtract(scale, increment(zero))
            )
          )
        )
      : getDivisorsFn(bases.map((base) => power(base, scale)));
    const value = divisors.reduce<readonly TAmount[]>(
      (amounts, divisor, index) => {
        const amountLeft = amounts[index];

        const quotient = integerDivide(amountLeft, divisor);
        const remainder = modulo(amountLeft, divisor);

        return [...amounts.filter((_, i) => i !== index), quotient, remainder];
      },
      [amount]
    );

    if (!transformer) {
      return value;
    }

    return transformer({ value, currency });
  };
}
