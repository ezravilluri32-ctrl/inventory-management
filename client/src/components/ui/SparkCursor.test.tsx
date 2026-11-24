import { render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SparkCursor } from './SparkCursor'

describe('SparkCursor', () => {
  beforeEach(() => {
    // Mock getContext for canvas in jsdom
    HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      createRadialGradient: vi.fn().mockReturnValue({
        addColorStop: vi.fn(),
      }),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the spark cursor canvas element with proper accessibility attributes', () => {
    const { container } = render(<SparkCursor />)
    const canvas = container.querySelector('canvas.spark-cursor-canvas')

    expect(canvas).toBeInTheDocument()
    expect(canvas).toHaveAttribute('aria-hidden', 'true')
    expect(canvas).toHaveAttribute('tabIndex', '-1')
  })

  it('returns null when enabled={false}', () => {
    const { container } = render(<SparkCursor enabled={false} />)
    const canvas = container.querySelector('canvas.spark-cursor-canvas')

    expect(canvas).toBeNull()
  })

  it('cleans up event listeners and animation frame on unmount', () => {
    const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener')
    const cancelAnimationFrameSpy = vi.spyOn(window, 'cancelAnimationFrame')

    const { unmount } = render(<SparkCursor />)
    unmount()

    expect(removeEventListenerSpy).toHaveBeenCalledWith('resize', expect.any(Function))
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pointermove', expect.any(Function))
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function))
    expect(removeEventListenerSpy).toHaveBeenCalledWith('focusin', expect.any(Function))
    expect(cancelAnimationFrameSpy).toHaveBeenCalled()
  })
})
