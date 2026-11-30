export const SECTOR_COLORS = {
  "Technology": "#2dd4bf",
  "Finance": "#0ea5e9",
  "Energy": "#f59e0b",
  "Consumer Goods": "#10b981",
  "Automotive": "#f43f5e",
  "Healthcare": "#38bdf8",
  "Metals & Mining": "#94a3b8",
  "Infrastructure": "#fbbf24",
  "Telecom": "#14b8a6",
};

export const SECTOR_PALETTE = Object.values(SECTOR_COLORS);

export function getSectorColor(sector, index = 0) {
  if (sector && SECTOR_COLORS[sector]) return SECTOR_COLORS[sector];
  return SECTOR_PALETTE[index % SECTOR_PALETTE.length];
}

export function formatINR(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
