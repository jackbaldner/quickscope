const CELL_SIZE = 60
const COLS = Math.ceil(2560 / CELL_SIZE) + 2
const ROWS = Math.ceil(1440 / CELL_SIZE) + 2

export default function GridBackground() {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        display: 'grid',
        gridTemplateColumns: `repeat(${COLS}, ${CELL_SIZE}px)`,
        gridTemplateRows: `repeat(${ROWS}, ${CELL_SIZE}px)`,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {Array.from({ length: COLS * ROWS }).map((_, i) => (
        <div
          key={i}
          style={{
            backgroundColor: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.03)',
          }}
        />
      ))}
    </div>
  )
}
