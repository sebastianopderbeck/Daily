const FULL_PCT = 100

const remainderOf = (share: number): number => share - Math.floor(share)

export const percentagesOf = (amounts: number[]): number[] => {
  const total = amounts.reduce((sum, amount) => sum + amount, 0)
  if (total <= 0) return amounts.map(() => 0)
  const shares = amounts.map((amount) => (amount / total) * FULL_PCT)
  const floors = shares.map((share) => Math.floor(share))
  const missing = FULL_PCT - floors.reduce((sum, value) => sum + value, 0)
  const bumped = new Set(
    shares
      .map((share, index) => ({ index, remainder: remainderOf(share) }))
      .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
      .slice(0, missing)
      .map(({ index }) => index),
  )
  return floors.map((value, index) => (bumped.has(index) ? value + 1 : value))
}
