'use client'

import { useEffect, useRef } from 'react'

const CELL_SIZE = 60
const GLOW_RADIUS = 120

// Generous cell count — covers up to 2560×1440 + overflow
const COLS = Math.ceil(2560 / CELL_SIZE) + 2
const ROWS = Math.ceil(1440 / CELL_SIZE) + 2
const CELL_COUNT = COLS * ROWS

interface CellPos {
  el: HTMLDivElement
  cx: number
  cy: number
}

export default function GridBackground() {
  const containerRef = useRef<HTMLDivElement>(null)
  const positionsRef = useRef<CellPos[]>([])
  const rafRef = useRef<number | null>(null)
  const mouseRef = useRef({ x: -9999, y: -9999 })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    // Cache cell positions once on mount (grid is fixed, positions won't change)
    const cells = Array.from(container.querySelectorAll<HTMLDivElement>('[data-cell]'))
    positionsRef.current = cells.map(el => {
      const rect = el.getBoundingClientRect()
      return { el, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 }
    })

    function update() {
      const { x: mx, y: my } = mouseRef.current
      for (const { el, cx, cy } of positionsRef.current) {
        const dx = mx - cx
        const dy = my - cy
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < GLOW_RADIUS) {
          const t = 1 - dist / GLOW_RADIUS
          const intensity = t * t
          el.style.backgroundColor = `rgba(255,255,255,${(intensity * 0.05).toFixed(4)})`
          el.style.borderColor = `rgba(255,255,255,${(0.025 + intensity * 0.015).toFixed(4)})`
        } else {
          el.style.backgroundColor = 'rgba(255,255,255,0)'
          el.style.borderColor = 'rgba(255,255,255,0.025)'
        }
      }
      rafRef.current = null
    }

    function handleMouseMove(e: MouseEvent) {
      mouseRef.current = { x: e.clientX, y: e.clientY }
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(update)
      }
    }

    // Recache on resize
    function handleResize() {
      for (const pos of positionsRef.current) {
        const rect = pos.el.getBoundingClientRect()
        pos.cx = rect.left + rect.width / 2
        pos.cy = rect.top + rect.height / 2
      }
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('resize', handleResize)
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  return (
    <div
      ref={containerRef}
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
      {Array.from({ length: CELL_COUNT }).map((_, i) => (
        <div
          key={i}
          data-cell=""
          style={{
            border: '1px solid rgba(255,255,255,0.025)',
            backgroundColor: 'rgba(255,255,255,0)',
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
          }}
        />
      ))}
    </div>
  )
}
