'use client'

import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import type {
  Annotation,
  EditableValue,
  PayloadCMSDocument,
  PendingAnnotation,
} from '../../types.js'
import type { AnnotationPopupCSSHandle } from '../annotation-popup-css/index.js'
import type { ReactComponentMode } from './toolbar-settings.js'

import { annotationLabel, buildAnnotation } from '../../utils/build-annotation.js'
import {
  closestCrossingShadow,
  getAccessibilityInfo,
  getDetailedComputedStyles,
  getElementClasses,
  getForensicComputedStyles,
  getFullElementPath,
  getNearbyElements,
  getNearbyText,
} from '../../utils/element-identification.js'
import { originalRequestAnimationFrame, originalSetTimeout } from '../../utils/freeze-animations.js'
import { generateOutput, OUTPUT_TO_REACT_MODE } from '../../utils/generate-output.js'
import { identifyPayloadField } from '../../utils/payload-field-identification.js'
import { type FieldError, generatePatches } from '../../utils/payloadcms-patches.js'
import { isRichTextValue } from '../../utils/rich-text.js'
import { loadToolbarHidden, saveToolbarHidden } from '../../utils/storage.js'
import {
  deleteAnnotation as deleteAnnotationFromServer,
  syncAnnotation,
  updateAnnotation as updateAnnotationOnServer,
} from '../../utils/sync.js'
import {
  IconCopyAnimated,
  IconEdit,
  IconEyeAnimated,
  IconGear,
  IconSendArrow,
  IconTrashAlt,
} from '../icons/index.js'
import { useToolbarPreview } from '../rich-text-editor/preview.js'
import { AnnotationMarker, ExitingMarker } from './annotation-marker/index.js'
import { AnnotationOverlay, type HoverInfo } from './annotation-overlay.js'
import {
  deepElementFromPoint,
  detectSourceFile,
  findAnnotationTarget,
  identifyElementWithReact,
  isElementFixed,
  isSameAnnotationElement,
} from './annotation-target.js'
import { SettingsPanel } from './settings-panel/index.js'
import styles from './styles.module.scss'
import { ToolbarCloseButton, ToolbarLauncherIcon } from './toolbar-launcher/index.js'
import { ANNOTATION_INTEGRATIONS_ENABLED, loadToolbarSettings } from './toolbar-settings.js'
import { useToolbarAnnotations } from './use-toolbar-annotations.js'
import { useToolbarPosition } from './use-toolbar-position.js'

export type { OutputDetailLevel, ReactComponentMode, ToolbarSettings } from './toolbar-settings.js'
export { COLOR_OPTIONS } from './toolbar-settings.js'

// Module-level flag to prevent re-animating on SPA page navigation
let hasPlayedEntranceAnimation = false

// =============================================================================
// Types
// =============================================================================

type SendState = {
  action: 'publish' | 'save' | 'webhook' | null
  state: 'failed' | 'idle' | 'sending' | 'sent'
}

// Simple URL validation - checks for valid http(s) URL format
const isValidUrl = (url: string): boolean => {
  if (!url || !url.trim()) {
    return false
  }
  try {
    const parsed = new URL(url.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

// =============================================================================
// Types for Props
// =============================================================================

export type DemoAnnotation = {
  comment: string
  selectedText?: string
  selector: string
}

export type VisualEditorToolbarProps = {
  /** Optional for backwards compatibility. The toolbar can also be mounted independently. */
  children?: React.ReactNode
  /** Custom class name applied to the toolbar container. Use to adjust positioning or z-index. */
  className?: string
  /** Whether to copy to clipboard when the copy button is clicked. Defaults to true. */
  copyToClipboard?: boolean
  /** @deprecated Demo mode has been removed. */
  demoAnnotations?: DemoAnnotation[]
  /** @deprecated Demo mode has been removed. */
  demoDelay?: number
  /** PayloadCMS document metadata. */
  documentInfo: PayloadCMSDocument
  /** @deprecated Demo mode has been removed. */
  enableDemoMode?: boolean
  /** Reserved for annotation sync, coming soon. */
  endpoint?: string
  /** Callback fired when an annotation is added. */
  onAnnotationAdd?: (annotation: Annotation) => void
  /** Callback fired when an annotation is deleted. */
  onAnnotationDelete?: (annotation: Annotation) => void
  /** Callback fired when all annotations are cleared. Receives the annotations that were cleared. */
  onAnnotationsClear?: (annotations: Annotation[]) => void
  /** Callback fired when an annotation comment is edited. */
  onAnnotationUpdate?: (annotation: Annotation) => void
  /** Callback fired when the copy button is clicked. Receives the markdown output. */
  onCopy?: (markdown: string) => void
  /** Reserved for annotation sessions, coming soon. */
  onSessionCreated?: (sessionId: string) => void
  /** Called when content edits are submitted to Payload. */
  onSubmit?: (output: string, annotations: Annotation[]) => void

  /** Reserved for annotation sessions, coming soon. */
  sessionId?: string
  /** Reserved for annotation webhooks, coming soon. */
  webhookUrl?: string
}

// =============================================================================
// Component
// =============================================================================

export function VisualEditorToolbar({
  children,
  className: userClassName,
  copyToClipboard = true,
  documentInfo,
  endpoint: configuredEndpoint,
  onAnnotationAdd,
  onAnnotationDelete,
  onAnnotationsClear,
  onAnnotationUpdate,
  onCopy,
  onSessionCreated,
  onSubmit,
  sessionId: initialSessionId,
  webhookUrl,
}: VisualEditorToolbarProps) {
  const endpoint = ANNOTATION_INTEGRATIONS_ENABLED ? configuredEndpoint : undefined
  const [isActive, setIsActive] = useState(false)
  const [showMarkers, setShowMarkers] = useState(true)
  const [isToolbarHidden, setIsToolbarHidden] = useState(() => loadToolbarHidden())
  const [isToolbarHiding, setIsToolbarHiding] = useState(false)

  const { hasDrafts } = documentInfo

  // Stop native events from bubbling past document.body when they originate
  // inside the toolbar portal. Without this, clicks on the toolbar propagate to
  // document-level listeners, triggering "click outside" handlers that close
  // modals, dropdowns, and drawers. We attach to body (not a wrapper div) so
  // React's synthetic event delegation (which also listens on body/root) still
  // works — we only block propagation from body → document/window.
  const portalWrapperRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const stop = (e: Event) => {
      const wrapper = portalWrapperRef.current
      if (wrapper && wrapper.contains(e.target as Node)) {
        e.stopPropagation()
      }
    }
    const events = ['mousedown', 'click', 'pointerdown'] as const
    events.forEach((evt) => document.body.addEventListener(evt, stop))
    return () => {
      events.forEach((evt) => document.body.removeEventListener(evt, stop))
    }
  }, [])

  // Unified marker visibility state - controls both toolbar and eye toggle
  const [markersVisible, setMarkersVisible] = useState(false)
  const [markersExiting, setMarkersExiting] = useState(false)
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null)
  const [hoverPosition, setHoverPosition] = useState({ x: 0, y: 0 })
  const [pendingAnnotation, setPendingAnnotation] = useState<null | PendingAnnotation>(null)
  // Editing a value replaces its payloadCMS object. A response for an older
  // value must never mark the new value as invalid.
  const [fieldErrors, setFieldErrors] = useState(new Map<Annotation['payloadCMS'], string>())
  const [requestError, setRequestError] = useState<{ id: string; message: string } | null>(null)
  const [savedEdits, setSavedEdits] = useState<Annotation[]>([])
  const [copied, setCopied] = useState(false)
  const [sendState, setSendState] = useReducer(
    (state: SendState, action: Partial<SendState>) => ({ ...state, ...action }),
    {
      action: null,
      state: 'idle',
    },
  )

  useEffect(() => {
    if (sendState.state === 'failed' && sendState.action) {
      const timer = originalSetTimeout(() => setSendState({ action: null, state: 'idle' }), 2500)
      return () => clearTimeout(timer)
    }
  }, [sendState])

  const [isClearing, setIsClearing] = useState(false)
  const [hoveredMarkerId, setHoveredMarkerId] = useState<null | string>(null)
  const [hoveredTargetElement, setHoveredTargetElement] = useState<HTMLElement | null>(null)
  const [deletingMarkerId, setDeletingMarkerId] = useState<null | string>(null)
  const [renumberFrom, setRenumberFrom] = useState<null | number>(null)

  const [editingTargetElement, setEditingTargetElement] = useState<HTMLElement | null>(null)

  const [scrollY, setScrollY] = useState(0)
  const [isScrolling, setIsScrolling] = useState(false)

  const [mounted, setMounted] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showSettingsVisible, setShowSettingsVisible] = useState(false)
  const [settingsPage, setSettingsPage] = useState<'automations' | 'main'>('main')
  const [tooltipsHidden, setTooltipsHidden] = useState(false)

  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/'

  const {
    connectionStatus,
    contentEdits,
    currentSessionId,
    designAnnotations,
    setContentEdits,
    setDesignAnnotations,
  } = useToolbarAnnotations({
    endpoint,
    initialSessionId: endpoint ? initialSessionId : undefined,
    mounted,
    onSessionCreated,
    pathname,
  })
  const {
    controlsRef,
    controlsWidth,
    failureWidth,
    handleToolbarMouseDown,
    isDraggingToolbar,
    justFinishedToolbarDragRef,
    toolbarPosition,
    toolbarRef,
  } = useToolbarPosition({ isToolbarHidden, mounted, pathname })

  // Toolbar mode state
  const [mode, setMode] = useState<'annotate' | 'editCMS'>('editCMS')
  const isEditCmsMode = mode === 'editCMS'
  const isAnnotateMode = mode === 'annotate'
  const annotations = isEditCmsMode ? contentEdits : designAnnotations
  const setAnnotations = isEditCmsMode ? setContentEdits : setDesignAnnotations
  const toggleAnnotationMode = useCallback(() => {
    if (pendingAnnotation || sendState.state === 'sending') {
      return
    }
    setHoverInfo(null)
    setSettingsPage('main')
    setMode((currentMode) => (currentMode === 'annotate' ? 'editCMS' : 'annotate'))
  }, [pendingAnnotation, sendState.state])

  const [tooltipSessionActive, setTooltipSessionActive] = useState(false)
  const tooltipSessionTimerRef = useRef<null | ReturnType<typeof originalSetTimeout>>(null)

  // Hide tooltips after button click until mouse leaves
  const hideTooltipsUntilMouseLeave = () => {
    setTooltipsHidden(true)
  }

  const showTooltipsAgain = () => {
    setTooltipsHidden(false)
  }

  const handleControlsMouseEnter = () => {
    if (!tooltipSessionActive) {
      tooltipSessionTimerRef.current = originalSetTimeout(() => setTooltipSessionActive(true), 850)
    }
  }

  const handleControlsMouseLeave = () => {
    if (tooltipSessionTimerRef.current) {
      clearTimeout(tooltipSessionTimerRef.current)
      tooltipSessionTimerRef.current = null
    }
    setTooltipSessionActive(false)
    showTooltipsAgain()
  }

  useEffect(() => {
    return () => {
      if (tooltipSessionTimerRef.current) {
        clearTimeout(tooltipSessionTimerRef.current)
      }
    }
  }, [])

  const [settings, setSettings] = useState(loadToolbarSettings)
  const [isDarkMode, setIsDarkMode] = useState(true)
  const [showEntranceAnimation, setShowEntranceAnimation] = useState(false)

  const toggleTheme = () => {
    portalWrapperRef.current?.classList.add(styles.disableTransitions)
    setIsDarkMode((previous) => !previous)
    originalRequestAnimationFrame(() => {
      portalWrapperRef.current?.classList.remove(styles.disableTransitions)
    })
  }

  // Check if running in development mode - React detection only works in development mode
  const isDevMode = process.env.NODE_ENV === 'development'

  // Effective React mode - derived from outputDetail when enabled
  const effectiveReactMode: ReactComponentMode =
    isDevMode && settings.reactEnabled ? OUTPUT_TO_REACT_MODE[settings.outputDetail] : 'off'

  // For animations - track which markers have animated in and which are exiting
  const [animatedMarkers, setAnimatedMarkers] = useState<Set<string>>(() => new Set())
  const [exitingMarkers, setExitingMarkers] = useState<Set<string>>(() => new Set())
  const [pendingExiting, setPendingExiting] = useState(false)
  const [editExiting, setEditExiting] = useState(false)

  const recentlyAddedIdRef = useRef<null | string>(null)

  const popupRef = useRef<AnnotationPopupCSSHandle>(null)
  const editPopupRef = useRef<AnnotationPopupCSSHandle>(null)
  const scrollTimeoutRef = useRef<null | ReturnType<typeof originalSetTimeout>>(null)

  // Handle showSettings changes with exit animation
  useEffect(() => {
    if (showSettings) {
      setShowSettingsVisible(true)
    } else {
      // Reset tooltips when settings close (fixes tooltips not showing after closing settings)
      setTooltipsHidden(false)
      // Reset to main page when settings close
      setSettingsPage('main')
      const timer = originalSetTimeout(() => setShowSettingsVisible(false), 0)
      return () => clearTimeout(timer)
    }
  }, [showSettings])

  // Unified marker visibility - depends on toolbar active, showMarkers toggle, and not blank canvas
  // This single effect handles all marker show/hide animations
  const shouldShowMarkers = isActive && showMarkers
  useEffect(() => {
    if (shouldShowMarkers) {
      // Show markers - reset animations and make visible
      setMarkersExiting(false)
      setMarkersVisible(true)
      setAnimatedMarkers(new Set())
      // After enter animations complete, mark all as animated
      const timer = originalSetTimeout(() => {
        setAnimatedMarkers((prev) => {
          const newSet = new Set(prev)
          annotations.forEach((a) => newSet.add(a.id))
          return newSet
        })
      }, 350)
      return () => clearTimeout(timer)
    } else if (markersVisible) {
      // Hide markers - start exit animation, then unmount
      setMarkersExiting(true)
      const timer = originalSetTimeout(() => {
        setMarkersVisible(false)
        setMarkersExiting(false)
      }, 250)
      return () => clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowMarkers])

  // Mount and load
  useEffect(() => {
    setMounted(true)
    setScrollY(window.scrollY)
    // Trigger entrance animation only on first load (not on SPA navigation)
    if (!hasPlayedEntranceAnimation) {
      setShowEntranceAnimation(true)
      hasPlayedEntranceAnimation = true
      // Remove animation class after it completes (toolbar: 500ms, badge: 400ms delay + 300ms)
      originalSetTimeout(() => setShowEntranceAnimation(false), 750)
    }

    // Load saved theme preference, default to dark mode
    try {
      const savedTheme = localStorage.getItem('feedback-toolbar-theme')
      if (savedTheme !== null) {
        setIsDarkMode(savedTheme === 'dark')
      }
      // If no saved preference, keep default (dark mode)
    } catch (e) {
      // Ignore localStorage errors
    }
  }, [pathname])

  // Save settings
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('feedback-toolbar-settings', JSON.stringify(settings))
    }
  }, [settings, mounted])

  // Save theme preference
  useEffect(() => {
    if (mounted) {
      localStorage.setItem('feedback-toolbar-theme', isDarkMode ? 'dark' : 'light')
    }
  }, [isDarkMode, mounted])

  const hideToolbarTemporarily = useCallback(() => {
    if (isToolbarHiding) {
      return
    }
    setIsToolbarHiding(true)
    setShowSettings(false)
    setIsActive(false)
    originalSetTimeout(() => {
      saveToolbarHidden(true)
      setIsToolbarHidden(true)
      setIsToolbarHiding(false)
    }, 400)
  }, [isToolbarHiding])

  // Track scroll
  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY)
      setIsScrolling(true)

      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }

      scrollTimeoutRef.current = originalSetTimeout(() => {
        setIsScrolling(false)
      }, 150)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  // Deactivate toolbar
  const deactivate = useCallback(() => {
    setIsActive(false)
  }, [])

  // Reset state when deactivating
  useEffect(() => {
    if (!isActive) {
      setPendingAnnotation(null)
      setEditingTargetElement(null)
      setHoverInfo(null)
      setShowSettings(false) // Close settings when toolbar closes
    }
  }, [isActive])

  // Custom cursor
  useEffect(() => {
    if (!isActive) {
      return
    }

    const textElementsSelector = [
      'p',
      'span',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'li',
      'td',
      'th',
      'label',
      'blockquote',
      'figcaption',
      'caption',
      'legend',
      'dt',
      'dd',
      'pre',
      'code',
      'em',
      'strong',
      'b',
      'i',
      'u',
      's',
      'a',
      'time',
      'address',
      'cite',
      'q',
      'abbr',
      'dfn',
      'mark',
      'small',
      'sub',
      'sup',
      '[contenteditable]',
    ].join(', ')

    const notAgentationSelector = `:not([data-agentation-root]):not([data-agentation-root] *)`

    const style = document.createElement('style')
    style.id = 'feedback-cursor-styles'
    // Text elements get text cursor (higher specificity with body prefix)
    // Everything else gets crosshair
    style.textContent = `
      body ${notAgentationSelector} {
        cursor: crosshair !important;
      }

      body :is(${textElementsSelector})${notAgentationSelector} {
        cursor: text !important;
      }
    `
    document.head.appendChild(style)

    return () => {
      const existingStyle = document.getElementById('feedback-cursor-styles')
      if (existingStyle) {
        existingStyle.remove()
      }
    }
  }, [isActive])

  // Handle mouse move
  useEffect(() => {
    if (!isActive || pendingAnnotation?.state === 'pending') {
      return
    }

    const handleMouseMove = (e: MouseEvent) => {
      // Use composedPath to get actual target inside shadow DOM
      const target = (e.composedPath()[0] || e.target) as HTMLElement
      if (closestCrossingShadow(target, '[data-feedback-toolbar]')) {
        setHoverInfo(null)
        return
      }

      const elementUnder = deepElementFromPoint(e.clientX, e.clientY)
      if (!elementUnder || closestCrossingShadow(elementUnder, '[data-feedback-toolbar]')) {
        setHoverInfo(null)
        return
      }

      const payloadField = isEditCmsMode ? identifyPayloadField(elementUnder) : undefined
      if (isEditCmsMode && !payloadField) {
        setHoverInfo(null)
        return
      }
      const { elementName, reactComponents } = identifyElementWithReact(
        elementUnder,
        effectiveReactMode,
      )
      const rect = elementUnder.getBoundingClientRect()

      setHoverInfo({
        elementName: payloadField?.name ?? elementName,
        reactComponents,
        rect,
      })
      setHoverPosition({ x: e.clientX, y: e.clientY })
    }

    document.addEventListener('mousemove', handleMouseMove)
    return () => document.removeEventListener('mousemove', handleMouseMove)
  }, [isActive, pendingAnnotation, effectiveReactMode, isEditCmsMode])

  const startEditAnnotation = useCallback((annotation: Annotation) => {
    setPendingAnnotation({ ...annotation, state: 'edit' })
    setHoveredMarkerId(null)
    setHoveredTargetElement(null)
    setEditingTargetElement(findAnnotationTarget(annotation))
  }, [])

  // Don't replace a popup opened while the request was in flight.
  const currentEditor = useRef({ annotations, pendingAnnotation })
  useEffect(() => {
    currentEditor.current = { annotations, pendingAnnotation }
  }, [annotations, pendingAnnotation])

  // Handle click
  useEffect(() => {
    if (!isActive) {
      return
    }

    const handleClick = (e: MouseEvent) => {
      // Use composedPath to get actual target inside shadow DOM, falling back to e.target
      const target = (e.composedPath()[0] || e.target) as HTMLElement

      if (closestCrossingShadow(target, '[data-feedback-toolbar]')) {
        return
      }
      if (closestCrossingShadow(target, '[data-annotation-popup]')) {
        return
      }
      if (closestCrossingShadow(target, '[data-annotation-marker]')) {
        return
      }

      const payloadField = isEditCmsMode ? identifyPayloadField(target) : undefined

      if (isEditCmsMode && !payloadField?.path) {
        return
      }

      const richMarker = isEditCmsMode ? closestCrossingShadow(target, '[data-payload-path]') : null
      let initialValue: EditableValue = ''
      if (richMarker instanceof HTMLElement && richMarker.dataset.payloadRichText !== undefined) {
        // Parse once on click, never on mousemove. A malformed marker must not
        // fall back to a plain text editor and flatten the field.
        e.preventDefault()
        e.stopPropagation()
        try {
          const value: unknown = JSON.parse(richMarker.dataset.payloadRichText)
          if (!isRichTextValue(value)) {
            return
          }
          initialValue = value
        } catch {
          return
        }
      }

      const isInteractive = closestCrossingShadow(
        target,
        "button, a, input, select, textarea, [role='button'], [onclick]",
      )

      // Block interactions on interactive elements when enabled
      if (settings.blockInteractions && isInteractive) {
        e.preventDefault()
        e.stopPropagation()
        // Still create annotation on the interactive element
      }

      const elementUnder =
        typeof initialValue !== 'string' && richMarker instanceof HTMLElement
          ? richMarker
          : deepElementFromPoint(e.clientX, e.clientY)
      if (!elementUnder) {
        return
      }

      const {
        name,
        path: reactPath,
        reactComponents,
      } = identifyElementWithReact(elementUnder, effectiveReactMode)

      const rect = elementUnder.getBoundingClientRect()
      const x = (e.clientX / window.innerWidth) * 100

      const isFixed = isElementFixed(elementUnder)
      const y = isFixed ? e.clientY : e.clientY + window.scrollY

      const selection = window.getSelection()
      let selectedText: string | undefined
      if (selection && selection.toString().trim().length > 0) {
        selectedText = selection.toString().trim().slice(0, 500)
      }

      const path = payloadField?.path ?? reactPath
      const fullPath = getFullElementPath(elementUnder)
      const existingAnnotation = isEditCmsMode
        ? annotations.find((annotation) =>
            isSameAnnotationElement(annotation, {
              elementPath: path,
              fullPath,
              payloadCMS: { path, value: initialValue },
            }),
          )
        : undefined

      if (pendingAnnotation?.state === 'pending') {
        if (isInteractive && !settings.blockInteractions) {
          return
        }
        e.preventDefault()
        popupRef.current?.shake()
        return
      }

      if (pendingAnnotation?.state === 'edit') {
        if (isInteractive && !settings.blockInteractions) {
          return
        }
        e.preventDefault()
        editPopupRef.current?.shake()
        return
      }

      if (existingAnnotation) {
        e.preventDefault()
        setHoverInfo(null)
        startEditAnnotation(existingAnnotation)
        return
      }

      e.preventDefault()

      // Capture computed styles - filtered for popup, full for forensic output
      const computedStylesObj = getDetailedComputedStyles(elementUnder)
      const computedStylesStr = getForensicComputedStyles(elementUnder)
      // annotation creation starts here
      setPendingAnnotation({
        id: Date.now().toString(),
        accessibility: getAccessibilityInfo(elementUnder),
        boundingBox: {
          height: rect.height,
          width: rect.width,
          x: rect.left,
          y: isFixed ? rect.top : rect.top + window.scrollY,
        },
        clientY: e.clientY,
        comment: '',
        computedStyles: computedStylesStr,
        computedStylesObj,
        cssClasses: getElementClasses(elementUnder),
        element: name,
        elementPath: path,
        fullPath,
        isFixed,
        nearbyElements: getNearbyElements(elementUnder),
        nearbyText: getNearbyText(elementUnder),
        ...(payloadField ? { payloadCMS: { path: payloadField.path, value: initialValue } } : {}),
        reactComponents: reactComponents ?? undefined,
        selectedText,
        sourceFile: detectSourceFile(elementUnder),
        state: 'pending',
        targetElement: elementUnder, // Store for live position queries
        timestamp: Date.now(),
        x,
        y,
      })
      setHoverInfo(null)
    }

    // Use capture phase to intercept before element handlers
    document.addEventListener('click', handleClick, true)
    return () => document.removeEventListener('click', handleClick, true)
  }, [
    isActive,
    annotations,
    isEditCmsMode,
    pendingAnnotation,
    startEditAnnotation,
    settings.blockInteractions,
    effectiveReactMode,
  ])

  // Fire webhook for annotation events - returns true on success, false on failure
  const fireWebhook = useCallback(
    async (event: string, payload: Record<string, unknown>, force?: boolean): Promise<boolean> => {
      if (!ANNOTATION_INTEGRATIONS_ENABLED) {
        return false
      }

      // Settings webhookUrl overrides prop
      const targetUrl = settings.webhookUrl || webhookUrl
      // Skip if no URL, or if webhooks disabled (unless force is true for manual sends)
      if (!targetUrl || (!settings.webhooksEnabled && !force)) {
        return false
      }

      try {
        const response = await fetch(targetUrl, {
          body: JSON.stringify({
            event,
            timestamp: Date.now(),
            url: typeof window !== 'undefined' ? window.location.href : undefined,
            ...payload,
          }),
          headers: { 'Content-Type': 'application/json' },
          method: 'POST',
        })
        return response.ok
      } catch (error) {
        console.warn('[Agentation] Webhook failed:', error)
        return false
      }
    },
    [webhookUrl, settings.webhookUrl, settings.webhooksEnabled],
  )

  // Add annotation
  const addAnnotation = useCallback(
    (value: EditableValue) => {
      if (pendingAnnotation?.state !== 'pending') {
        return
      }

      const existingAnnotation = isEditCmsMode
        ? annotations.find((annotation) => isSameAnnotationElement(annotation, pendingAnnotation))
        : undefined

      const baseAnnotation = buildAnnotation(pendingAnnotation, value)

      const newAnnotation: Annotation = {
        ...baseAnnotation,
        // Protocol fields for server sync
        ...(isAnnotateMode && endpoint && currentSessionId
          ? {
              sessionId: currentSessionId,
              status: 'pending' as const,
              url: typeof window !== 'undefined' ? window.location.href : undefined,
            }
          : {}),
      }

      if (existingAnnotation) {
        const updatedAnnotation: Annotation = {
          ...existingAnnotation,
          ...newAnnotation,
          id: existingAnnotation.id,
        }

        setAnnotations((prev) =>
          prev.map((annotation) =>
            annotation.id === existingAnnotation.id ? updatedAnnotation : annotation,
          ),
        )

        onAnnotationUpdate?.(updatedAnnotation)

        setPendingExiting(true)
        originalSetTimeout(() => {
          setPendingAnnotation(null)
          setPendingExiting(false)
        }, 150)

        window.getSelection()?.removeAllRanges()
        return
      }

      setAnnotations((prev) => [...prev, newAnnotation])
      // Prevent immediate hover on newly added marker
      recentlyAddedIdRef.current = newAnnotation.id
      originalSetTimeout(() => {
        recentlyAddedIdRef.current = null
      }, 300)
      // Mark as needing animation (will be set to animated after animation completes)
      originalSetTimeout(() => {
        setAnimatedMarkers((prev) => new Set(prev).add(newAnnotation.id))
      }, 250)

      // Fire callback
      onAnnotationAdd?.(newAnnotation)
      if (isAnnotateMode) {
        void fireWebhook('annotation.add', { annotation: newAnnotation })
      }

      // Animate out the pending annotation UI
      setPendingExiting(true)
      originalSetTimeout(() => {
        setPendingAnnotation(null)
        setPendingExiting(false)
      }, 150)

      window.getSelection()?.removeAllRanges()

      // Sync to server (non-blocking, but update local ID with server's ID)
      if (isAnnotateMode && endpoint && currentSessionId) {
        syncAnnotation(endpoint, currentSessionId, newAnnotation)
          .then((serverAnnotation) => {
            // Update local annotation with server-assigned ID
            if (serverAnnotation.id !== newAnnotation.id) {
              setAnnotations((prev) =>
                prev.map((a) =>
                  a.id === newAnnotation.id ? { ...a, id: serverAnnotation.id } : a,
                ),
              )
              // Also update the animated markers set
              setAnimatedMarkers((prev) => {
                const next = new Set(prev)
                next.delete(newAnnotation.id)
                next.add(serverAnnotation.id)
                return next
              })
            }
          })
          .catch((error) => {
            console.warn('[Agentation] Failed to sync annotation:', error)
          })
      }
    },
    [
      pendingAnnotation,
      isEditCmsMode,
      isAnnotateMode,
      annotations,
      setAnnotations,
      onAnnotationAdd,
      onAnnotationUpdate,
      fireWebhook,
      endpoint,
      currentSessionId,
    ],
  )

  // Cancel annotation with exit animation
  const cancelAnnotation = useCallback(() => {
    setPendingExiting(true)
    originalSetTimeout(() => {
      setPendingAnnotation(null)
      setPendingExiting(false)
    }, 150) // Match exit animation duration
  }, [])

  // Delete annotation with exit animation
  const deleteAnnotation = useCallback(
    (id: string) => {
      const deletedIndex = annotations.findIndex((a) => a.id === id)
      const deletedAnnotation = annotations[deletedIndex]

      // Close edit panel with exit animation if deleting the annotation being edited
      if (pendingAnnotation?.id === id && pendingAnnotation.state === 'edit') {
        setEditExiting(true)
        originalSetTimeout(() => {
          setPendingAnnotation(null)
          setEditingTargetElement(null)

          setEditExiting(false)
        }, 150)
      }

      setDeletingMarkerId(id)
      setExitingMarkers((prev) => new Set(prev).add(id))

      // Fire callback
      if (deletedAnnotation) {
        onAnnotationDelete?.(deletedAnnotation)
        if (isAnnotateMode) {
          void fireWebhook('annotation.delete', { annotation: deletedAnnotation })
        }
      }

      // Sync delete to server (non-blocking)
      if (isAnnotateMode && endpoint) {
        deleteAnnotationFromServer(endpoint, id).catch((error) => {
          console.warn('[Agentation] Failed to delete annotation from server:', error)
        })
      }

      // Wait for exit animation then remove
      originalSetTimeout(() => {
        setAnnotations((prev) => prev.filter((a) => a.id !== id))
        setExitingMarkers((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        setDeletingMarkerId(null)

        // Trigger renumber animation for markers after deleted one
        if (deletedIndex < annotations.length - 1) {
          setRenumberFrom(deletedIndex)
          originalSetTimeout(() => setRenumberFrom(null), 200)
        }
      }, 150)
    },
    [
      annotations,
      setAnnotations,
      pendingAnnotation,
      onAnnotationDelete,
      fireWebhook,
      endpoint,
      isAnnotateMode,
    ],
  )

  const handleMarkerHover = useCallback((annotation: Annotation | null) => {
    setHoveredMarkerId(annotation?.id ?? null)
    setHoveredTargetElement(
      annotation && !annotation.elementBoundingBoxes?.length
        ? findAnnotationTarget(annotation)
        : null,
    )
  }, [])

  // Update annotation (edit mode submit)
  const updateAnnotation = useCallback(
    (value: EditableValue) => {
      if (pendingAnnotation?.state !== 'edit') {
        return
      }

      const { state: _state, ...annotation } = pendingAnnotation
      const updatedAnnotation: Annotation = {
        ...annotation,
        comment: annotationLabel(value),
        ...(annotation.payloadCMS ? { payloadCMS: { ...annotation.payloadCMS, value } } : {}),
      }

      setRequestError((error) => (error?.id === pendingAnnotation.id ? null : error))
      setAnnotations((prev) =>
        prev.map((a) => (a.id === pendingAnnotation.id ? updatedAnnotation : a)),
      )

      // Fire callback
      onAnnotationUpdate?.(updatedAnnotation)
      if (isAnnotateMode) {
        void fireWebhook('annotation.update', { annotation: updatedAnnotation })
      }

      // Sync update to server (non-blocking)
      if (isAnnotateMode && endpoint) {
        updateAnnotationOnServer(endpoint, pendingAnnotation.id, {
          comment: updatedAnnotation.comment,
        }).catch((error) => {
          console.warn('[Agentation] Failed to update annotation on server:', error)
        })
      }

      // Animate out the edit popup
      setEditExiting(true)
      originalSetTimeout(() => {
        setPendingAnnotation(null)
        setEditingTargetElement(null)

        setEditExiting(false)
      }, 150)
    },
    [pendingAnnotation, setAnnotations, onAnnotationUpdate, fireWebhook, endpoint, isAnnotateMode],
  )

  // Cancel editing with exit animation
  const cancelEditAnnotation = useCallback(() => {
    setEditExiting(true)
    originalSetTimeout(() => {
      setPendingAnnotation(null)
      setEditingTargetElement(null)

      setEditExiting(false)
    }, 150)
  }, [])

  // Clear all with staggered animation
  const clearAll = useCallback(() => {
    const count = annotations.length

    if (count === 0) {
      return
    }

    // Fire callback with all annotations before clearing
    onAnnotationsClear?.(annotations)
    if (isAnnotateMode) {
      void fireWebhook('annotations.clear', { annotations })
    }

    // Sync deletions to server (non-blocking)
    if (isAnnotateMode && endpoint) {
      void Promise.all(
        annotations.map((a) =>
          deleteAnnotationFromServer(endpoint, a.id).catch((error) => {
            console.warn('[Agentation] Failed to delete annotation from server:', error)
          }),
        ),
      )
    }

    setIsClearing(true)

    const clearedIds = new Set(annotations.map(({ id }) => id))
    const totalAnimationTime = count * 30 + 200
    originalSetTimeout(() => {
      setRequestError((error) => (error && clearedIds.has(error.id) ? null : error))
      setAnnotations((previous) => previous.filter(({ id }) => !clearedIds.has(id)))
      setAnimatedMarkers((previous) => new Set([...previous].filter((id) => !clearedIds.has(id))))
      setIsClearing(false)
    }, totalAnimationTime)
  }, [annotations, setAnnotations, onAnnotationsClear, fireWebhook, endpoint, isAnnotateMode])

  const formatFeedback = useCallback(() => {
    const { hash, pathname, search } = window.location
    const displayUrl = pathname + search + hash
    return (
      generateOutput(annotations, displayUrl, settings.outputDetail) ||
      `## Page Feedback: ${displayUrl}\n`
    )
  }, [annotations, settings.outputDetail])

  // Copy output
  const copyOutput = useCallback(async () => {
    const output = formatFeedback()

    if (copyToClipboard) {
      try {
        await navigator.clipboard.writeText(output)
      } catch {
        // Clipboard may fail (permissions, not HTTPS, etc.) - continue anyway
      }
    }

    // Fire callback with markdown output (always, regardless of clipboard success)
    onCopy?.(output)

    setCopied(true)
    originalSetTimeout(() => setCopied(false), 2000)

    if (settings.autoClearAfterCopy) {
      originalSetTimeout(() => clearAll(), 500)
    }
  }, [settings.autoClearAfterCopy, clearAll, copyToClipboard, formatFeedback, onCopy])

  // Send to webhook
  const sendToWebhook = useCallback(async () => {
    const output = formatFeedback()

    // Fire onSubmit callback
    if (onSubmit) {
      onSubmit(output, annotations)
    }

    // Start sending (arrow fades)
    setSendState({ action: 'webhook', state: 'sending' })

    // Brief delay for the fade effect
    await new Promise((resolve) => originalSetTimeout(resolve, 150))

    // Fire webhook and check result (force=true to bypass webhooksEnabled check for manual sends)
    const success = await fireWebhook('submit', { annotations, output }, true)

    // Show result

    setSendState({ state: success ? 'sent' : 'failed' })
    originalSetTimeout(() => setSendState({ state: 'idle' }), 2500)

    // Clear annotations if send succeeded and autoClearAfterCopy is enabled
    if (success && settings.autoClearAfterCopy) {
      originalSetTimeout(() => clearAll(), 500)
    }
  }, [onSubmit, fireWebhook, annotations, formatFeedback, settings.autoClearAfterCopy, clearAll])

  // Send to Payload
  const sendToPayload = useCallback(
    async (action: 'publish' | 'save' | null) => {
      const patches = generatePatches(contentEdits)
      const requestAction = hasDrafts ? action : 'save'
      if (patches.length === 0) {
        return
      }

      // Fire onSubmit callback
      if (onSubmit) {
        onSubmit(JSON.stringify(contentEdits), contentEdits)
      }

      // Start sending (arrow fades)
      setSendState({
        action,
        state: 'sending',
      })

      // Brief delay for the fade effect
      await new Promise((resolve) => originalSetTimeout(resolve, 150))

      let failures: FieldError[] = []
      let reason = 'Check your connection and try again.'
      try {
        const response = await fetch(`/api/payloadcms-visual-editor`, {
          body: JSON.stringify({
            id: documentInfo.id,
            action: requestAction,
            collection: documentInfo.collection,
            patches,
          }),
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
          },
          method: 'POST',
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => null)
          reason =
            typeof payload?.error === 'string' && payload.error.trim()
              ? payload.error
              : 'Please try again.'
          if (Array.isArray(payload?.fieldErrors)) {
            failures = payload.fieldErrors
          } else if (payload?.path) {
            failures = [{ message: reason, path: payload.path }]
          }
          throw new Error(reason)
        }

        setRequestError(null)
        setFieldErrors(new Map())
        // Show result
        // Keep the rendered page current while the success animation plays
        // and the publish queue is cleared before the server refresh.
        setSavedEdits(contentEdits)
        setSendState({ state: 'sent' })
        // Reset state and refresh page with updates
        originalSetTimeout(() => {
          setSendState({ action: null, state: 'idle' })
          window.location.reload()
        }, 2500)

        // Draft saves keep edits queued so the same changes can still be published.
        if (requestAction === 'publish' || !hasDrafts) {
          const submittedEdits = new Set(contentEdits)
          setContentEdits((currentEdits) =>
            currentEdits.filter((edit) => !submittedEdits.has(edit)),
          )
        }
      } catch (error) {
        console.warn('Failed to send visual editor patches:', error)
        setSendState({ action, state: 'failed' })
        const current = currentEditor.current
        const submitted = contentEdits.filter((item) => current.annotations.includes(item))
        const verb = requestAction === 'publish' ? 'publish' : 'save'
        const errors = new Map<Annotation['payloadCMS'], string>()
        for (const { payloadCMS } of submitted) {
          if (!payloadCMS) {
            continue
          }
          const messages = failures
            .filter(({ path }) => path === payloadCMS.path)
            .map(({ message }) => message)
          if (messages.length) {
            errors.set(payloadCMS, `Could not ${verb} ${payloadCMS.path}. ${messages.join(' ')}`)
          }
        }

        let annotation = submitted.find((item) => errors.has(item.payloadCMS))
        if (failures.length) {
          setFieldErrors(errors)
          setRequestError(null)
        } else {
          annotation =
            submitted.find((item) => item.id === current.pendingAnnotation?.id) ?? submitted.at(-1)
          if (annotation?.payloadCMS) {
            const target = patches.length === 1 ? annotation.payloadCMS.path : 'changes'
            setRequestError({
              id: annotation.id,
              message: `Could not ${verb} ${target}. ${reason}`,
            })
          }
        }
        if (annotation && !current.pendingAnnotation) {
          startEditAnnotation(annotation)
        }
      }
    },
    [
      onSubmit,
      startEditAnnotation,
      contentEdits,
      setContentEdits,
      documentInfo.id,
      documentInfo.collection,
      hasDrafts,
    ],
  )

  const hasAnnotations = annotations.length > 0
  const hasValidWebhook =
    ANNOTATION_INTEGRATIONS_ENABLED &&
    (isValidUrl(settings.webhookUrl) || isValidUrl(webhookUrl ?? ''))

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      const target = e.target as HTMLElement
      const isTyping =
        target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable

      if (e.key === 'Escape' && !pendingAnnotation) {
        if (isActive) {
          hideTooltipsUntilMouseLeave()
          deactivate()
        }
      }

      // Cmd+Shift+F / Ctrl+Shift+F to toggle feedback mode
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault()
        hideTooltipsUntilMouseLeave()
        if (isActive) {
          deactivate()
        } else {
          setIsActive(true)
        }
        return
      }

      // Skip other shortcuts if typing or modifier keys are held
      if (isTyping || e.metaKey || e.ctrlKey) {
        return
      }

      // "P" toggles annotation mode while the toolbar is open.
      if (isActive && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault()
        if (!e.repeat) {
          hideTooltipsUntilMouseLeave()
          toggleAnnotationMode()
        }
      }

      // "H" to toggle marker visibility
      if (e.key === 'h' || e.key === 'H') {
        if (hasAnnotations) {
          e.preventDefault()
          hideTooltipsUntilMouseLeave()
          setShowMarkers((prev) => !prev)
        }
      }

      // "C" to copy output
      if (e.key === 'c' || e.key === 'C') {
        if (hasAnnotations) {
          e.preventDefault()
          hideTooltipsUntilMouseLeave()
          void copyOutput()
        }
      }

      // "X" to clear all
      if (e.key === 'x' || e.key === 'X') {
        if (hasAnnotations) {
          e.preventDefault()
          hideTooltipsUntilMouseLeave()
          clearAll()
        }
      }

      // "S" to send annotations
      if (isAnnotateMode && (e.key === 's' || e.key === 'S')) {
        if (hasAnnotations && hasValidWebhook && sendState.state === 'idle') {
          e.preventDefault()
          hideTooltipsUntilMouseLeave()
          void sendToWebhook()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [
    isActive,
    deactivate,
    pendingAnnotation,
    hasAnnotations,
    hasValidWebhook,
    isAnnotateMode,
    sendState,
    sendToWebhook,
    copyOutput,
    clearAll,
    toggleAnnotationMode,
  ])

  useToolbarPreview(contentEdits, savedEdits)

  if (!mounted || isToolbarHidden) {
    return children ?? null
  }

  const editError =
    requestError && requestError.id === pendingAnnotation?.id
      ? requestError.message
      : fieldErrors.get(pendingAnnotation?.payloadCMS)
  const saveFailed = sendState.action === 'save' && sendState.state === 'failed'
  const publishFailed = sendState.action === 'publish' && sendState.state === 'failed'
  const actionWidth = isEditCmsMode && (saveFailed || publishFailed) ? failureWidth : 0
  const webhookButtonState = sendState.state

  // Filter annotations for rendering (exclude exiting ones from normal flow)
  const visibleAnnotations = annotations.filter(
    (a) => !exitingMarkers.has(a.id) && a.kind !== 'placement' && a.kind !== 'rearrange',
  )
  const indexedAnnotations = visibleAnnotations.map((annotation, globalIndex) => ({
    annotation,
    globalIndex,
  }))
  const exitingAnnotationsList = annotations.filter((a) => exitingMarkers.has(a.id))

  // Helper function to calculate viewport-aware tooltip positioning
  const getTooltipPosition = (annotation: Annotation): React.CSSProperties => {
    // Tooltip dimensions (from CSS)
    const tooltipMaxWidth = 200
    const tooltipEstimatedHeight = 80 // Estimated max height
    const markerSize = 22
    const gap = 10

    // Convert percentage-based x to pixels
    const markerX = (annotation.x / 100) * window.innerWidth
    const markerY = typeof annotation.y === 'string' ? parseFloat(annotation.y) : annotation.y

    const styles: React.CSSProperties = {}

    // Vertical positioning: flip if near bottom
    const spaceBelow = window.innerHeight - markerY - markerSize - gap
    if (spaceBelow < tooltipEstimatedHeight) {
      // Show above marker
      styles.top = 'auto'
      styles.bottom = `calc(100% + ${gap}px)`
    }
    // If enough space below, use default CSS (top: calc(100% + 10px))

    // Horizontal positioning: adjust if near edges
    const centerX = markerX - tooltipMaxWidth / 2
    const edgePadding = 10

    if (centerX < edgePadding) {
      // Too close to left edge
      const offset = edgePadding - centerX
      styles.left = `calc(50% + ${offset}px)`
    } else if (centerX + tooltipMaxWidth > window.innerWidth - edgePadding) {
      // Too close to right edge
      const overflow = centerX + tooltipMaxWidth - (window.innerWidth - edgePadding)
      styles.left = `calc(50% - ${overflow}px)`
    }
    // If centered position is fine, use default CSS (left: 50%)

    return styles
  }

  const toolbar = createPortal(
    <div
      className={styles.editorRoot}
      data-agentation-accent={settings.annotationColorId}
      data-agentation-root=""
      data-theme={isDarkMode ? 'dark' : 'light'}
      ref={portalWrapperRef}
      style={{ display: 'contents' }}
    >
      {/* Toolbar */}
      <div
        className={`${styles.toolbar} ${isDraggingToolbar ? styles.dragging : ''} ${userClassName ?? ''}`}
        data-agentation-toolbar
        data-feedback-toolbar
        ref={toolbarRef}
        style={
          {
            '--failure-width': `${failureWidth}px`,
            '--toolbar-width':
              isActive && controlsWidth
                ? `calc(${controlsWidth + actionWidth}px + 2 * var(--toolbar-padding))`
                : 'var(--toolbar-height)',
            ...(toolbarPosition
              ? {
                  bottom: 'auto',
                  right: `clamp(20px, 100% - ${toolbarPosition.rightEdge}px, 100% - var(--toolbar-width) - 20px)`,
                  top: `clamp(20px, ${toolbarPosition.y}px, 100% - var(--toolbar-height) - 20px)`,
                }
              : undefined),
          } as React.CSSProperties
        }
      >
        {/* Morphing container */}
        <div
          aria-label={!isActive ? 'Start feedback mode' : undefined}
          className={`${styles.toolbarContainer} ${isActive ? styles.expanded : styles.collapsed} ${showEntranceAnimation ? styles.entrance : ''} ${isToolbarHiding ? styles.hiding : ''}`}
          onClick={
            !isActive
              ? (e) => {
                  // Don't activate if we just finished dragging
                  if (justFinishedToolbarDragRef.current) {
                    justFinishedToolbarDragRef.current = false
                    e.preventDefault()
                    return
                  }
                  setIsActive(true)
                }
              : undefined
          }
          onKeyDown={
            !isActive
              ? (e) => {
                  if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault()
                    setIsActive(true)
                  }
                }
              : undefined
          }
          onMouseDown={handleToolbarMouseDown}
          role={!isActive ? 'button' : undefined}
          tabIndex={!isActive ? 0 : -1}
          title={!isActive ? 'Start feedback mode' : undefined}
        >
          {/* Toggle content - visible when collapsed */}
          <div className={`${styles.toggleContent} ${!isActive ? styles.visible : styles.hidden}`}>
            {visibleAnnotations.length > 0 && (
              <span
                className={`${styles.badge} ${isActive ? styles.fadeOut : ''} ${showEntranceAnimation ? styles.entrance : ''}`}
                data-content-edit={isEditCmsMode || undefined}
              >
                {visibleAnnotations.length}
              </span>
            )}
          </div>

          <ToolbarLauncherIcon isOpen={isActive} />

          <div className={styles.controlsViewport} inert={!isActive}>
            <div
              className={`${styles.controlsContent}
              ${
                toolbarPosition && toolbarPosition.y < 100 ? styles.tooltipBelow : ''
              } ${tooltipsHidden || showSettings ? styles.tooltipsHidden : ''} ${tooltipSessionActive ? styles.tooltipsInSession : ''}`}
              data-sending={sendState.state === 'sending'}
              data-toolbar-controls
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  handleControlsMouseEnter()
                }
              }}
              onMouseEnter={handleControlsMouseEnter}
              onMouseLeave={handleControlsMouseLeave}
              ref={controlsRef}
            >
              <div className={styles.iconControls}>
                <div
                  className={`${styles.buttonWrapper} ${toolbarPosition && toolbarPosition.rightEdge - controlsWidth < 120 ? styles.buttonWrapperAlignLeft : ''}`}
                  id="toggle-annotate-mode"
                >
                  <button
                    aria-label="Annotate mode"
                    aria-pressed={isAnnotateMode}
                    className={styles.controlButton}
                    data-active={isAnnotateMode}
                    data-content-edit={isEditCmsMode || undefined}
                    disabled={Boolean(pendingAnnotation) || sendState.state === 'sending'}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      toggleAnnotationMode()
                    }}
                    type="button"
                  >
                    <IconEdit size={24} />
                  </button>
                  <span className={styles.buttonTooltip}>
                    {isAnnotateMode ? 'Content edit mode' : 'Annotate mode'}
                    <span className={styles.shortcut}>P</span>
                  </span>
                </div>

                <div className={styles.buttonWrapper} id="toggle-marker-visibility">
                  <button
                    className={styles.controlButton}
                    disabled={!hasAnnotations}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      setShowMarkers(!showMarkers)
                    }}
                    type="button"
                  >
                    <IconEyeAnimated isOpen={showMarkers} size={24} />
                  </button>
                  <span className={styles.buttonTooltip}>
                    {showMarkers ? 'Hide markers' : 'Show markers'}
                    <span className={styles.shortcut}>H</span>
                  </span>
                </div>

                <div className={styles.buttonWrapper} id="copy-markers">
                  <button
                    className={`${styles.controlButton} ${copied ? styles.statusShowing : ''}`}
                    data-active={copied}
                    disabled={!hasAnnotations}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      void copyOutput()
                    }}
                    type="button"
                  >
                    <IconCopyAnimated copied={copied} size={24} />
                  </button>
                  <span className={styles.buttonTooltip}>
                    Copy feedback
                    <span className={styles.shortcut}>C</span>
                  </span>
                </div>

                <div className={styles.buttonWrapper} id="clear-markers">
                  <button
                    className={styles.controlButton}
                    data-danger
                    disabled={!hasAnnotations}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      clearAll()
                    }}
                    type="reset"
                  >
                    <IconTrashAlt size={24} />
                  </button>
                  <span className={styles.buttonTooltip}>
                    Clear all
                    <span className={styles.shortcut}>X</span>
                  </span>
                </div>
              </div>

              {isEditCmsMode && hasDrafts && (
                <div className={styles.buttonWrapper} id="save-draft">
                  <button
                    aria-busy={sendState.action === 'save' && sendState.state === 'sending'}
                    aria-label="Save"
                    className={`${styles.controlButton} ${styles.actionButton} ${styles.saveActionButton} ${sendState.action === 'save' && ['failed', 'sent'].includes(sendState.state) ? styles.statusShowing : ''}`}
                    data-error={saveFailed}
                    data-no-hover={
                      sendState.action === 'save' &&
                      (sendState.state === 'sent' || sendState.state === 'failed')
                    }
                    disabled={!hasAnnotations || sendState.state === 'sending'}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      void sendToPayload('save')
                    }}
                    type="button"
                  >
                    <span className={styles.actionButtonText}>
                      Save
                      <FailureSuffix />
                    </span>
                  </button>
                  <span className={styles.buttonTooltip}>Save</span>
                </div>
              )}

              {isEditCmsMode ? (
                <div className={styles.buttonWrapper} id={hasDrafts ? 'publish' : 'save'}>
                  <button
                    aria-busy={sendState.action === 'publish' && sendState.state === 'sending'}
                    aria-label={hasDrafts ? 'Publish' : 'Save'}
                    className={`${styles.controlButton} ${styles.actionButton} ${hasDrafts ? styles.publishActionButton : styles.saveActionButton} ${sendState.action === 'publish' && (sendState.state === 'sent' || sendState.state === 'failed') ? styles.statusShowing : ''}`}
                    data-error={publishFailed}
                    data-no-hover={
                      sendState.action === 'publish' &&
                      (sendState.state === 'sent' || sendState.state === 'failed')
                    }
                    disabled={!hasAnnotations || sendState.state === 'sending'}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      void sendToPayload('publish')
                    }}
                    type="button"
                  >
                    <span className={styles.actionButtonText}>
                      {hasDrafts ? 'Publish' : 'Save'}
                      <FailureSuffix />
                    </span>
                    {hasAnnotations && sendState.state !== 'sent' && (
                      <span className={styles.buttonBadge}>{annotations.length}</span>
                    )}
                  </button>
                  <span className={styles.buttonTooltip}>{hasDrafts ? 'Publish' : 'Save'}</span>
                </div>
              ) : !settings.webhooksEnabled && hasValidWebhook ? (
                <div className={styles.buttonWrapper} id="submit">
                  <button
                    className={`${styles.controlButton} ${webhookButtonState === 'sent' || webhookButtonState === 'failed' ? styles.statusShowing : ''}`}
                    data-no-hover={webhookButtonState === 'sent' || webhookButtonState === 'failed'}
                    disabled={!hasAnnotations || webhookButtonState === 'sending'}
                    onClick={(e) => {
                      e.stopPropagation()
                      hideTooltipsUntilMouseLeave()
                      void sendToWebhook()
                    }}
                    type="button"
                  >
                    <IconSendArrow size={24} state={webhookButtonState} />
                    {hasAnnotations && webhookButtonState === 'idle' && (
                      <span className={styles.buttonBadge}>{annotations.length}</span>
                    )}
                  </button>
                  <span className={styles.buttonTooltip}>
                    Send Annotations
                    <span className={styles.shortcut}>S</span>
                  </span>
                </div>
              ) : null}

              <div className={styles.buttonWrapper} id="settings">
                <button
                  className={styles.controlButton}
                  onClick={(e) => {
                    e.stopPropagation()
                    hideTooltipsUntilMouseLeave()
                    setShowSettings(!showSettings)
                  }}
                  type="button"
                >
                  <IconGear size={24} />
                </button>
                {endpoint && connectionStatus !== 'disconnected' && (
                  <span
                    className={`${styles.mcpIndicator} ${styles[connectionStatus]} ${showSettings ? styles.hidden : ''}`}
                    title={connectionStatus === 'connected' ? 'MCP Connected' : 'MCP Connecting...'}
                  />
                )}
                <span className={styles.buttonTooltip}>Settings</span>
              </div>

              <div className={styles.divider} />

              <ToolbarCloseButton
                alignTooltipRight={
                  toolbarPosition !== null && toolbarPosition.rightEdge > window.innerWidth - 120
                }
                onClose={() => {
                  hideTooltipsUntilMouseLeave()
                  deactivate()
                }}
              />
            </div>
          </div>

          <SettingsPanel
            connectionStatus={connectionStatus}
            endpoint={endpoint}
            isAnnotateMode={isAnnotateMode}
            isDarkMode={isDarkMode}
            isDevMode={isDevMode}
            isVisible={showSettingsVisible}
            onHideToolbar={hideToolbarTemporarily}
            onSettingsChange={(patch) => setSettings((s) => ({ ...s, ...patch }))}
            onSettingsPageChange={setSettingsPage}
            onToggleTheme={toggleTheme}
            settings={settings}
            settingsPage={settingsPage}
            toolbarNearBottom={!!toolbarPosition && toolbarPosition.y < 230}
          />
        </div>
      </div>

      {/* Scrolling and fixed markers use different coordinate systems. */}
      {[false, true].map((fixed) => (
        <div
          className={fixed ? styles.fixedMarkersLayer : styles.markersLayer}
          data-feedback-toolbar
          key={fixed ? 'fixed' : 'scrolling'}
        >
          {markersVisible &&
            indexedAnnotations
              .filter(({ annotation }) => Boolean(annotation.isFixed) === fixed)
              .map(({ annotation, globalIndex }, layerIndex, layer) => (
                <AnnotationMarker
                  annotation={annotation}
                  error={isEditCmsMode ? fieldErrors.get(annotation.payloadCMS) : undefined}
                  globalIndex={globalIndex}
                  isAnimated={animatedMarkers.has(annotation.id)}
                  isClearing={isClearing}
                  isDeleting={deletingMarkerId === annotation.id}
                  isEditingAny={!!(pendingAnnotation?.state === 'edit')}
                  isExiting={markersExiting}
                  isHovered={!markersExiting && hoveredMarkerId === annotation.id}
                  key={annotation.id}
                  layerIndex={layerIndex}
                  layerSize={layer.length}
                  markerClickBehavior={settings.markerClickBehavior}
                  onClick={(a) =>
                    settings.markerClickBehavior === 'delete'
                      ? deleteAnnotation(a.id)
                      : startEditAnnotation(a)
                  }
                  onContextMenu={startEditAnnotation}
                  onHoverEnter={(a) =>
                    !markersExiting && a.id !== recentlyAddedIdRef.current && handleMarkerHover(a)
                  }
                  onHoverLeave={() => handleMarkerHover(null)}
                  renumberFrom={renumberFrom}
                  tooltipStyle={getTooltipPosition(annotation)}
                />
              ))}
          {markersVisible &&
            !markersExiting &&
            exitingAnnotationsList
              .filter((a) => Boolean(a.isFixed) === fixed)
              .map((a) => <ExitingMarker annotation={a} fixed={fixed} key={a.id} />)}
        </div>
      ))}
      {isActive && (
        <AnnotationOverlay
          addAnnotation={addAnnotation}
          cancelAnnotation={cancelAnnotation}
          cancelEditAnnotation={cancelEditAnnotation}
          deleteAnnotation={deleteAnnotation}
          editError={isEditCmsMode ? editError : undefined}
          editExiting={editExiting}
          editingTargetElement={editingTargetElement}
          editPopupRef={editPopupRef}
          hoveredAnnotation={annotations.find((annotation) => annotation.id === hoveredMarkerId)}
          hoveredTargetElement={hoveredTargetElement}
          hoverInfo={hoverInfo}
          hoverPosition={hoverPosition}
          isDarkMode={isDarkMode}
          isEditCmsMode={isEditCmsMode}
          isScrolling={isScrolling}
          pendingAnnotation={pendingAnnotation}
          pendingExiting={pendingExiting}
          popupRef={popupRef}
          scrollY={scrollY}
          updateAnnotation={updateAnnotation}
        />
      )}
    </div>,
    document.body,
  )
  return (
    <>
      {children}
      {toolbar}
    </>
  )
}

function FailureSuffix() {
  return (
    <span aria-hidden="true" className={styles.failureSuffix} data-failure-suffix>
      {' failed'}
    </span>
  )
}

export default VisualEditorToolbar
