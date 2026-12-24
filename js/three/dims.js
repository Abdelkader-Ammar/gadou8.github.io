// Passport measurements (1 unit = 10 cm).
export const CW = 0.89;                    // cover width
export const CH = 0.89 * 2888 / 2048;      // cover height
export const CR = 0.035;                   // corner radius, cover and pages
export const CT = 0.009;                   // cover thickness
export const PT = 0.036;                   // page block thickness
export const PW = 0.872;                   // page width
export const PH = 1.238;                   // page height
export const TOT = CT * 2 + PT;

export const NLEAF = 5;                    // leaves that turn
export const EPS = 0.0011;                 // gap between stacked leaves
export const STACK = PT - (NLEAF + 1) * EPS;

// page canvases: 1024 px wide, page proportions
export const PX = 1024;
export const PY = Math.round(1024 * PH / PW);
