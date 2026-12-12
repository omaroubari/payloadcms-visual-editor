export type OutputDetailLevel = 'compact' | 'detailed' | 'forensic' | 'standard'
// ReactComponentMode is now derived from outputDetail when reactEnabled is true
export type ReactComponentMode = 'all' | 'filtered' | 'off' | 'smart'
type MarkerClickBehavior = 'delete' | 'edit'

export const ANNOTATION_INTEGRATIONS_ENABLED = false

export type ToolbarSettings = {
  annotationColorId: string
  autoClearAfterCopy: boolean
  blockInteractions: boolean
  markerClickBehavior: MarkerClickBehavior
  outputDetail: OutputDetailLevel
  reactEnabled: boolean
  webhooksEnabled: boolean
  webhookUrl: string
}

const DEFAULT_SETTINGS: ToolbarSettings = {
  annotationColorId: 'blue',
  autoClearAfterCopy: false,
  blockInteractions: true,
  markerClickBehavior: 'edit',
  outputDetail: 'standard',
  reactEnabled: true,
  webhooksEnabled: true,
  webhookUrl: '',
}

export const COLOR_OPTIONS = [
  { id: 'indigo', label: 'Indigo', p3: 'color(display-p3 0.38 0.33 0.96)', srgb: '#6155F5' },
  { id: 'blue', label: 'Blue', p3: 'color(display-p3 0.00 0.53 1.00)', srgb: '#0088FF' },
  { id: 'cyan', label: 'Cyan', p3: 'color(display-p3 0.00 0.76 0.82)', srgb: '#00C3D0' },
  { id: 'green', label: 'Green', p3: 'color(display-p3 0.20 0.78 0.35)', srgb: '#34C759' },
  { id: 'yellow', label: 'Yellow', p3: 'color(display-p3 1.00 0.80 0.00)', srgb: '#FFCC00' },
  { id: 'orange', label: 'Orange', p3: 'color(display-p3 1.00 0.55 0.16)', srgb: '#FF8D28' },
  { id: 'red', label: 'Red', p3: 'color(display-p3 1.00 0.22 0.24)', srgb: '#FF383C' },
]

const injectAgentationColorTokens = () => {
  if (typeof document === 'undefined') {
    return
  }
  if (document.getElementById('agentation-color-tokens')) {
    return
  }
  const style = document.createElement('style')
  style.id = 'agentation-color-tokens'
  style.textContent = [
    ...COLOR_OPTIONS.map(
      (c) => `
      [data-agentation-accent="${c.id}"] {
        --agentation-color-accent: ${c.srgb};
      }

      @supports (color: color(display-p3 0 0 0)) {
        [data-agentation-accent="${c.id}"] {
          --agentation-color-accent: ${c.p3};
        }
      }
    `,
    ),
    `:root {
      ${COLOR_OPTIONS.map((c) => `--agentation-color-${c.id}: ${c.srgb};`).join('\n')}
    }`,
    `@supports (color: color(display-p3 0 0 0)) {
      :root {
        ${COLOR_OPTIONS.map((c) => `--agentation-color-${c.id}: ${c.p3};`).join('\n')}
      }
    }`,
  ].join('')
  document.head.appendChild(style)
}

injectAgentationColorTokens()

export function loadToolbarSettings(): ToolbarSettings {
  try {
    const saved = JSON.parse(localStorage.getItem('feedback-toolbar-settings') ?? '')
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      annotationColorId: COLOR_OPTIONS.find((c) => c.id === saved.annotationColorId)
        ? saved.annotationColorId
        : DEFAULT_SETTINGS.annotationColorId,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}
