import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { ClerkProvider, SignInButton, SignOutButton, useUser } from '@clerk/react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import battlefieldBackground from './assets/war-battlefield-bg.jpg'
import infantryHeavyImage from './assets/infantry_heavy.jpeg.jpeg'
import tankCutout from './assets/tank-choice-cutout.png'
import soldierHat from './assets/hat-cutout.png'
import soldierLeftLeg from './assets/left-cutout.png'
import soldierRightLeg from './assets/right-cutout.png'
import './App.css'

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? ''

function ClerkHeaderActions() {
  const { isLoaded, isSignedIn, user } = useUser()

  if (!isLoaded) {
    return <button className="login-button" type="button" disabled>Loading…</button>
  }

  if (!isSignedIn) {
    return (
      <SignInButton mode="modal">
        <button className="login-button" type="button">Login</button>
      </SignInButton>
    )
  }

  const userLabel = user.fullName || user.username || user.primaryEmailAddress?.emailAddress || 'Signed in'

  return (
    <div className="account-actions">
      <span className="header-user-name" title={userLabel} aria-live="polite">{userLabel}</span>
      <SignOutButton redirectUrl="/">
        <button className="login-button" type="button">Sign out</button>
      </SignOutButton>
    </div>
  )
}

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const pageTitle = pathname === '/merges-and-combos-vs' ? 'Merges & Combos VS' : 'Home'

  return (
    <header className="site-header">
      <Link className="header-title" to="/" onClick={() => setMenuOpen(false)}>
        {pageTitle}
      </Link>
      <div className="header-actions">
        {clerkPublishableKey ? (
          <ClerkHeaderActions />
        ) : (
          <button className="login-button" type="button" disabled title="Set VITE_CLERK_PUBLISHABLE_KEY in .env.local to enable Clerk sign-in">
            Login
          </button>
        )}
        <button
          className={`menu-toggle${menuOpen ? ' is-open' : ''}`}
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
      {menuOpen && (
        <nav className="site-menu" id="site-menu" aria-label="Main menu">
          <NavLink to="/" onClick={() => setMenuOpen(false)}>Home</NavLink>
          <NavLink to="/merges-and-combos-vs" onClick={() => setMenuOpen(false)}>
            Merges and Combos VS
          </NavLink>
        </nav>
      )}
    </header>
  )
}

type Point = { x: number; y: number }
type Track = { from: Point; to: Point; cleats: Point[] }
type Attack = Point & { id: number; scale: number; rotation: number }
type PointerAction = { id: number; mode: 'move' | 'attack'; start: Point; last: Point; cleatAnchor: Point; offset: Point; moved: boolean }
type SoldierMotion = { id: number; from: Point; to: Point; duration: number; steps: number }

const FIELD_WIDTH = 1344
const FIELD_HEIGHT = 756
const INITIAL_TANK: Point = { x: FIELD_WIDTH * 0.5, y: FIELD_HEIGHT * 0.64 }
const soldierAnchor = (point: Point): Point => ({ x: point.x - 70, y: point.y + 8 })
const getFieldView = (bounds: DOMRect) => {
  const scale = Math.max(bounds.width / FIELD_WIDTH, bounds.height / FIELD_HEIGHT)
  const visibleWidth = bounds.width / scale
  const visibleHeight = bounds.height / scale
  const left = (FIELD_WIDTH - visibleWidth) / 2
  const top = (FIELD_HEIGHT - visibleHeight) / 2
  return { scale, left, top, right: left + visibleWidth, bottom: top + visibleHeight }
}
const outerFlames = [
  'M-12 13c-11-8-7-17-2-23 0 6 4 8 6 12 3-10 3-18 0-25 13 8 18 20 13 30 9-7 11-13 9-20 13 13 13 26 4 34-8 7-20 5-30-8Z',
  'M-15 12c-8-10-5-17 1-25 1 8 5 10 6 14 5-8 4-17 2-23 13 6 16 17 10 28 8-5 12-11 11-17 12 11 10 26 0 34-10 8-22 2-30-11Z',
  'M-11 14c-12-7-11-18-4-27 0 8 3 10 6 13 2-12 8-17 5-26 15 11 15 20 9 31 8-4 12-10 11-17 11 12 8 26-2 33-9 6-19 2-25-7Z',
]
const innerFlames = [
  'M-8 12c-7-7-4-13 0-18 1 5 4 6 5 9 3-7 2-12 1-17 10 8 13 16 8 23 6-4 7-7 7-12 8 10 5 21-4 24-6 2-12-2-17-9Z',
  'M-7 12c-5-8-2-13 3-18 0 5 2 7 4 9 2-7 0-11-2-16 10 5 14 15 8 22 7-3 9-7 8-11 7 10 3 21-6 23-6 1-11-3-15-9Z',
  'M-9 11c-5-6-3-12 2-18 0 5 3 7 4 10 4-7 2-12 1-16 9 7 11 14 6 22 7-4 8-7 8-12 8 11 3 20-6 22-6 1-11-2-15-8Z',
]

function ConquestScene() {
  return <img className="conquest-scene" src={battlefieldBackground} alt="" aria-hidden="true" />
}

function Battlefield() {
  const [tank, setTank] = useState<Point>(INITIAL_TANK)
  const [heading, setHeading] = useState(0)
  const [tracks, setTracks] = useState<Track[]>([])
  const [attacks, setAttacks] = useState<Attack[]>([])
  const [activeBlast, setActiveBlast] = useState<number | null>(null)
  const [soldierMotion, setSoldierMotion] = useState<SoldierMotion>(() => ({
    id: 0,
    from: { x: 150, y: FIELD_HEIGHT - 90 },
    to: soldierAnchor(INITIAL_TANK),
    duration: 8,
    steps: 20,
  }))
  const actionRef = useRef<PointerAction | null>(null)
  const nextAttackId = useRef(0)
  const movementFrame = useRef<number | null>(null)
  const soldierLanding = useRef(soldierAnchor(INITIAL_TANK))

  const sendSoldierToTank = (tankPosition: Point) => {
    const to = soldierAnchor(tankPosition)
    const from = soldierLanding.current
    soldierLanding.current = to
    setSoldierMotion((current) => ({
      id: current.id + 1,
      from,
      to,
      duration: 2.2,
      steps: 6,
    }))
  }

  const fieldPoint = (event: ReactPointerEvent<HTMLDivElement>): Point => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const view = getFieldView(bounds)
    return {
      x: view.left + (event.clientX - bounds.left) / view.scale,
      y: view.top + (event.clientY - bounds.top) / view.scale,
    }
  }

  const beginAction = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return
    if (movementFrame.current !== null) {
      window.cancelAnimationFrame(movementFrame.current)
      movementFrame.current = null
    }
    const point = fieldPoint(event)
    const onTank = (event.target as HTMLElement).closest('[data-battle-tank]') !== null
    const tankPoint = onTank ? tank : point
    actionRef.current = {
      id: event.pointerId,
      mode: onTank ? 'move' : 'attack',
      start: point,
      last: tankPoint,
      cleatAnchor: tankPoint,
      offset: onTank ? { x: tank.x - point.x, y: tank.y - point.y } : { x: 0, y: 0 },
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (onTank) event.preventDefault()
  }

  const moveAction = (event: ReactPointerEvent<HTMLDivElement>) => {
    const action = actionRef.current
    if (!action || action.id !== event.pointerId || action.mode !== 'move') return
    const pointer = fieldPoint(event)
    const bounds = event.currentTarget.getBoundingClientRect()
    const view = getFieldView(bounds)
    const point = {
      x: Math.max(view.left + 38, Math.min(view.right - 38, pointer.x + action.offset.x)),
      y: Math.max(view.top + 55, Math.min(view.bottom - 55, pointer.y + action.offset.y)),
    }
    const dx = point.x - action.last.x
    const dy = point.y - action.last.y
    if (Math.hypot(dx, dy) < 2) return
    setTank(point)
    const anchorDx = point.x - action.cleatAnchor.x
    const anchorDy = point.y - action.cleatAnchor.y
    const anchorDistance = Math.hypot(anchorDx, anchorDy)
    const cleats: Point[] = []
    if (anchorDistance >= 10) {
      const count = Math.floor(anchorDistance / 10)
      for (let index = 0; index < count; index += 1) {
        const along = ((index + 1) * 10) / anchorDistance
        cleats.push({
          x: action.cleatAnchor.x + anchorDx * along,
          y: action.cleatAnchor.y + anchorDy * along,
        })
      }
      const remaining = anchorDistance % 10
      action.cleatAnchor = {
        x: point.x - (anchorDx / anchorDistance) * remaining,
        y: point.y - (anchorDy / anchorDistance) * remaining,
      }
    }
    setTracks((existing) => [...existing, { from: action.last, to: point, cleats }])
    setHeading((Math.atan2(dx, -dy) * 180) / Math.PI)
    action.last = point
    action.moved = true
  }

  const endAction = (event: ReactPointerEvent<HTMLDivElement>) => {
    const action = actionRef.current
    if (!action || action.id !== event.pointerId) return
    actionRef.current = null
    if (action.mode === 'move') {
      if (action.moved) sendSoldierToTank(action.last)
      return
    }
    const point = fieldPoint(event)
    const bounds = event.currentTarget.getBoundingClientRect()
    const view = getFieldView(bounds)
    if (Math.hypot(point.x - action.start.x, point.y - action.start.y) * view.scale > 10) return

    const dx = point.x - tank.x
    const dy = point.y - tank.y
    const distance = Math.hypot(dx, dy) || 1
    const travel = Math.max(0, distance - 90)
    const approachPoint = {
      x: tank.x + (dx / distance) * travel,
      y: tank.y + (dy / distance) * travel,
    }
    setHeading((Math.atan2(dx, -dy) * 180) / Math.PI)

    if (travel > 0) {
      const duration = Math.min(4200, Math.max(1600, distance * 3.5))
      let startedAt: number | null = null
      let previousPoint = tank
      let cleatAnchor = tank
      const moveTank = (timestamp: number) => {
        startedAt ??= timestamp
        const progress = Math.min(1, (timestamp - startedAt) / duration)
        const easedProgress = progress * progress * (3 - 2 * progress)
        const nextPoint = {
          x: tank.x + (approachPoint.x - tank.x) * easedProgress,
          y: tank.y + (approachPoint.y - tank.y) * easedProgress,
        }
        const anchorDx = nextPoint.x - cleatAnchor.x
        const anchorDy = nextPoint.y - cleatAnchor.y
        const anchorDistance = Math.hypot(anchorDx, anchorDy)
        const cleats: Point[] = []
        if (anchorDistance >= 10) {
          const count = Math.floor(anchorDistance / 10)
          for (let index = 0; index < count; index += 1) {
            const along = ((index + 1) * 10) / anchorDistance
            cleats.push({
              x: cleatAnchor.x + anchorDx * along,
              y: cleatAnchor.y + anchorDy * along,
            })
          }
          const remaining = anchorDistance % 10
          cleatAnchor = {
            x: nextPoint.x - (anchorDx / anchorDistance) * remaining,
            y: nextPoint.y - (anchorDy / anchorDistance) * remaining,
          }
        }
        setTank(nextPoint)
        setTracks((existing) => [...existing, { from: previousPoint, to: nextPoint, cleats }])
        previousPoint = nextPoint

        if (progress < 1) {
          movementFrame.current = window.requestAnimationFrame(moveTank)
        } else {
          movementFrame.current = null
          sendSoldierToTank(approachPoint)
        }
      }
      movementFrame.current = window.requestAnimationFrame(moveTank)
    }

    const id = nextAttackId.current++
    setAttacks((existing) => [...existing, { ...point, id, scale: 0.82 + (id % 4) * 0.12, rotation: (id * 67) % 360 }])
    setActiveBlast(id)
    window.setTimeout(() => setActiveBlast((current) => current === id ? null : current), 850)
  }

  return (
    <div
      className="battlefield"
      aria-label="Interactive top-down battlefield. Drag the tank to move it, or click the terrain to attack."
      onPointerDown={beginAction}
      onPointerMove={moveAction}
      onPointerUp={endAction}
      onPointerCancel={() => {
        const action = actionRef.current
        if (action?.mode === 'move' && action.moved) sendSoldierToTank(action.last)
        actionRef.current = null
      }}
    >
      <ConquestScene />
      <svg className="battle-effects" viewBox={`0 0 ${FIELD_WIDTH} ${FIELD_HEIGHT}`} preserveAspectRatio="xMidYMid slice" role="group" aria-label="Tank tracks and battlefield impacts">
        <defs>
          <linearGradient id="flame-body" x1="0" y1="1" x2="0" y2="0">
            <stop stopColor="#b92f1b" />
            <stop offset=".42" stopColor="#f05a20" />
            <stop offset=".78" stopColor="#ffad3d" />
            <stop offset="1" stopColor="#ffe28a" />
          </linearGradient>
          <linearGradient id="flame-inner" x1="0" y1="1" x2="0" y2="0">
            <stop stopColor="#ff8a28" />
            <stop offset=".62" stopColor="#ffd35e" />
            <stop offset="1" stopColor="#fff3b5" />
          </linearGradient>
          <radialGradient id="flame-core">
            <stop stopColor="#fffde0" />
            <stop offset=".55" stopColor="#fff0a1" />
            <stop offset="1" stopColor="#ffc347" stopOpacity=".15" />
          </radialGradient>
          <radialGradient id="flame-halo">
            <stop stopColor="#ffb33f" stopOpacity=".72" />
            <stop offset=".55" stopColor="#f25a20" stopOpacity=".33" />
            <stop offset="1" stopColor="#f25a20" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="smoke-cloud">
            <stop stopColor="#171a18" stopOpacity=".88" />
            <stop offset=".58" stopColor="#252724" stopOpacity=".68" />
            <stop offset="1" stopColor="#252724" stopOpacity="0" />
          </radialGradient>
        </defs>
        {tracks.map((track, index) => {
          const fromX = track.from.x
          const fromY = track.from.y
          const toX = track.to.x
          const toY = track.to.y
          const dx = toX - fromX
          const dy = toY - fromY
          const length = Math.hypot(dx, dy) || 1
          const ux = dx / length
          const uy = dy / length
          const nx = -uy
          const ny = ux
          return (
            <g key={index} className="track-mark">
              {[-1, 1].map((side) => {
                const ox = nx * side * 7
                const oy = ny * side * 7
                return (
                  <g key={side}>
                    <path className="track-lane" d={`M${fromX + ox} ${fromY + oy} L${toX + ox} ${toY + oy}`} />
                    <path className="track-wear" d={`M${fromX + ox} ${fromY + oy} L${toX + ox} ${toY + oy}`} />
                    {track.cleats.map((cleat, groove) => {
                      const cx = cleat.x + ox
                      const cy = cleat.y + oy
                      return (
                        <path
                          key={groove}
                          className="tread-link"
                          d={`M${cx - nx * 2.5 - ux * 1.4} ${cy - ny * 2.5 - uy * 1.4} L${cx + nx * 2.5 + ux * 1.4} ${cy + ny * 2.5 + uy * 1.4}`}
                        />
                      )
                    })}
                  </g>
                )
              })}
            </g>
          )
        })}
        {attacks.map((attack) => (
          <g key={attack.id} className={`attack-effect flame-variant-${attack.id % 3}${activeBlast === attack.id ? ' blast-active' : ''}`} transform={`translate(${attack.x} ${attack.y}) scale(${attack.scale})`}>
            <ellipse className="scorch-mark" cx="0" cy="8" rx="27" ry="15" transform={`rotate(${attack.rotation} 0 8)`} />
            <path className="scorch-cracks" d="M-23 8l-8 5m54-14 8-5M-4 18l-5 8m16-34 5-7" />
            <circle className="ember ember-one" cx="-24" cy="-7" r="2.2" />
            <circle className="ember ember-two" cx="21" cy="-13" r="1.7" />
            <circle className="ember ember-three" cx="14" cy="17" r="2" />
            <ellipse className="smoke-puff smoke-one" cx="0" cy="-13" rx="10" ry="8" />
            <ellipse className="smoke-puff smoke-two" cx="-8" cy="-22" rx="11" ry="9" />
            <ellipse className="smoke-puff smoke-three" cx="8" cy="-30" rx="12" ry="10" />
            <ellipse className="smoke-puff smoke-four" cx="-3" cy="-39" rx="14" ry="11" />
            <ellipse className="smoke-puff smoke-five" cx="7" cy="-49" rx="13" ry="11" />
            <path className="impact-spikes" transform={`rotate(${attack.rotation})`} d="m0-16 3 11 8-9-4 12 13-2-12 6 10 8-13-4 1 13-6-12-7 11 2-13-12 5 9-9-13-4 13-1-6-11 11 7z" />
            <circle className="impact-flash" r="13" />
            <circle className={`impact-ring${activeBlast === attack.id ? ' is-active' : ''}`} r="8" />
            <ellipse className="flame-halo" cy="1" rx="29" ry="24" />
            <circle className="fire-glow" cy="3" r="15" />
            <path className="fire-shape fire-outer" d={outerFlames[attack.id % outerFlames.length]} />
            <path className="fire-shape fire-inner" d={innerFlames[attack.id % innerFlames.length]} />
            <path className="flame-tongue tongue-left" d="M-12 12c-5-7-3-13 1-19 0 5 2 6 3 8 2-6 2-10 0-14 8 6 10 14 6 21Z" />
            <path className="flame-tongue tongue-right" d="M6 13c-4-8-1-13 4-18 0 5 2 7 3 9 2-6 1-10-1-14 9 7 10 15 5 22Z" />
            <path className="fire-core" d="M-5 10c-3-4-1-8 2-11 0 3 2 4 3 6 2-3 2-6 1-9 6 5 7 12 3 16-3 3-7 2-9-2Z" />
          </g>
        ))}
        <g
          className="battle-tank"
          data-battle-tank
          role="img"
          aria-label="Draggable tank"
          transform={`translate(${tank.x} ${tank.y})`}
        >
          <g className="tank-facing" style={{ transform: `rotate(${heading}deg)` }}>
          <svg x="-36" y="-53" width="72" height="106" viewBox="0 0 72 106">
          <defs>
            <linearGradient id="tank-hull-shade" x1="0" y1="0" x2="1" y2=".8">
              <stop stopColor="#89916a" />
              <stop offset=".48" stopColor="#566247" />
              <stop offset="1" stopColor="#303b2e" />
            </linearGradient>
            <linearGradient id="tank-track-shade" x1="0" y1="0" x2="1" y2="0">
              <stop stopColor="#161b17" />
              <stop offset=".48" stopColor="#424438" />
              <stop offset="1" stopColor="#141a16" />
            </linearGradient>
            <linearGradient id="tank-armor-shade" x1="0" y1="0" x2=".8" y2="1">
              <stop stopColor="#92926a" />
              <stop offset="1" stopColor="#4b5941" />
            </linearGradient>
          </defs>
          <ellipse className="tank-shadow" cx="37" cy="57" rx="33" ry="50" />
          <g className="tank-treads">
            <rect className="tank-track" x="7" y="6" width="15" height="94" rx="7" />
            <rect className="tank-track" x="50" y="6" width="15" height="94" rx="7" />
            <path className="track-ridges" d="M9 14h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11M52 14h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11m-11 9h11" />
            <path className="tread-highlight" d="M8 16v-4q0-4 4-4m-4 82v4q0 4 4 4m40-86v-4q0-4 4-4m-4 82v4q0 4 4 4" />
            <g className="road-wheels">
              <circle cx="14.5" cy="23" r="3.2" /><circle cx="14.5" cy="43" r="3.2" /><circle cx="14.5" cy="63" r="3.2" /><circle cx="14.5" cy="83" r="3.2" />
              <circle cx="57.5" cy="23" r="3.2" /><circle cx="57.5" cy="43" r="3.2" /><circle cx="57.5" cy="63" r="3.2" /><circle cx="57.5" cy="83" r="3.2" />
            </g>
          </g>
          <path className="tank-hull" d="M23 16h26l7 12v50l-7 12H23l-7-12V28z" />
          <path className="tank-armor" d="M25 23h22l5 9v43l-5 9H25l-5-9V32z" />
          <path className="tank-deck" d="M24 28h24v10H24zm0 42h24v10H24z" />
          <path className="tank-seam" d="M23 39h26M23 67h26M26 25l-3 6m23-6 3 6" />
          <path className="tank-gun" d="M33 40h6V8h-6z" />
          <path className="gun-highlight" d="M34 10h2v29" />
          <path className="tank-mantlet" d="M30 37q6-4 12 0v7q-6 4-12 0z" />
          <path className="tank-turret" d="M25 43q11-10 22 0v17q-11 9-22 0z" />
          <path className="turret-highlight" d="M28 44q8-6 16 0" />
          <circle className="tank-hatch" cx="36" cy="52" r="4.5" />
          <path className="hatch-seam" d="M34 52h4m-2-2v4" />
          <circle className="tank-rivet" cx="23" cy="35" r="1" />
          <circle className="tank-rivet" cx="49" cy="35" r="1" />
          <circle className="tank-rivet" cx="23" cy="68" r="1" />
          <circle className="tank-rivet" cx="49" cy="68" r="1" />
          </svg>
          </g>
        </g>
        <g
          key={soldierMotion.id}
          className="field-soldier"
          aria-hidden="true"
          transform={`translate(${soldierMotion.to.x} ${soldierMotion.to.y})`}
        >
          <g
            className="soldier-entrance"
            style={{
              '--soldier-from-x': `${soldierMotion.from.x - soldierMotion.to.x}px`,
              '--soldier-from-y': `${soldierMotion.from.y - soldierMotion.to.y}px`,
              '--soldier-walk-duration': `${soldierMotion.duration}s`,
              '--soldier-step-count': String(soldierMotion.steps),
            } as CSSProperties}
          >
            <g transform="rotate(45)">
              <ellipse className="soldier-shadow" cx="0" cy="4" rx="11" ry="19" />
              <ellipse className="soldier-torso" cx="0" cy="1" rx="6.5" ry="12" />
              <image className="soldier-foot soldier-foot-left" href={soldierLeftLeg} x="-12" y="-33" width="10" height="25" preserveAspectRatio="xMidYMin meet" />
              <image className="soldier-foot soldier-foot-right" href={soldierRightLeg} x="2" y="-33" width="10" height="25" preserveAspectRatio="xMidYMin meet" />
              <path className="soldier-arm" d="M-5-5 -9-1 -8 3" />
              <g className="soldier-axe-swing">
                <path className="soldier-arm" d="M5-5 9-2 8-7" />
                <path className="soldier-axe-handle" d="M8-7 16-20" />
                <path className="soldier-axe-head" d="m16-20 1-5 6-2-2 6-5 2z" />
              </g>
              <image className="soldier-hat" href={soldierHat} x="-13" y="-21" width="26" height="28" preserveAspectRatio="xMidYMid meet" />
              <path className="soldier-hit-sparks" d="m21-23 3-4m-1 8 5-1m-8-7 1-4" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}

function HomePage() {
  return (
    <main className="home-page">
      <section className="hero-section">
        <Battlefield />
        <div className="hero-shade" />
        <div className="hero-copy">
          <p className="eyebrow"><span /> World War Machine · Strategy Hub</p>
          <h1>Plan the push.<br /><em>Own the front.</em></h1>
          <p className="hero-description">Build smarter merges and find the combinations that turn the tide.</p>
          <Link className="primary-link" to="/merges-and-combos-vs">
            Merges and Combos VS <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="hero-coordinate" aria-hidden="true">FIELD OPS / 01 — CONQUEST</div>
        <div className="hero-scroll" aria-hidden="true"><span /> COMMAND YOUR FRONT</div>
      </section>
    </main>
  )
}

function MergesPage() {
  const [selectedMode, setSelectedMode] = useState<'attack' | 'defense' | null>(null)
  const [imageZoomed, setImageZoomed] = useState(false)

  useEffect(() => {
    if (!imageZoomed) return
    const previousOverflow = document.body.style.overflow
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setImageZoomed(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [imageZoomed])

  return (
    <main className="content-page merges-page">
      <div className="page-intro">
        <p className="eyebrow"><span /> Field manual / 02</p>
        <h1>Merges &amp; Combos <em>VS</em></h1>
        <p>Prepare your units. Find the right merge and build a stronger formation.</p>
      </div>
      {selectedMode === null ? (
        <div className="mode-selector" aria-label="Choose a tank mode">
          <div className="mode-choice">
            <button className="mode-tank-button attack-mode" type="button" aria-label="Choose Attack mode" onClick={() => setSelectedMode('attack')}>
              <img className="mode-tank-image" src={tankCutout} alt="" draggable={false} />
            </button>
            <span className="mode-name">Attack</span>
          </div>
          <div className="mode-choice">
            <button className="mode-tank-button defense-mode" type="button" aria-label="Choose Defense mode" onClick={() => setSelectedMode('defense')}>
              <img className="mode-tank-image" src={tankCutout} alt="" draggable={false} />
            </button>
            <span className="mode-name">Defense</span>
          </div>
        </div>
      ) : (
        <section className="mode-view" aria-live="polite">
          <button className="back-button" type="button" onClick={() => setSelectedMode(null)}>
            <span aria-hidden="true">←</span> All modes
          </button>
          {selectedMode === 'attack' ? (
            <div className="matchup-view">
              <p className="eyebrow"><span /> Attack matchup / 01</p>
              <h2>Infantry vs Heavy Tank</h2>
              <button className="matchup-image-button" type="button" aria-label="View full-size matchup image" onClick={() => setImageZoomed(true)}>
                <img className="matchup-image" src={infantryHeavyImage} alt="Infantry facing a heavy tank" />
              </button>
            </div>
          ) : (
            <div className="defense-placeholder">
              <p className="eyebrow"><span /> Defense mode / 02</p>
              <h2>Defense</h2>
              <p>Defense matchups are being prepared.</p>
            </div>
          )}
        </section>
      )}
      {imageZoomed && selectedMode === 'attack' && (
        <div
          className="image-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Full-size matchup image"
          onClick={(event) => {
            if (event.target === event.currentTarget) setImageZoomed(false)
          }}
        >
          <button className="image-lightbox-close" type="button" onClick={() => setImageZoomed(false)}>
            Close <span aria-hidden="true">×</span>
          </button>
          <img className="image-lightbox-image" src={infantryHeavyImage} alt="Infantry facing a heavy tank" />
        </div>
      )}
    </main>
  )
}

function AppRoutes() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/merges-and-combos-vs" element={<MergesPage />} />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </>
  )
}

function App() {
  const app = (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )

  return clerkPublishableKey ? (
    <ClerkProvider publishableKey={clerkPublishableKey}>{app}</ClerkProvider>
  ) : app
}

export default App
