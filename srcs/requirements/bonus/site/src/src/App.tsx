import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Container, Host, Limbo, Vm } from './scenes'
import './App.css'

/*
 * How it works
 * ------------
 * The page is a tall scroll track with a sticky full-screen "stage".
 * Every scene has a `.portal` element whose aspect ratio matches the viewport.
 * The next scene is rendered *inside* that portal (scaled down), and a camera
 * transform zooms into the portal until the next scene fills the screen.
 * After the last scene (limbo), the next one is the host again: we jump back
 * to scrollY = 0, which looks identical, so the dive loops forever.
 */

type Rect = { x: number; y: number; w: number; h: number }

const SCENES = [Host, Vm, Container, Limbo]
const LABELS = ['hôte', 'vm', 'container', 'limbes']
const N = SCENES.length
const HOLD = 1 // screens of scroll spent looking at a scene
const DIVE = 1.25 // screens of scroll spent zooming into its portal
// Bottom corner radius (px) of each scene's portal = inner radius of its frame.
const PORTAL_RADIUS = [5, 9, 7, 7]
const SEG = HOLD + DIVE
const TOTAL = SEG * N

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

// Layout position of `el` relative to `root`, ignoring CSS transforms.
function layoutRect(el: HTMLElement, root: HTMLElement): Rect {
  let x = 0
  let y = 0
  let node: HTMLElement | null = el
  while (node && node !== root) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent as HTMLElement | null
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

type Frame = { W: number; H: number; p: number; rects: Rect[] }

export default function App() {
  const [frame, setFrame] = useState<Frame>(() => ({
    W: window.innerWidth,
    H: window.innerHeight,
    p: 0,
    rects: [],
  }))
  const [depth, setDepth] = useState(0)
  const slots = useRef<(HTMLDivElement | null)[]>([])
  const portals = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    let raf = 0

    const update = () => {
      raf = 0
      const W = window.innerWidth
      const H = window.innerHeight
      document.documentElement.style.setProperty('--ar', String(W / H))

      const p = window.scrollY / H
      if (p >= TOTAL - 0.01) {
        // We just dove into the host again: loop.
        window.scrollTo(0, 0)
        setDepth((d) => d + 1)
        return
      }

      const rects = SCENES.map((_, i) => {
        const el = portals.current[i]
        const root = slots.current[i]
        return el && root
          ? layoutRect(el, root)
          : { x: W * 0.4, y: H * 0.4, w: W * 0.2, h: H * 0.2 }
      })
      setFrame({ W, H, p, rects })
    }

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }

    schedule()
    document.fonts?.ready.then(schedule)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  const { W, H, p, rects } = frame
  const i = Math.min(Math.floor(p / SEG), N - 1)
  const seg = p - i * SEG
  const hold = clamp01(seg / HOLD)
  const dive = clamp01((seg - HOLD) / DIVE)
  const next = (i + 1) % N

  // Camera: exponential zoom towards the portal centre, which drifts to the
  // screen centre so that at the end the portal exactly fills the viewport.
  const r = rects[i] ?? { x: W * 0.4, y: H * 0.4, w: W * 0.2, h: H * 0.2 }
  const s = Math.min(0.999, r.w / W)
  const z = (1 / s) ** ease(dive)
  const k = (z - 1) / (1 / s - 1)
  const cx = r.x + r.w / 2
  const cy = r.y + r.h / 2
  const tx = cx + (W / 2 - cx) * k - z * cx
  const ty = cy + (H / 2 - cy) * k - z * cy

  // The level after `next` is drawn inside next's portal, so it never pops in.
  const next2 = (i + 2) % N
  const rn = rects[next] ?? r
  const sn = rn.w / W

  const active = dive > 0.5 ? next : i

  const kick = () => {
    setDepth(0)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const goTo = (idx: number) =>
    window.scrollTo({ top: idx * SEG * H, behavior: 'smooth' })

  return (
    <>
      <div className="track" style={{ height: TOTAL * H + H }}>
        <div className="stage" style={{ height: H }}>
          <div
            className="camera"
            style={{ transform: `translate(${tx}px, ${ty}px) scale(${z})` }}
          >
            {SCENES.map((Scene, idx) => {
              const role =
                idx === i ? 'current' : idx === next ? 'next' : idx === next2 ? 'next2' : 'hidden'
              const style: CSSProperties = { width: W, height: H }
              // Radii are in the slot's local (scaled) units. The next slot's
              // radius shrinks to 0 as it grows to fill the screen.
              let radius = 0
              if (role === 'next') {
                style.transform = `translate(${r.x}px, ${r.y}px) scale(${s})`
                radius = (PORTAL_RADIUS[i] * (1 - ease(dive))) / s
              }
              if (role === 'next2') {
                style.transform = `translate(${r.x + s * rn.x}px, ${r.y + s * rn.y}px) scale(${s * sn})`
                radius = PORTAL_RADIUS[next] / sn
              }
              if (radius) style.borderRadius = `0 0 ${radius}px ${radius}px`
              return (
                <div
                  key={idx}
                  ref={(el) => {
                    slots.current[idx] = el
                  }}
                  className={`slot slot-${role}`}
                  style={style}
                  aria-hidden={role !== 'current'}
                >
                  <Scene
                    h={role === 'current' ? hold : 0}
                    depth={depth}
                    onKick={kick}
                    portalRef={(el) => {
                      portals.current[idx] = el
                    }}
                  />
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <nav className="hud" aria-label="niveaux">
        <div className="hud-levels">
          {LABELS.map((label, idx) => (
            <button
              key={label}
              className={idx === active ? 'on' : ''}
              onClick={() => goTo(idx)}
            >
              <span className="hud-n">0{idx}</span>
              <span className="hud-label">{label}</span>
            </button>
          ))}
        </div>
        <span className="hud-depth">
          {depth === 0 ? 'réalité ?' : `rêve ×${depth}`}
        </span>
      </nav>
      <div className="progress" style={{ width: `${(p / TOTAL) * 100}%` }} />
    </>
  )
}
