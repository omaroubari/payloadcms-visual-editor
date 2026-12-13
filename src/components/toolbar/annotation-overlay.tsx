import type { RefObject } from 'react'

import type { Annotation, PendingAnnotation } from '../../types.js'
import type { AnnotationPopupCSSHandle } from '../annotation-popup-css/index.js'

import { parseComputedStylesString } from '../../utils/element-identification.js'
import { AnnotationPopupCSS } from '../annotation-popup-css/index.js'
import { PendingMarker } from './annotation-marker/index.js'
import styles from './styles.module.scss'

export type HoverInfo = {
  elementName: string
  reactComponents?: null | string
  rect: DOMRect | null
}

type AnnotationOverlayProps = {
  addAnnotation: (comment: string) => void
  cancelAnnotation: () => void
  cancelEditAnnotation: () => void
  deleteAnnotation: (id: string) => void
  editError?: string
  editExiting: boolean
  editingTargetElement: HTMLElement | null
  editPopupRef: RefObject<AnnotationPopupCSSHandle | null>
  hoveredAnnotation?: Annotation
  hoveredTargetElement: HTMLElement | null
  hoverInfo: HoverInfo | null
  hoverPosition: { x: number; y: number }
  isDarkMode: boolean
  isEditCmsMode: boolean
  isScrolling: boolean
  pendingAnnotation: null | PendingAnnotation
  pendingExiting: boolean
  popupRef: RefObject<AnnotationPopupCSSHandle | null>
  scrollY: number
  updateAnnotation: (comment: string) => void
}

export function AnnotationOverlay({
  addAnnotation,
  cancelAnnotation,
  cancelEditAnnotation,
  deleteAnnotation,
  editError,
  editExiting,
  editingTargetElement,
  editPopupRef,
  hoveredAnnotation,
  hoveredTargetElement,
  hoverInfo,
  hoverPosition,
  isDarkMode,
  isEditCmsMode,
  isScrolling,
  pendingAnnotation,
  pendingExiting,
  popupRef,
  scrollY,
  updateAnnotation,
}: AnnotationOverlayProps) {
  return (
    <div
      className={styles.overlay}
      data-feedback-toolbar
      style={pendingAnnotation ? { zIndex: 99999 } : undefined}
    >
      {/* Hover highlight */}
      {hoverInfo?.rect && pendingAnnotation?.state !== 'pending' && !isScrolling && (
        <div
          className={`${styles.hoverHighlight} ${styles.enter}`}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--agentation-color-accent) 4%, transparent)',
            borderColor: 'color-mix(in srgb, var(--agentation-color-accent) 50%, transparent)',
            height: hoverInfo.rect.height,
            left: hoverInfo.rect.left,
            top: hoverInfo.rect.top,
            width: hoverInfo.rect.width,
          }}
        />
      )}

      {/* Marker hover outline (shows bounding box of hovered annotation) */}
      {hoveredAnnotation &&
        pendingAnnotation?.state !== 'pending' &&
        (() => {
          if (!hoveredAnnotation?.boundingBox) {
            return null
          }

          // Single element: use live position from hoveredTargetElement when available
          const rect =
            hoveredTargetElement && document.contains(hoveredTargetElement)
              ? hoveredTargetElement.getBoundingClientRect()
              : null

          const bb = rect
            ? { height: rect.height, width: rect.width, x: rect.left, y: rect.top }
            : {
                height: hoveredAnnotation.boundingBox.height,
                width: hoveredAnnotation.boundingBox.width,
                x: hoveredAnnotation.boundingBox.x,
                y: hoveredAnnotation.isFixed
                  ? hoveredAnnotation.boundingBox.y
                  : hoveredAnnotation.boundingBox.y - scrollY,
              }

          const isMulti = hoveredAnnotation.isMultiSelect
          return (
            <div
              className={`${isMulti ? styles.multiSelectOutline : styles.singleSelectOutline} ${styles.enter}`}
              style={{
                height: bb.height,
                left: bb.x,
                top: bb.y,
                width: bb.width,
                ...(isMulti
                  ? {}
                  : {
                      backgroundColor:
                        'color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)',
                      borderColor:
                        'color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)',
                    }),
              }}
            />
          )
        })()}

      {/* Hover tooltip */}
      {hoverInfo && pendingAnnotation?.state !== 'pending' && !isScrolling && (
        <div
          className={`${styles.hoverTooltip} ${styles.enter}`}
          style={{
            left: Math.max(8, Math.min(hoverPosition.x, window.innerWidth - 100)),
            top: Math.max(hoverPosition.y - (hoverInfo.reactComponents ? 48 : 32), 8),
          }}
        >
          {hoverInfo.reactComponents && (
            <div className={styles.hoverReactPath}>{hoverInfo.reactComponents}</div>
          )}
          <div className={styles.hoverElementName}>{hoverInfo.elementName}</div>
        </div>
      )}

      {/* Pending annotation marker + popup */}
      {pendingAnnotation?.state === 'pending' && (
        <>
          {(() => {
            const target = pendingAnnotation.targetElement
            const rect = target && document.contains(target) ? target.getBoundingClientRect() : null
            const box = pendingAnnotation.boundingBox

            if (!rect && !box) {
              return null
            }

            return (
              <div
                className={`${styles.singleSelectOutline} ${pendingExiting ? styles.exit : styles.enter}`}
                style={{
                  backgroundColor:
                    'color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)',
                  borderColor:
                    'color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)',
                  height: rect?.height ?? box?.height,
                  left: rect?.left ?? box?.x,
                  top: rect?.top ?? (box?.y ?? 0) - (pendingAnnotation.isFixed ? 0 : scrollY),
                  width: rect?.width ?? box?.width,
                }}
              />
            )
          })()}

          {(() => {
            // Use stored coordinates - they match what will be saved
            const markerX = pendingAnnotation.x
            const markerY = pendingAnnotation.isFixed
              ? pendingAnnotation.y
              : pendingAnnotation.y - scrollY

            return (
              <>
                <PendingMarker isExiting={pendingExiting} x={markerX} y={markerY} />

                <AnnotationPopupCSS
                  accentColor="var(--agentation-color-accent)"
                  computedStyles={pendingAnnotation.computedStylesObj}
                  element={pendingAnnotation.element}
                  isExiting={pendingExiting}
                  lightMode={!isDarkMode}
                  onCancel={cancelAnnotation}
                  onSubmit={addAnnotation}
                  placeholder={isEditCmsMode ? 'Enter replacement content' : 'What should change?'}
                  ref={popupRef}
                  selectedText={pendingAnnotation.selectedText}
                  style={{
                    // Popup is 280px wide, centered with translateX(-50%), so 140px each side
                    // Clamp so popup stays 20px from viewport edges
                    left: Math.max(
                      160,
                      Math.min(window.innerWidth - 160, (markerX / 100) * window.innerWidth),
                    ),
                    // Position popup above or below marker to keep marker visible
                    ...(markerY > window.innerHeight - 290
                      ? { bottom: window.innerHeight - markerY + 20 }
                      : { top: markerY + 20 }),
                  }}
                />
              </>
            )
          })()}
        </>
      )}

      {/* Edit annotation popup */}
      {pendingAnnotation?.state === 'edit' && (
        <>
          {/* Show element/area outline while editing */}
          {pendingAnnotation.elementBoundingBoxes?.length
            ? // Older grouped annotations retain their individual bounding boxes
              (() => {
                return pendingAnnotation.elementBoundingBoxes.map((bb, index) => (
                  <div
                    className={`${styles.multiSelectOutline} ${styles.enter}`}
                    key={`edit-multi-${index}`}
                    style={{
                      height: bb.height,
                      left: bb.x,
                      top: bb.y - scrollY,
                      width: bb.width,
                    }}
                  />
                ))
              })()
            : // Single element or drag multi-select: show single box
              (() => {
                // Use live position from editingTargetElement when available
                const rect =
                  editingTargetElement && document.contains(editingTargetElement)
                    ? editingTargetElement.getBoundingClientRect()
                    : null

                const bb = rect
                  ? { height: rect.height, width: rect.width, x: rect.left, y: rect.top }
                  : pendingAnnotation.boundingBox
                    ? {
                        height: pendingAnnotation.boundingBox.height,
                        width: pendingAnnotation.boundingBox.width,
                        x: pendingAnnotation.boundingBox.x,
                        y: pendingAnnotation.isFixed
                          ? pendingAnnotation.boundingBox.y
                          : pendingAnnotation.boundingBox.y - scrollY,
                      }
                    : null

                if (!bb) {
                  return null
                }

                return (
                  <div
                    className={`${pendingAnnotation.isMultiSelect ? styles.multiSelectOutline : styles.singleSelectOutline} ${styles.enter}`}
                    style={{
                      height: bb.height,
                      left: bb.x,
                      top: bb.y,
                      width: bb.width,
                      ...(pendingAnnotation.isMultiSelect
                        ? {}
                        : {
                            backgroundColor:
                              'color-mix(in srgb, var(--agentation-color-accent) 5%, transparent)',
                            borderColor:
                              'color-mix(in srgb, var(--agentation-color-accent) 60%, transparent)',
                          }),
                    }}
                  />
                )
              })()}

          <AnnotationPopupCSS
            accentColor={
              pendingAnnotation.isMultiSelect
                ? 'var(--agentation-color-green)'
                : 'var(--agentation-color-accent)'
            }
            computedStyles={parseComputedStylesString(pendingAnnotation.computedStyles)}
            element={pendingAnnotation.element}
            error={editError}
            initialValue={pendingAnnotation.comment}
            key={pendingAnnotation.id}
            isExiting={editExiting}
            lightMode={!isDarkMode}
            onCancel={cancelEditAnnotation}
            onDelete={() => deleteAnnotation(pendingAnnotation.id)}
            onSubmit={updateAnnotation}
            placeholder={isEditCmsMode ? 'Edit replacement content' : 'Edit your feedback...'}
            ref={editPopupRef}
            selectedText={pendingAnnotation.selectedText}
            style={(() => {
              const markerY = Math.max(
                0,
                Math.min(
                  window.innerHeight,
                  pendingAnnotation.isFixed ? pendingAnnotation.y : pendingAnnotation.y - scrollY,
                ),
              )
              return {
                // Popup is 280px wide, centered with translateX(-50%), so 140px each side
                // Clamp so popup stays 20px from viewport edges
                left: Math.max(
                  160,
                  Math.min(
                    window.innerWidth - 160,
                    (pendingAnnotation.x / 100) * window.innerWidth,
                  ),
                ),
                // Position popup above or below marker to keep marker visible
                ...(markerY > window.innerHeight - 290
                  ? { bottom: window.innerHeight - markerY + 20 }
                  : { top: markerY + 20 }),
              }
            })()}
            submitLabel="Save"
          />
        </>
      )}
    </div>
  )
}
