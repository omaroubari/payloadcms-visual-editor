import styles from './editor-actions.module.scss'
import toolbar from './toolbar/styles.module.scss'

type Props = {
  disabled?: boolean
  label: string
  onCancel: () => void
  onSubmit: () => void
  title?: string
}

export function EditorActions({ disabled, label, onCancel, onSubmit, title }: Props) {
  const button = `${toolbar.controlButton} ${toolbar.actionButton}`
  return (
    <>
      <button className={`${button} ${styles.cancel}`} onClick={onCancel} type="button">
        <span className={toolbar.actionButtonText}>Cancel</span>
      </button>
      <button
        className={`${button} ${toolbar.publishActionButton} ${styles.apply}`}
        disabled={disabled}
        onClick={onSubmit}
        title={title}
        type="button"
      >
        <span className={toolbar.actionButtonText}>{label}</span>
      </button>
    </>
  )
}
