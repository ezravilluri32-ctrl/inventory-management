import React, { useEffect, useRef } from 'react'

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  life: number
  decay: number
  type: 'ember' | 'glint'
  rotation: number
  rotationSpeed: number
}

export interface SparkCursorProps {
  /** Maximum number of simultaneous sparks (default: 130) */
  maxSparks?: number
  /** Whether the spark cursor effect is enabled (default: true) */
  enabled?: boolean
}

/**
 * SparkCursor
 * High-performance, physics-based fire spark mouse follower.
 * Emits pure, incandescent fire sparks, buoyant burning embers, and crackling diamond glints
 * that trail and float naturally behind the mouse without any enclosing glass bubble.
 * Actively reacts with fiery spark bursts when hovering over page icons and input fields.
 */
export function SparkCursor({ maxSparks = 130, enabled = true }: SparkCursorProps): React.JSX.Element | null {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    // Honor user preference for reduced motion
    const prefersReducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false

    // Detect touch-only coarse devices
    const isTouchOnly =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(hover: none) and (pointer: coarse)').matches
        : false

    if (isTouchOnly) return

    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Position state
    let targetX = -200
    let targetY = -200
    let orbX = -200
    let orbY = -200
    let prevOrbX = -200
    let prevOrbY = -200

    // Visual attributes
    let cursorAlpha = 0
    let targetAlpha = 0
    let isHovering = false
    let isHoveringIcon = false
    let isHoveringInput = false
    let lastSparkTarget: Element | null = null

    // Animation & particles
    let animationFrameId: number | null = null
    const sparks: Spark[] = []
    let idleCounter = 0
    let lastTime = performance.now()

    // Resize canvas with devicePixelRatio for sharp rendering
    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1
      const width = window.innerWidth
      const height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas, { passive: true })

    // Helper: spawn fire sparks
    const spawnSpark = (
      x: number,
      y: number,
      count = 1,
      isBurst = false,
      isGlintChance = 0.32,
    ) => {
      if (prefersReducedMotion) return

      for (let i = 0; i < count; i++) {
        if (sparks.length >= maxSparks) {
          sparks.shift() // Evict oldest spark to maintain 60fps budget
        }

        const isGlint = Math.random() < isGlintChance
        const angle = Math.random() * Math.PI * 2
        const speed = isBurst
          ? 1.8 + Math.random() * 4.6
          : 0.4 + Math.random() * 2.2

        sparks.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (isBurst ? 0.6 : 0.95), // Upward buoyant thermal draft
          size: isGlint ? 2.6 + Math.random() * 2.4 : 1.5 + Math.random() * 2.6,
          life: 1.0,
          decay: isBurst ? 0.018 + Math.random() * 0.022 : 0.013 + Math.random() * 0.018,
          type: isGlint ? 'glint' : 'ember',
          rotation: Math.random() * Math.PI,
          rotationSpeed: (Math.random() - 0.5) * 0.1,
        })
      }
    }

    // Pointer move listener
    const onPointerMove = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
      targetAlpha = 1
      idleCounter = 0

      // First time appearing: snap into vicinity
      if (orbX < -100) {
        orbX = targetX
        orbY = targetY
        prevOrbX = targetX
        prevOrbY = targetY
      }

      // Check if hovering over page icons or input fields
      const hoveredElement = document.elementFromPoint(e.clientX, e.clientY)

      const iconTarget = hoveredElement
        ? (hoveredElement.closest(
            '.os-nav-link, .os-brand, .os-brand-mark, .os-theme-toggle, .os-notification-button, .os-menu-button, .os-profile-trigger, .os-store-switcher, .os-product-action, .os-catalog-item-add, .landing-brand-mark, .landing-brand, svg, .os-icon, [data-icon], button:has(svg)',
          ) as HTMLElement | null)
        : null

      const inputTarget = hoveredElement
        ? (hoveredElement.closest(
            'input, select, textarea, .os-search, .os-field input, .os-billing-category-select, [contenteditable="true"]',
          ) as HTMLElement | null)
        : null

      isHoveringIcon = Boolean(iconTarget)
      isHoveringInput = Boolean(inputTarget)
      isHovering =
        isHoveringIcon ||
        isHoveringInput ||
        Boolean(
          hoveredElement &&
            hoveredElement.closest(
              'a, button, [role="button"], .landing-chip, .landing-nav__dock-link, [data-interactive]',
            ),
        )

      // Actively burst fire sparks when entering an icon or input field
      const activeTarget = iconTarget || inputTarget
      if (activeTarget && activeTarget !== lastSparkTarget) {
        lastSparkTarget = activeTarget
        if (isHoveringIcon) {
          spawnSpark(targetX, targetY, 12, true, 0.45)
        } else if (isHoveringInput) {
          spawnSpark(targetX, targetY, 14, true, 0.35)
        }
      } else if (!activeTarget) {
        lastSparkTarget = null
      }

      // Start animation loop if stopped
      if (!animationFrameId) {
        lastTime = performance.now()
        animationFrameId = requestAnimationFrame(renderLoop)
      }
    }

    // Pointer down / click burst listener
    const onPointerDown = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
      targetAlpha = 1
      idleCounter = 0
      spawnSpark(targetX, targetY, 18, true, 0.45)
    }

    // Focus listener: burst fire sparks when an input field is focused
    const onFocusIn = (e: FocusEvent) => {
      if (prefersReducedMotion) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        typeof target.matches === 'function' &&
        target.matches('input, select, textarea, [contenteditable="true"]')
      ) {
        const rect = target.getBoundingClientRect()
        const sparkX = rect.left + Math.min(rect.width * 0.5, 80)
        const sparkY = rect.top + rect.height * 0.5
        spawnSpark(sparkX, sparkY, 14, true, 0.4)
        if (!animationFrameId) {
          lastTime = performance.now()
          animationFrameId = requestAnimationFrame(renderLoop)
        }
      }
    }

    // Pointer leave / window blur listener
    const onPointerLeave = () => {
      targetAlpha = 0
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('focusin', onFocusIn, { passive: true })
    document.addEventListener('mouseleave', onPointerLeave)
    window.addEventListener('blur', onPointerLeave)

    // Render loop
    const renderLoop = (time: number) => {
      const dt = Math.min((time - lastTime) / 16.667, 2.5) // Normalized delta time
      lastTime = time

      // Fluid pointer follow with very slight natural delay (LERP)
      const LERP_FACTOR = 0.22
      orbX += (targetX - orbX) * LERP_FACTOR * dt
      orbY += (targetY - orbY) * LERP_FACTOR * dt

      cursorAlpha += (targetAlpha - cursorAlpha) * 0.16 * dt

      // Calculate motion speed & spawn trailing fire sparks
      const dx = orbX - prevOrbX
      const dy = orbY - prevOrbY
      const moveDistance = Math.hypot(dx, dy)
      prevOrbX = orbX
      prevOrbY = orbY

      if (cursorAlpha > 0.05 && moveDistance > 1.0) {
        const bonus = isHoveringIcon || isHoveringInput ? 2 : 0
        const sparksToSpawn = Math.min(Math.floor(moveDistance * 0.32) + 1 + bonus, 5)
        spawnSpark(orbX, orbY, sparksToSpawn, false, isHoveringIcon ? 0.45 : 0.3)
      } else if (cursorAlpha > 0.1) {
        if (isHoveringIcon || isHoveringInput) {
          if (Math.random() < (isHoveringIcon ? 0.4 : 0.28)) {
            spawnSpark(orbX, orbY, 1, false, 0.4)
          }
        } else if (Math.random() < 0.12) {
          // Idle gentle buoyant flame ember
          spawnSpark(orbX, orbY, 1, false, 0.25)
        }
      }

      // Clear previous frame
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

      // Draw trailing fire sparks with additive lighter blend mode
      if (sparks.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'

        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i]
          if (!sp) continue

          // Update fire spark physics: upward buoyant heat convection & thermal turbulence
          sp.x += sp.vx * dt
          sp.y += sp.vy * dt
          sp.vy -= 0.11 * dt // Thermal buoyancy (hot embers rise)
          sp.vx += (Math.random() - 0.5) * 0.14 * dt // Atmospheric turbulence
          sp.vx *= Math.pow(0.968, dt) // Air drag
          sp.vy *= Math.pow(0.968, dt)
          sp.life -= sp.decay * dt
          sp.rotation += sp.rotationSpeed * dt

          if (sp.life <= 0) {
            sparks.splice(i, 1)
            continue
          }

          // Incandescent fire temperature color grading
          const life = sp.life
          let r = 255
          let g = 255
          let b = 255

          if (life > 0.72) {
            // White-hot flame / incandescent golden spark
            g = Math.floor(215 + 40 * ((life - 0.72) / 0.28))
            b = Math.floor(130 + 125 * ((life - 0.72) / 0.28))
          } else if (life > 0.35) {
            // Blazing molten amber / fiery orange
            const t = (life - 0.35) / 0.37
            g = Math.floor(100 + 115 * t)
            b = Math.floor(10 + 40 * t)
          } else {
            // Deep smoldering vermillion / glowing ember red
            const t = life / 0.35
            g = Math.floor(35 + 65 * t)
            b = Math.floor(5 + 10 * t)
          }

          const spAlpha = Math.max(0, Math.min(1, life * 1.15))

          if (sp.type === 'glint') {
            // 4-pointed diamond star flare / crackling fire glint
            ctx.save()
            ctx.translate(sp.x, sp.y)
            ctx.rotate(sp.rotation)
            const glintLen = sp.size * 2.8 * life
            const glintThick = Math.max(0.7, sp.size * 0.45 * life)

            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${spAlpha})`

            ctx.beginPath()
            ctx.moveTo(0, -glintLen)
            ctx.lineTo(glintThick, 0)
            ctx.lineTo(0, glintLen)
            ctx.lineTo(-glintThick, 0)
            ctx.closePath()
            ctx.fill()

            ctx.beginPath()
            ctx.moveTo(-glintLen, 0)
            ctx.lineTo(0, glintThick)
            ctx.lineTo(glintLen, 0)
            ctx.lineTo(0, -glintThick)
            ctx.closePath()
            ctx.fill()

            ctx.restore()
          } else {
            // Circular incandescent ember particle with warm fiery halo
            const currentSize = Math.max(0.7, sp.size * life)
            ctx.beginPath()
            ctx.arc(sp.x, sp.y, currentSize, 0, Math.PI * 2)
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${spAlpha})`
            ctx.fill()

            // Hot pinpoint white center for larger embers
            if (currentSize > 1.8) {
              ctx.beginPath()
              ctx.arc(sp.x, sp.y, currentSize * 0.45, 0, Math.PI * 2)
              ctx.fillStyle = `rgba(255, 255, 240, ${spAlpha * 0.85})`
              ctx.fill()
            }
          }
        }

        ctx.restore()
      }

      // Draw Fire Spark Cursor Tip (NO GLASS BUBBLE - pure natural incandescent spark point)
      if (cursorAlpha > 0.01 && orbX > -100) {
        ctx.save()
        const alpha = cursorAlpha

        // 1. Soft warm heat haze aura (small, soft glow - NOT a bubble)
        const heatRadius = isHovering ? 10 : 7
        const auraGrad = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, heatRadius)
        auraGrad.addColorStop(0, `rgba(255, 185, 45, ${0.45 * alpha})`)
        auraGrad.addColorStop(0.5, `rgba(249, 115, 22, ${0.18 * alpha})`)
        auraGrad.addColorStop(1, 'rgba(234, 88, 12, 0)')

        ctx.beginPath()
        ctx.arc(orbX, orbY, heatRadius, 0, Math.PI * 2)
        ctx.fillStyle = auraGrad
        ctx.fill()

        // 2. Tiny incandescent hot ember point at the cursor center
        ctx.beginPath()
        ctx.arc(orbX, orbY, 1.8, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 240, ${0.95 * alpha})`
        ctx.fill()

        // 3. Tiny golden flame rim around pinpoint center
        ctx.beginPath()
        ctx.arc(orbX, orbY, 2.8, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 140, 20, ${0.4 * alpha})`
        ctx.fill()

        ctx.restore()
      }

      // Check if idle to conserve CPU/GPU
      if (cursorAlpha < 0.01 && sparks.length === 0) {
        idleCounter++
        if (idleCounter > 15) {
          ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
          animationFrameId = null
          return
        }
      }

      animationFrameId = requestAnimationFrame(renderLoop)
    }

    // Start loop
    animationFrameId = requestAnimationFrame(renderLoop)

    // Cleanup on unmount
    return () => {
      window.removeEventListener('resize', resizeCanvas)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('mouseleave', onPointerLeave)
      window.removeEventListener('blur', onPointerLeave)

      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId)
        animationFrameId = null
      }
    }
  }, [enabled, maxSparks])

  if (!enabled) return null

  return (
    <canvas
      ref={canvasRef}
      className="spark-cursor-canvas"
      aria-hidden="true"
      tabIndex={-1}
    />
  )
}

export default SparkCursor
