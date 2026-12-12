export function inkPosition(
  pointer: Pick<PointerEvent, 'clientX' | 'clientY'>,
  layer: Pick<DOMRect, 'left' | 'top'>,
): [string, string] {
  return [`${pointer.clientX - layer.left}px`, `${pointer.clientY - layer.top}px`]
}
