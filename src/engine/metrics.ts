// Keep the engine and worked examples on the same functions. Random inputs are
// explicit to prevent the guide from consuming the simulation's random stream.
export const modelVersion = '0.7.26';
export const gapScale = (chaos:number) => 1 - chaos / 100 * 0.30;
export const formNoise = (chaos:number) => 0.04 + chaos / 100 * 0.10;
export function scoringShare(gap:number, chaos:number, importance:number) {
  const adjusted = Math.sign(gap) * Math.min(Math.abs(gap),1100) * gapScale(chaos);
  return 1 / (1 + Math.pow(10,-adjusted / (450 / importance)));
}
export function possession(gap:number, roll:number) {
  const value = 50 + Math.max(-26, Math.min(26, gap / 20)) + (roll * 8 - 4);
  return Math.max(22,Math.min(78,Math.round(value)));
}
export function estimatedXg(score:number, lambda:number, roll:number) {
  const raw = lambda * 0.62 + Math.sqrt(score) * 0.92 + roll * 0.32;
  const value = score <= 0 ? Math.max(0.05,lambda * 0.65 + roll * 0.25)
    : Math.min(6.4,Math.max(0.25,Math.min(score * 0.88 + 0.35,raw)));
  return Number(value.toFixed(2));
}
