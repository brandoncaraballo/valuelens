export function roundToNearest(value: number, increment = 5): number {
  return Math.round(value / increment) * increment;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[middle];
}

export function percentile(values: number[], percentileValue: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * percentileValue;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  const weight = index - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

export function weightedMedian(
  items: Array<{ value: number; weight: number }>,
): number {
  if (items.length === 0) return 0;
  const sorted = [...items]
    .filter((item) => item.weight > 0)
    .sort((a, b) => a.value - b.value);
  if (sorted.length === 0) return median(items.map((item) => item.value));
  const totalWeight = sorted.reduce((sum, item) => sum + item.weight, 0);
  let cumulative = 0;
  for (const item of sorted) {
    cumulative += item.weight;
    if (cumulative >= totalWeight / 2) return item.value;
  }
  return sorted[sorted.length - 1].value;
}

export function weightedMean(
  items: Array<{ value: number; weight: number }>,
): number {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) return median(items.map((item) => item.value));
  return (
    items.reduce((sum, item) => sum + item.value * item.weight, 0) / totalWeight
  );
}

export function effectiveSampleSize(weights: number[]): number {
  const sum = weights.reduce((total, weight) => total + weight, 0);
  const squareSum = weights.reduce(
    (total, weight) => total + weight * weight,
    0,
  );
  if (squareSum === 0) return 0;
  return (sum * sum) / squareSum;
}

export function iqrBounds(values: number[]): {
  q1: number;
  q3: number;
  low: number;
  high: number;
} {
  const q1 = percentile(values, 0.25);
  const q3 = percentile(values, 0.75);
  const iqr = q3 - q1;
  return {
    q1,
    q3,
    low: q1 - 1.5 * iqr,
    high: q3 + 1.5 * iqr,
  };
}

export function medianAbsoluteDeviation(values: number[]): number {
  if (values.length === 0) return 0;
  const center = median(values);
  return median(values.map((value) => Math.abs(value - center)));
}
