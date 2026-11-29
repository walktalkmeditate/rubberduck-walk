// Meeus, Astronomical Algorithms ch. 49 (new-moon series without the
// planetary A1–A14 terms, which move the instant by under a minute).
const DEG = Math.PI / 180;
const SYNODIC = 29.530588861;
const K0_JDE = 2451550.09766;
const DELTA_T_DAYS = 69 / 86400;
const UNIX_EPOCH_JD = 2440587.5;

function newMoonJd(k: number): number {
  const T = k / 1236.85;
  const jde = K0_JDE + SYNODIC * k + 0.00015437 * T ** 2 - 0.00000015 * T ** 3 + 0.00000000073 * T ** 4;
  const E = 1 - 0.002516 * T - 0.0000074 * T ** 2;
  const M = (2.5534 + 29.1053567 * k - 0.0000014 * T ** 2 - 0.00000011 * T ** 3) * DEG;
  const Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T ** 2 + 0.00001238 * T ** 3 - 0.000000058 * T ** 4) * DEG;
  const F = (160.7108 + 390.67050284 * k - 0.0016118 * T ** 2 - 0.00000227 * T ** 3 + 0.000000011 * T ** 4) * DEG;
  const O = (124.7746 - 1.56375588 * k + 0.0020672 * T ** 2 + 0.00000215 * T ** 3) * DEG;
  const s = Math.sin;
  const c =
    -0.4072 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F)
    + 0.00739 * E * s(Mp - M) - 0.00514 * E * s(Mp + M) + 0.00208 * E * E * s(2 * M)
    - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M)
    - 0.00042 * s(3 * Mp) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F)
    - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(O) - 0.00007 * s(Mp + 2 * M)
    + 0.00004 * s(2 * Mp - 2 * F) + 0.00004 * s(3 * M) + 0.00003 * s(Mp + M - 2 * F)
    + 0.00003 * s(2 * Mp + 2 * F) - 0.00003 * s(Mp + M + 2 * F) + 0.00003 * s(Mp - M + 2 * F)
    - 0.00002 * s(Mp - M - 2 * F) - 0.00002 * s(3 * Mp + M) + 0.00002 * s(4 * Mp);
  return jde + c - DELTA_T_DAYS;
}

function isoToJd(iso: string): number {
  return Date.parse(iso + "T00:00:00Z") / 86400000 + UNIX_EPOCH_JD;
}

function jdToIso(jd: number): string {
  return new Date((jd - UNIX_EPOCH_JD) * 86400000).toISOString().slice(0, 10);
}

export function newMoonDates(fromIso: string, toIso: string): string[] {
  const from = isoToJd(fromIso);
  const to = isoToJd(toIso) + 1;
  const out: string[] = [];
  for (let k = Math.floor((from - K0_JDE) / SYNODIC) - 1; ; k++) {
    const jd = newMoonJd(k);
    if (jd >= to) break;
    if (jd >= from) out.push(jdToIso(jd));
  }
  return out;
}
