import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { RunRecord } from '../lib/api.js'
import { deleteRun, deleteRunsBatch } from '../lib/api.js'
import { formatExpiry, formatRelativeTime } from '../lib/format.js'
import ExpiryChip from './ExpiryChip.js'
import StatusBadge from './StatusBadge.js'
import TagChip from './TagChip.js'

interface Props {
  runs: RunRecord[]
  isAdmin?: boolean
  retentionDays: number
  /** Called after a successful delete; deleting stays locked until a returned promise settles. */
  onDeleteSuccess?: () => unknown
}

export default function RunsTable({ runs, isAdmin, retentionDays, onDeleteSuccess }: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const selectButtonRef = useRef<HTMLButtonElement>(null)
  const selectAllRef = useRef<HTMLButtonElement>(null)

  // Keep the selection limited to runs that are currently shown, so a filter or
  // page change (or a deleted run) never leaves hidden runs selected for bulk delete.
  const visibleKey = runs.map((r) => r.runId).join('\0')
  // biome-ignore lint/correctness/useExhaustiveDependencies: visibleKey captures the visible run IDs
  useEffect(() => {
    const visible = new Set(runs.map((r) => r.runId))
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => visible.has(id)))
      return next.size === prev.size ? prev : next
    })
  }, [visibleKey])

  // Cards show selection controls when selection mode is on or anything is selected
  // (e.g. rows checked in the table before the layout switched to cards).
  const cardSelecting = Boolean(isAdmin && (selecting || selected.size > 0))

  // Move keyboard focus into the toolbar when selection starts and back to Select when it ends.
  const wasCardSelecting = useRef(cardSelecting)
  useEffect(() => {
    if (wasCardSelecting.current === cardSelecting) return
    wasCardSelecting.current = cardSelecting
    if (cardSelecting) selectAllRef.current?.focus()
    else selectButtonRef.current?.focus()
  }, [cardSelecting])

  if (runs.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-tn-muted">No runs match the current filters.</p>
    )
  }

  const allSelected = runs.length > 0 && runs.every((r) => selected.has(r.runId))

  function toggleAll() {
    if (allSelected) {
      setSelected(new Set())
    } else {
      setSelected(new Set(runs.map((r) => r.runId)))
    }
  }

  function toggleOne(runId: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(runId)) {
        next.delete(runId)
      } else {
        next.add(runId)
      }
      return next
    })
  }

  async function handleDeleteSelected() {
    if (deleting) return
    const ids = runs.map((r) => r.runId).filter((id) => selected.has(id))
    if (ids.length === 0) return
    if (!window.confirm(`Delete ${ids.length} run(s)? This cannot be undone.`)) return
    setDeleting(true)
    try {
      await deleteRunsBatch(ids)
      setSelected(new Set())
      setSelecting(false)
      await onDeleteSuccess?.()
    } catch (err) {
      alert(`Delete failed: ${String(err)}`)
    } finally {
      setDeleting(false)
    }
  }

  async function handleDeleteOne(runId: string) {
    if (deleting) return
    if (!window.confirm('Delete this run? This cannot be undone.')) return
    setDeleting(true)
    try {
      await deleteRun(runId)
      setSelected((prev) => {
        if (!prev.has(runId)) return prev
        const next = new Set(prev)
        next.delete(runId)
        return next
      })
      await onDeleteSuccess?.()
    } catch (err) {
      alert(`Delete failed: ${String(err)}`)
    } finally {
      setDeleting(false)
    }
  }

  function cancelSelecting() {
    setSelecting(false)
    setSelected(new Set())
  }

  const dataHeaders = ['Project / Branch', 'Commit', 'Status', 'When', 'Expires in', '']

  return (
    // Container query: cards when the table's own space is narrow, table when it is wide.
    <div className="@container">
      {isAdmin && selected.size > 0 && (
        <div className="mb-3 hidden items-center gap-3 @3xl:flex">
          <button
            type="button"
            onClick={handleDeleteSelected}
            disabled={deleting}
            className="rounded-full border border-tn-red/50 px-3 py-1 font-display text-xs text-tn-red transition-colors hover:bg-tn-red/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Delete selected ({selected.size})
          </button>
        </div>
      )}

      {/* Narrow layout: one card per run, the whole card opens the run */}
      <div className="@3xl:hidden">
        {isAdmin && (
          <div
            className={[
              'mb-3 flex flex-wrap items-center justify-end gap-x-1 gap-y-2',
              cardSelecting
                ? 'sticky top-0 z-20 rounded-xl border border-tn-border bg-tn-bg/95 py-1 pr-1 pl-4 backdrop-blur-sm'
                : '',
            ].join(' ')}
          >
            {cardSelecting ? (
              <>
                <span className="mr-auto font-display text-sm text-tn-muted" aria-live="polite">
                  {selected.size} selected
                </span>
                <button
                  ref={selectAllRef}
                  type="button"
                  onClick={toggleAll}
                  className="min-h-11 rounded-lg px-3 font-display text-sm text-tn-blue transition-colors hover:bg-tn-highlight"
                >
                  {allSelected ? 'Clear all' : 'Select all'}
                </button>
                <button
                  type="button"
                  onClick={cancelSelecting}
                  className="min-h-11 rounded-lg px-3 font-display text-sm text-tn-muted transition-colors hover:bg-tn-highlight hover:text-tn-fg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selected.size === 0 || deleting}
                  onClick={handleDeleteSelected}
                  className="min-h-11 rounded-lg border border-tn-red/50 px-4 font-display text-sm text-tn-red transition-colors hover:bg-tn-red/10 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Delete
                </button>
              </>
            ) : (
              <button
                ref={selectButtonRef}
                type="button"
                onClick={() => setSelecting(true)}
                className="min-h-11 rounded-lg border border-tn-border px-4 font-display text-sm text-tn-fg transition-colors hover:bg-tn-highlight"
              >
                Select
              </button>
            )}
          </div>
        )}
        <ul className="space-y-3">
          {runs.map((run) => (
            <li key={run.runId}>
              <RunCard
                run={run}
                retentionDays={retentionDays}
                selecting={cardSelecting}
                checked={selected.has(run.runId)}
                onToggle={() => toggleOne(run.runId)}
                onDelete={isAdmin && !cardSelecting ? () => handleDeleteOne(run.runId) : undefined}
                deleteDisabled={deleting}
              />
            </li>
          ))}
        </ul>
      </div>

      {/* Wide layout: the original table */}
      <div className="hidden overflow-x-auto rounded-xl border border-tn-border @3xl:block">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 border-b-2 border-tn-border backdrop-blur-sm bg-tn-bg/90">
            <tr>
              {isAdmin && (
                <th className="px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all"
                    className="cursor-pointer accent-tn-blue"
                  />
                </th>
              )}
              {dataHeaders.map((h) => (
                <th
                  key={h}
                  className="px-4 py-3 text-left font-display text-xs font-semibold uppercase tracking-widest text-tn-muted"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-tn-border bg-tn-panel">
            {runs.map((run) => (
              <tr
                key={run.runId}
                className="border-l-2 border-l-transparent transition-all duration-150 hover:border-l-tn-blue hover:bg-tn-highlight/40"
              >
                {isAdmin && (
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(run.runId)}
                      onChange={() => toggleOne(run.runId)}
                      aria-label={`Select run ${run.runId}`}
                      className="cursor-pointer accent-tn-blue"
                    />
                  </td>
                )}
                <td className="px-4 py-3 [overflow-wrap:anywhere]">
                  <div className="font-display font-semibold text-tn-fg">{run.project}</div>
                  {run.branch && (
                    <div className="mt-0.5 font-mono text-xs text-tn-blue">{run.branch}</div>
                  )}
                  {run.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {run.tags.map((tag) => (
                        <TagChip key={tag} tag={tag} small />
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3">
                  {run.commitSha ? (
                    <code className="font-mono text-xs text-tn-muted">
                      {run.commitSha.slice(0, 7)}
                    </code>
                  ) : (
                    <span className="text-xs text-tn-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1 w-fit">
                    <StatusBadge status={run.status} />
                    {(run.flakyCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-tn-yellow/10 px-2 py-0.5 font-display text-xs font-semibold text-tn-yellow">
                        ↻ {run.flakyCount} flaky
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-tn-muted">
                  {formatRelativeTime(run.startedAt)}
                </td>
                <td className="px-4 py-3">
                  <ExpiryChip {...formatExpiry(run.startedAt, retentionDays)} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-4 whitespace-nowrap">
                    <Link
                      to={`/runs/${run.runId}`}
                      className="font-display text-xs font-semibold tracking-wide text-tn-blue transition-colors hover:text-tn-purple"
                    >
                      View →
                    </Link>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDeleteOne(run.runId)}
                        disabled={deleting}
                        className="font-display text-xs text-tn-muted transition-colors hover:text-tn-red disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface RunCardProps {
  run: RunRecord
  retentionDays: number
  selecting: boolean
  checked: boolean
  onToggle: () => void
  onDelete?: () => void
  deleteDisabled?: boolean
}

function RunCard({
  run,
  retentionDays,
  selecting,
  checked,
  onToggle,
  onDelete,
  deleteDisabled,
}: RunCardProps) {
  const when = formatRelativeTime(run.startedAt)
  return (
    <article
      className={[
        'relative rounded-xl border bg-tn-panel p-4 transition-colors hover:bg-tn-highlight/40',
        checked ? 'border-tn-blue' : 'border-tn-border',
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        {selecting && (
          <label className="-my-2 -ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center before:absolute before:inset-0 before:rounded-xl">
            <input
              type="checkbox"
              checked={checked}
              onChange={onToggle}
              aria-label={`Select run ${run.project} ${run.branch ?? ''} ${when}`}
              className="size-5 cursor-pointer accent-tn-blue"
            />
          </label>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 break-words font-display font-semibold text-tn-fg">
              {selecting ? (
                run.project
              ) : (
                <Link
                  to={`/runs/${run.runId}`}
                  className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-tn-blue"
                >
                  {run.project}
                  <span className="sr-only">
                    {run.branch ? `, ${run.branch}` : ''}
                    {run.commitSha ? `, commit ${run.commitSha.slice(0, 7)}` : ''}, {run.status},{' '}
                    {when}
                  </span>
                </Link>
              )}
            </h2>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <StatusBadge status={run.status} />
              {(run.flakyCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-tn-yellow/10 px-2 py-0.5 font-display text-xs font-semibold text-tn-yellow">
                  ↻ {run.flakyCount} flaky
                </span>
              )}
            </div>
          </div>
          {run.branch && (
            <div className="mt-0.5 break-all font-mono text-xs text-tn-blue">{run.branch}</div>
          )}
          {run.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {run.tags.map((tag) => (
                <TagChip key={tag} tag={tag} small />
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs text-tn-muted">
            {run.commitSha && (
              <code className={selecting ? 'select-all' : 'relative z-10 select-all'}>
                {run.commitSha.slice(0, 7)}
              </code>
            )}
            <span>{when}</span>
            <CardExpiryChip startedAt={run.startedAt} retentionDays={retentionDays} />
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                disabled={deleteDisabled}
                aria-label={`Delete run ${run.project} ${run.branch ?? ''} ${when}`}
                className="relative z-10 -my-3 ml-auto min-h-11 px-2 font-display text-xs text-tn-muted transition-colors hover:text-tn-red disabled:cursor-not-allowed disabled:opacity-40"
              >
                Delete
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

function CardExpiryChip({
  startedAt,
  retentionDays,
}: {
  startedAt: string
  retentionDays: number
}) {
  const { label, tier } = formatExpiry(startedAt, retentionDays)
  return <ExpiryChip label={`Expires in ${label}`} tier={tier} />
}
