'use client'

import {
  notebookViewClassName,
  notebookViewDataAttrs,
  type NotebookView,
} from '@/lib/notebook'

/**
 * Shared paper frame — applies layout / ruler / paper / fit data attrs.
 * Studio and reader both wrap sheet content in this shell.
 */
export function NotebookShell({
  view,
  className = '',
  children,
  style,
  eye,
}: {
  view: NotebookView
  className?: string
  children: React.ReactNode
  style?: React.CSSProperties
  /** The eye reads this sheet (components/read/eye): mark it as the page's body. */
  eye?: boolean
}) {
  return (
    <div
      className={`${notebookViewClassName(view)} ${className}`.trim()}
      style={style}
      {...notebookViewDataAttrs(view)}
      {...(eye ? { 'data-rr-body': '' } : {})}
    >
      {children}
    </div>
  )
}
