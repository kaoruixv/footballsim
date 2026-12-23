export function samplePoisson(lambda: number, random: () => number): number {
  const clamped = Math.max(0.05, Math.min(13.5, lambda));
  const L = Math.exp(-clamped);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= random();
  } while (p > L);
  return k - 1;
}

/**
 * Samples (homeScore, awayScore) from the 1997 Dixon-Coles bivariate Poisson
 * distribution for low scores (0-0, 0-1, 1-0, 1-1) while clamping rho for large
 * routs so probabilities stay valid and calibrated.
 */
export function sampleDixonColesScores(lambdaH: number, lambdaA: number, rho: number, random: () => number): [number, number] {
  const lH = Math.max(0.05, Math.min(12.0, lambdaH));
  const lA = Math.max(0.05, Math.min(12.0, lambdaA));

  // For massive routs where lambdas are extreme, fallback cleanly to independent Poisson
  if (lH > 3.6 || lA > 3.6) {
    return [samplePoisson(lH, random), samplePoisson(lA, random)];
  }

  const maxK = 12;
  const pH: number[] = new Array(maxK + 1);
  const pA: number[] = new Array(maxK + 1);
  pH[0] = Math.exp(-lH);
  pA[0] = Math.exp(-lA);
  for (let i = 1; i <= maxK; i++) {
    pH[i] = (pH[i - 1] * lH) / i;
    pA[i] = (pA[i - 1] * lA) / i;
  }

  const safeRho = Math.max(rho, -0.85 / Math.max(1, lH, lA));
  let totalWeight = 0;
  const cells: number[] = new Array((maxK + 1) * (maxK + 1));

  for (let i = 0; i <= maxK; i++) {
    for (let j = 0; j <= maxK; j++) {
      let tau = 1;
      if (i === 0 && j === 0) tau = Math.max(0.05, 1 - lH * lA * safeRho);
      else if (i === 0 && j === 1) tau = Math.max(0.05, 1 + lH * safeRho);
      else if (i === 1 && j === 0) tau = Math.max(0.05, 1 + lA * safeRho);
      else if (i === 1 && j === 1) tau = Math.max(0.05, 1 - safeRho);
      const w = pH[i] * pA[j] * tau;
      cells[i * (maxK + 1) + j] = w;
      totalWeight += w;
    }
  }

  let r = random() * totalWeight;
  for (let i = 0; i <= maxK; i++) {
    for (let j = 0; j <= maxK; j++) {
      r -= cells[i * (maxK + 1) + j];
      if (r <= 0) return [i, j];
    }
  }
  return [samplePoisson(lH, random), samplePoisson(lA, random)];
}
