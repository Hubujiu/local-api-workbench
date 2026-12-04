export function mirroredScrollTop(top, sourceRange, targetRange) {
  if (!Number.isFinite(top) || !(sourceRange > 0) || !(targetRange > 0))
    return 0;
  return (Math.max(0, Math.min(top, sourceRange)) / sourceRange) * targetRange;
}
