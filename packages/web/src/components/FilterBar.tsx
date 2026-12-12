import { useSearchParams } from 'react-router-dom'
import type { RunRecord, RunStatus } from '../lib/api.js'

const ALL_STATUSES: RunStatus[] = ['running', 'passed', 'failed', 'interrupted', 'timedOut']

interface Props {
  projects: string[]
  branches: string[]
  tags: string[]
}

export function FilterBar({ projects, branches, tags }: Props) {
  const [params, setParams] = useSearchParams()

  const project = params.get('project') ?? ''
  const branch = params.get('branch') ?? ''
  const status = params.get('status') ?? ''
  const tag = params.get('tag') ?? ''

  function setParam(key: string, value: string) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-1">
      <FilterSelect label="Project" value={project} onChange={(v) => setParam('project', v)}>
        <option value="">All projects</option>
        {projects.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </FilterSelect>
      <span className="hidden text-tn-border select-none sm:inline">|</span>
      <FilterSelect label="Branch" value={branch} onChange={(v) => setParam('branch', v)}>
        <option value="">All branches</option>
        {branches.map((b) => (
          <option key={b} value={b}>
            {b}
          </option>
        ))}
      </FilterSelect>
      <span className="hidden text-tn-border select-none sm:inline">|</span>
      <FilterSelect label="Status" value={status} onChange={(v) => setParam('status', v)}>
        <option value="">All statuses</option>
        {ALL_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </FilterSelect>
      <span className="hidden text-tn-border select-none sm:inline">|</span>
      <FilterSelect label="Tag" value={tag} onChange={(v) => setParam('tag', v)}>
        <option value="">All tags</option>
        {tags.map((currentTag) => (
          <option key={currentTag} value={currentTag}>
            {currentTag}
          </option>
        ))}
      </FilterSelect>
    </div>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  children: React.ReactNode
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 w-full min-w-0 cursor-pointer rounded-lg border border-tn-border bg-transparent px-3 font-display text-base text-tn-muted outline-none transition-colors hover:text-tn-fg focus:text-tn-fg focus-visible:border-tn-blue sm:min-h-0 sm:w-auto sm:max-w-48 sm:rounded-none sm:border-0 sm:px-2 sm:py-1 sm:text-xs"
    >
      {children}
    </select>
  )
}

export function applyFilters(runs: RunRecord[], params: URLSearchParams): RunRecord[] {
  const project = params.get('project')
  const branch = params.get('branch')
  const status = params.get('status') as RunStatus | null
  const tags = params.getAll('tag')
  return runs.filter((r) => {
    if (project && r.project !== project) return false
    if (branch && r.branch !== branch) return false
    if (status && r.status !== status) return false
    if (tags.length > 0 && !tags.every((tag) => r.tags.includes(tag))) return false
    return true
  })
}
