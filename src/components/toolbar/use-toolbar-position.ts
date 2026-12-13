import type { MouseEvent as ReactMouseEvent } from 'react'

import { useCallback, useEffect, useRef, useState } from 'react'

export function useToolbarPosition({
  isToolbarHidden,
  mounted,
  pathname,
}: {
  isToolbarHidden: boolean
  mounted: boolean
  pathname: string
}) {
  const toolbarRef = useRef<HTMLDivElement>(null)
  const controlsRef = useRef<HTMLDivElement>(null)
  const [controlsWidth, setControlsWidth] = useState(0)
  const [failureWidth, setFailureWidth] = useState(0)
  const [toolbarPosition, setToolbarPosition] = useState<{
    rightEdge: number
    y: number
  } | null>(null)
  const [isDraggingToolbar, setIsDraggingToolbar] = useState(false)
  const [dragStartPos, setDragStartPos] = useState<{
    toolbarRight: number
    toolbarY: number
    x: number
    y: number
  } | null>(null)
  const justFinishedToolbarDragRef = useRef(false)

  useEffect(() => {
    // Load saved toolbar position
    try {
      const savedPosition = localStorage.getItem('feedback-toolbar-position')
      if (savedPosition) {
        const pos = JSON.parse(savedPosition)
        if (typeof pos.y === 'number') {
          if (typeof pos.rightEdge === 'number') {
            setToolbarPosition({ rightEdge: pos.rightEdge, y: pos.y })
          } else if (typeof pos.x === 'number') {
            // Older positions stored the left edge of the content-mode wrapper.
            setToolbarPosition({ rightEdge: pos.x + 376.75, y: pos.y })
          }
        }
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [pathname])

  // Save toolbar position when drag ends
  const prevDraggingRef = useRef(false)
  useEffect(() => {
    const wasDragging = prevDraggingRef.current
    prevDraggingRef.current = isDraggingToolbar

    // Save position when dragging ends (transition from true to false)
    if (wasDragging && !isDraggingToolbar && toolbarPosition && mounted) {
      localStorage.setItem('feedback-toolbar-position', JSON.stringify(toolbarPosition))
    }
  }, [isDraggingToolbar, toolbarPosition, mounted])

  useEffect(() => {
    const controls = controlsRef.current
    if (!mounted || isToolbarHidden || !controls) {
      return
    }

    // The pill and the clipped suffix share one target width. Exclude the
    // animated part so intermediate frames never retarget the pill transition.
    const measure = () => {
      const suffixes = controls.querySelectorAll<HTMLElement>('[data-failure-suffix]')
      let width = parseFloat(getComputedStyle(controls).width)
      for (const suffix of suffixes) {
        width -= parseFloat(getComputedStyle(suffix).width)
      }
      // Ignore rounding noise from subtracting fractional CSS pixel values.
      setControlsWidth((previous) => (Math.abs(width - previous) < 0.01 ? previous : width))
      setFailureWidth(suffixes[0]?.scrollWidth ?? 0)
    }
    const observer = new ResizeObserver(measure)
    measure()
    observer.observe(controls)
    return () => observer.disconnect()
  }, [isToolbarHidden, mounted])

  // Toolbar dragging - mousemove and mouseup
  useEffect(() => {
    if (!dragStartPos) {
      return
    }

    const DRAG_THRESHOLD = 10 // pixels

    const handleMouseMove = (e: MouseEvent) => {
      const deltaX = e.clientX - dragStartPos.x
      const deltaY = e.clientY - dragStartPos.y
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY)

      // Start dragging once threshold is exceeded
      if (!isDraggingToolbar && distance > DRAG_THRESHOLD) {
        setIsDraggingToolbar(true)
      }

      if (isDraggingToolbar || distance > DRAG_THRESHOLD) {
        setToolbarPosition({
          rightEdge: dragStartPos.toolbarRight + deltaX,
          y: dragStartPos.toolbarY + deltaY,
        })
      }
    }

    const handleMouseUp = () => {
      // If we were actually dragging, set flag to prevent click event
      if (isDraggingToolbar) {
        justFinishedToolbarDragRef.current = true
        const rect = toolbarRef.current?.getBoundingClientRect()
        if (rect) {
          setToolbarPosition({ rightEdge: rect.right, y: rect.top })
        }
      }
      setIsDraggingToolbar(false)
      setDragStartPos(null)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragStartPos, isDraggingToolbar])

  // Handle toolbar drag start
  const handleToolbarMouseDown = useCallback((e: ReactMouseEvent<HTMLDivElement>) => {
    // Only drag when clicking the toolbar background (not buttons or settings)
    if (
      (e.target as HTMLElement).closest('button') ||
      (e.target as HTMLElement).closest('[data-agentation-settings-panel]')
    ) {
      return
    }

    // Don't prevent default yet - let onClick work for collapsed state

    const rect = e.currentTarget.getBoundingClientRect()

    setDragStartPos({
      toolbarRight: rect.right,
      toolbarY: rect.top,
      x: e.clientX,
      y: e.clientY,
    })
    // Don't set isDraggingToolbar yet - wait for actual movement
  }, [])

  return {
    controlsRef,
    controlsWidth,
    failureWidth,
    handleToolbarMouseDown,
    isDraggingToolbar,
    justFinishedToolbarDragRef,
    toolbarPosition,
    toolbarRef,
  }
}
