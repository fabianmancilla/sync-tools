import { useEffect, useState } from 'react'

const COLORS = [
  'bg-primary',
  'bg-emerald-500',
  'bg-yellow-400',
  'bg-blue-500',
  'bg-pink-500',
  'bg-orange-400',
]

const PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  color: COLORS[i % COLORS.length],
  left: `${8 + i * 7.5}%`,
  delay: `${i * 0.08}s`,
  size: i % 3 === 0 ? 'w-2 h-2' : 'w-1.5 h-1.5',
}))

export function ConfettiCelebration() {
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 2000)
    return () => clearTimeout(timer)
  }, [])

  if (!visible) return null

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {PARTICLES.map((p) => (
        <div
          key={p.id}
          className={`absolute top-0 rounded-sm animate-confetti-fall ${p.color} ${p.size}`}
          style={{
            left: p.left,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  )
}
