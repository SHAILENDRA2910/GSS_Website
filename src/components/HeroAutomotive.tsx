import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { ArrowRight, ArrowUpRight, BookOpen, Boxes, Building2, Disc, Headset } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { Eyebrow, Reveal, buttonClasses } from './ui'
import { cn } from '../lib/utils'

/* ---------------------------------------------------------------- */
/* The five automotive platforms, arranged in a loop around the core  */
/* ---------------------------------------------------------------- */

interface PlatformDef {
  key: string
  name: string
  tagline: string
  modules: string
  icon: ComponentType<{ className?: string }>
  to: string
  /** center of the card in % of the stage */
  x: number
  y: number
  tip: 'above' | 'below'
  /** wider card — long titles (SQ / DMS) stay on one line */
  wide?: boolean
}

const PLATFORMS: PlatformDef[] = [
  {
    key: 'sq',
    name: 'Service & Quality',
    tagline: 'Service lifecycle management',
    modules: 'Ticketing · Warranty · Quality · Inventory · Refurbishment · Retrofit',
    icon: Headset,
    to: '/products/service-quality-management',
    x: 19.5,
    y: 41.4,
    tip: 'below',
    wide: true,
  },
  {
    key: 'dms',
    name: 'Dealer Management',
    tagline: 'Connected dealer operations',
    modules: 'Sales · Parts · Workshop · CRM · Finance · Warranty',
    icon: Building2,
    to: '/products/dealer-management-system',
    x: 80.5,
    y: 41.4,
    tip: 'below',
    wide: true,
  },
  {
    key: 'erp',
    name: 'ERP',
    tagline: 'Manufacturing & enterprise operations',
    modules: 'BOM · MES · Inventory · Quality · HR',
    icon: Boxes,
    to: '/products/erp-suite',
    x: 68.8,
    y: 78.4,
    tip: 'above',
  },
  {
    key: 'tlm',
    name: 'TLM',
    tagline: 'Technical knowledge & service information',
    modules: 'Technical Information · Service Documentation · Knowledge',
    icon: BookOpen,
    to: '/products/tlm',
    x: 50,
    y: 18.5,
    tip: 'below',
  },
  {
    key: 'coil',
    name: 'COILOPS',
    tagline: 'Coil processing operations',
    modules: 'Processing · Production · Inventory · Operations',
    icon: Disc,
    to: '/products/coilops',
    x: 31.2,
    y: 78.4,
    tip: 'above',
  },
]

/** Loop ring: a true circle through all five platform centers · stage space 640×620. */
const RING = { cx: 320, cy: 320, r: 205 }

/** Curved spokes: card → GSS Digital Core edge (core center ≈ 320,320). */
const CONNECTIONS = [
  { key: 'tlm', d: 'M320 150 Q 320 216 320 258' },
  { key: 'dms', d: 'M448 268 Q 400 282 428 290' },
  { key: 'erp', d: 'M398 462 Q 372 402 358 350' },
  { key: 'coil', d: 'M248 462 Q 272 402 286 350' },
  { key: 'sq', d: 'M222 268 Q 258 284 216 292' },
]

/** Param position of each card along the ellipse path (0 at rightmost point, clockwise). */
const CARD_T: Record<string, number> = {
  sq: 0.55, // left (198°)
  dms: 0.95, // upper right (-18°)
  erp: 0.15, // lower right (54°)
  tlm: 0.75, // top (270°)
  coil: 0.35, // lower left (126°)
}

const RING_LOOP_MS = 12000

/* ---------------------------------------------------------------- */
/* Hero                                                               */
/* ---------------------------------------------------------------- */

export default function HeroAutomotive() {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<SVGCircleElement>(null)
  const ringDot = useRef<SVGCircleElement>(null)
  const connPathRefs = useRef<Array<SVGPathElement | null>>([])
  const connDotRefs = useRef<Array<SVGCircleElement | null>>([])

  const [litKey, setLitKey] = useState<string>('erp')
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 50, damping: 18, mass: 0.6 })
  const sy = useSpring(my, { stiffness: 50, damping: 18, mass: 0.6 })
  const parallax = (v: MotionValue<number>, s: number) => useTransform(v, (n) => (reduce ? 0 : n * s))
  const coreX = parallax(sx, 8)
  const coreY = parallax(sy, 6)

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 2)
    my.set(((e.clientY - r.top) / r.height - 0.5) * 2)
  }

  /* one rAF clock: ring particle → lights the card it passes + spoke particles */
  useEffect(() => {
    if (reduce) return
    const ring = ringRef.current
    const dot = ringDot.current
    if (!ring || !dot) return
    const ringLen = ring.getTotalLength()
    const connTotals = connPathRefs.current.map((p) => (p ? p.getTotalLength() : 0))
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const t = ((((now - t0) % RING_LOOP_MS) + RING_LOOP_MS) % RING_LOOP_MS) / RING_LOOP_MS
      const pt = ring.getPointAtLength(t * ringLen)
      dot.setAttribute('cx', String(pt.x))
      dot.setAttribute('cy', String(pt.y))

      /* light whichever card the particle is travelling past */
      let current: string | null = null
      for (const p of PLATFORMS) {
        const ptCard = CARD_T[p.key]
        const d = Math.abs(t - ptCard)
        if (Math.min(d, 1 - d) < 0.055) current = p.key
      }
      setLitKey((prev) => (prev === current ? prev : (current as string)))

      /* particles gliding along each spoke */
      connPathRefs.current.forEach((cp, i) => {
        const cdot = connDotRefs.current[i]
        if (!cp || !cdot) return
        const len = connTotals[i]
        if (!len) return
        const p2 = (((now / 4800) + i * 0.23) % 1 + 1) % 1
        const pt2 = cp.getPointAtLength(p2 * len)
        cdot.setAttribute('cx', String(pt2.x))
        cdot.setAttribute('cy', String(pt2.y))
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [reduce])

  const litIndex = hoverIndex ?? PLATFORMS.findIndex((p) => p.key === litKey)

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden bg-[#FBFAF7] pb-8 pt-[6.75rem] sm:pt-28 lg:pt-[7.5rem]"
    >
      {/* ivory wash + faint grid + champagne glow */}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#FBFAF7] via-[#FAF7EF] to-white" />
      <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-60" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-44 left-1/3 h-[460px] w-[700px] rounded-full bg-gold-200/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 top-1/3 h-[380px] w-[380px] rounded-full bg-gold-100/60 blur-3xl"
      />
      <p className="sr-only">
        Five GSS automotive platforms — Service &amp; Quality, Dealer Management, ERP, TLM and COILOPS — connected in a
        loop around the GSS Digital Core.
      </p>

      <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-5 sm:px-8 lg:grid-cols-[0.42fr_0.58fr] lg:gap-2">
        {/* ---------------- Left: copy ---------------- */}
        <div className="flex flex-col items-start gap-6 pb-2">
          <Reveal y={14}>
            <Eyebrow>Automotive Software • SaaS • Digital Engineering</Eyebrow>
          </Reveal>
          <Reveal delay={0.08}>
            <h1
              id="hero-heading"
              className="font-display text-[2.4rem] font-bold leading-[1.06] tracking-[-0.028em] text-ink-900 text-balance sm:text-[3.1rem] lg:text-[3.6rem]"
            >
              Software Built for Automotive.{' '}
              <span className="relative inline-block">
                <span className="text-gold-600">Designed to Scale Beyond.</span>
                <svg
                  aria-hidden="true"
                  className="absolute -bottom-1.5 left-0 w-full"
                  viewBox="0 0 220 10"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M2 8C60 2.5 160 2.5 218 6.5"
                    stroke="#C99A3D"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.55"
                  />
                </svg>
              </span>
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="max-w-xl text-[17px] leading-[1.72] text-ink-500" style={{ letterSpacing: '-0.004em' }}>
              Connected SaaS platforms built around real-world automotive and manufacturing operations — designed to
              evolve across industries.
            </p>
          </Reveal>
          <Reveal delay={0.24} className="flex flex-wrap items-center gap-4">
            <Link to="/products" className={cn(buttonClasses('primary', 'lg'), 'group')}>
              Explore Our Platforms
              <ArrowRight
                className="size-[18px] transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link to="/contact" className={cn(buttonClasses('secondary', 'lg'), 'group')}>
              Build With GSS
              <ArrowUpRight
                className="size-[18px] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Reveal>
        </div>

        {/* ---------------- Right: the loop ecosystem (desktop) ---------------- */}
        <motion.div
          ref={stageRef}
          onMouseMove={onMouseMove}
          onMouseLeave={() => {
            mx.set(0)
            my.set(0)
          }}
          className="relative hidden h-[620px] lg:block"
          role="img"
          aria-label="The GSS platform loop: five SaaS platforms arranged in a circle around the GSS Digital Core, connected by a golden thread"
        >
          {/* soft radial glow behind the core */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 size-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold-200/35 blur-3xl"
          />

          {/* connection spokes + their particles */}
          <svg
            aria-hidden="true"
            viewBox="0 0 640 620"
            preserveAspectRatio="xMidYMid meet"
            className="absolute inset-0 z-[8] h-full w-full"
            fill="none"
          >
            {CONNECTIONS.map((c, i) => (
              <g key={c.key}>
                <mask id={`conn-fade-${i}`}>
                  <rect width="640" height="620" fill="white" />
                  <ellipse cx={RING.cx} cy={RING.cy} rx="118" ry="58" fill="black" />
                </mask>
                <g mask={`url(#conn-fade-${i})`}>
                  <path
                    d={c.d}
                    stroke={litIndex === i ? '#c9a451' : '#e2d5b3'}
                    strokeWidth={litIndex === i ? 1.9 : 1}
                    strokeOpacity={litIndex === i ? 0.95 : 0.5}
                    strokeLinecap="round"
                    style={{ transition: 'stroke 0.4s, stroke-opacity 0.4s, stroke-width 0.4s' }}
                  />
                  <motion.path
                    d={c.d}
                    stroke="#d7b56e"
                    strokeOpacity={litIndex === i ? 0.9 : 0.32}
                    strokeWidth="1.1"
                    strokeLinecap="round"
                    className="thread-line"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1, delay: 1 + i * 0.12, ease: [0.21, 0.61, 0.35, 1] }}
                  />
                  <path
                    ref={(el) => {
                      connPathRefs.current[i] = el
                    }}
                    d={c.d}
                    stroke="none"
                    opacity="0"
                  />
                  <circle
                    ref={(el) => {
                      connDotRefs.current[i] = el
                    }}
                    r="3"
                    fill="#C99A3D"
                    opacity="0.8"
                    style={{ filter: 'drop-shadow(0 0 5px rgba(201,154,61,0.8))' }}
                  />
                </g>
              </g>
            ))}

            {/* the loop ring — a true circle */}
            <circle cx={RING.cx} cy={RING.cy} r={RING.r + 34} stroke="#f1ead8" strokeWidth="1" fill="none" />
            <circle cx={RING.cx} cy={RING.cy} r={RING.r} stroke="#eadcbc" strokeWidth="1.4" fill="none" />
            <circle
              cx={RING.cx}
              cy={RING.cy}
              r={RING.r}
              stroke="#d7b56e"
              strokeWidth="1.3"
              strokeOpacity="0.55"
              strokeLinecap="round"
              fill="none"
              className="thread-line"
            />
            <circle ref={ringRef} cx={RING.cx} cy={RING.cy} r={RING.r} stroke="none" fill="none" />
            {/* the particle travelling the loop */}
            <circle
              ref={ringDot}
              r="4.5"
              fill="#C99A3D"
              opacity="0.95"
              style={{ filter: 'drop-shadow(0 0 7px rgba(201,154,61,0.9))' }}
            />
          </svg>

          {/* GSS DIGITAL CORE */}
          <motion.div style={{ x: coreX, y: coreY }} className="absolute left-1/2 top-1/2 z-20">
            <div className="-translate-x-1/2 -translate-y-1/2">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.4, duration: 0.75, type: 'spring', stiffness: 200, damping: 20 }}
                className="relative w-[228px] rounded-[1.9rem] border border-gold-200/80 bg-white/90 px-6 py-5 text-center shadow-lift backdrop-blur-xl"
              >
                <motion.div
                  aria-hidden="true"
                  animate={reduce ? {} : { opacity: [0.35, 0.75, 0.35] }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute -inset-2.5 rounded-[2.2rem] border border-gold-300/50"
                />
                <img src={`${import.meta.env.BASE_URL}images/brand/logo-squirrel.png`} alt="" aria-hidden="true" className="mx-auto h-10 w-auto" />
                <p className="mt-2.5 font-display text-[13px] font-bold uppercase tracking-[0.2em] text-ink-900">
                  GSS Digital Core
                </p>
                <p className="mt-1 text-[10.5px] font-medium text-ink-400">Connected Enterprise Software</p>
                <span aria-hidden="true" className="relative mx-auto mt-3 block h-0.5 w-16 overflow-hidden rounded-full bg-ink-100">
                  <motion.span
                    animate={reduce ? {} : { x: ['-100%', '220%'] }}
                    transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-gold-500 to-transparent"
                  />
                </span>
              </motion.div>
            </div>
          </motion.div>

          {/* five platforms on the loop */}
          {PLATFORMS.map((p, i) => {
            const isLit = litIndex === i
            const Icon = p.icon
            return (
              <div
                key={p.key}
                className="absolute z-30"
                style={{ left: `${p.x}%`, top: `${p.y}%`, transform: 'translate(-50%,-50%)' }}
                onMouseEnter={() => setHoverIndex(i)}
                onMouseLeave={() => setHoverIndex(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.8 + i * 0.12, type: 'spring', stiffness: 240, damping: 19 }}
                  className={cn('transition-transform duration-400', isLit && 'scale-[1.06]')}
                >
                  <Link
                    to={p.to}
                    onFocus={() => setHoverIndex(i)}
                    onBlur={() => setHoverIndex(null)}
                    aria-label={`${p.name} — ${p.tagline}. Open product page.`}
                    className={cn(
                      'group relative flex items-start gap-3 rounded-2xl border bg-white/92 p-3.5 shadow-soft backdrop-blur-xl transition-all duration-400 outline-none',
                      p.wide ? 'w-[238px] xl:w-[246px]' : 'w-[192px] xl:w-[204px]',
                      isLit ? 'border-gold-400/90 shadow-gold' : 'border-ink-100 hover:border-gold-300',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-400',
                        isLit ? 'bg-gradient-to-b from-gold-300 to-gold-500 text-ink-950' : 'bg-gold-50 text-gold-600',
                      )}
                    >
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-display text-[13px] font-bold uppercase tracking-wide text-ink-900">
                        {p.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-ink-500">{p.tagline}</span>
                    </span>
                    {/* module preview */}
                    <span
                      className={cn(
                        'pointer-events-none absolute left-1/2 z-40 w-[232px] -translate-x-1/2 rounded-xl border border-gold-200/80 bg-white/95 px-3 py-2 text-center text-[10.5px] font-semibold leading-snug text-ink-600 shadow-lift transition-all duration-300',
                        p.tip === 'below' ? 'top-[calc(100%+10px)]' : 'bottom-[calc(100%+10px)]',
                        isLit
                          ? 'translate-y-0 opacity-100'
                          : cn('opacity-0', p.tip === 'below' ? 'translate-y-1' : '-translate-y-1'),
                      )}
                    >
                      <span className="mb-0.5 block text-[8.5px] font-bold uppercase tracking-[0.18em] text-gold-700">
                        Modules
                      </span>
                      {p.modules}
                    </span>
                  </Link>
                </motion.div>
              </div>
            )
          })}
        </motion.div>

        {/* ---------------- Mobile: clean vertical thread ---------------- */}
        <div className="mt-4 flex flex-col items-center gap-2 lg:hidden" role="group" aria-label="GSS platforms">
          <Reveal delay={0.1}>
            <div className="flex flex-col items-center rounded-2xl border border-gold-200/80 bg-white/90 px-6 py-4 text-center shadow-lift">
              <img src={`${import.meta.env.BASE_URL}images/brand/logo-squirrel.png`} alt="" aria-hidden="true" className="h-8 w-auto" />
              <p className="mt-1.5 font-display text-[12px] font-bold uppercase tracking-[0.2em] text-ink-900">
                GSS Digital Core
              </p>
              <p className="mt-0.5 text-[11px] text-ink-400">Connected Enterprise Software</p>
            </div>
          </Reveal>
          {PLATFORMS.map((p, i) => {
            const Icon = p.icon
            return (
              <Reveal key={p.key} delay={0.16 + i * 0.07} className="w-full max-w-[420px]">
                <span aria-hidden="true" className="mx-auto mb-2 block h-4 w-px bg-gradient-to-b from-gold-300/70 to-gold-400/80" />
                <Link
                  to={p.to}
                  className="flex w-full items-start gap-3.5 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft transition-all duration-300 hover:border-gold-300 hover:shadow-lift"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-600">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display text-[14px] font-bold uppercase tracking-wide text-ink-900">
                        {p.name}
                      </span>
                      <ArrowUpRight className="size-4 shrink-0 text-ink-300" aria-hidden="true" />
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-ink-500">{p.tagline}</span>
                    <span className="mt-1.5 block text-[9.5px] font-semibold uppercase tracking-[0.1em] text-gold-700/90">
                      {p.modules}
                    </span>
                  </span>
                </Link>
              </Reveal>
            )
          })}
        </div>
      </div>

      {/* ---------------- bottom product strip ---------------- */}
      <Reveal y={10} className="relative mx-auto mt-2 max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-ink-100 py-5">
          <span className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-gold-700">
            Our Automotive Platforms
          </span>
          {PLATFORMS.map((p) => (
            <Link
              key={p.key}
              to={p.to}
              className="group flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-[0.14em] text-ink-500 transition-colors hover:text-ink-950"
            >
              <span className="size-1 rounded-full bg-gold-300 transition-colors group-hover:bg-gold-500" aria-hidden="true" />
              {p.name}
            </Link>
          ))}
          <Link
            to="/products"
            className="ml-auto hidden items-center gap-1.5 text-[13px] font-semibold text-gold-700 transition-colors hover:text-gold-600 sm:flex"
          >
            View all products
            <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>
    </section>
  )
}
