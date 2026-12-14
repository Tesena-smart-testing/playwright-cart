// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RunsParams } from '../lib/api.js'

vi.mock('../hooks/useRuns.js', () => ({ useRuns: vi.fn() }))
vi.mock('../hooks/useCurrentUser.js', () => ({
  useCurrentUser: () => ({ user: null, isLoading: false, isAdmin: false }),
}))
vi.mock('../hooks/useSettings.js', () => ({ useSettings: () => ({ data: undefined }) }))
vi.mock('../hooks/useRunsMeta.js', () => ({ useRunsMeta: () => ({ data: undefined }) }))
vi.mock('../components/FilterBar.js', () => ({ FilterBar: () => null }))
vi.mock('../components/StatsBar.js', () => ({ default: () => null }))
vi.mock('../components/RunsTable.js', () => ({ default: () => null }))

const { useRuns } = await import('../hooks/useRuns.js')
const { default: RunsPage } = await import('./RunsPage.js')

// Total number of runs the mocked API reports for the given query.
let totalFor: (params: RunsParams) => number

function mockRuns() {
  vi.mocked(useRuns).mockImplementation(
    (params: RunsParams) =>
      ({
        data: {
          runs: [],
          total: totalFor(params),
          totalPassed: 0,
          totalFailed: 0,
          totalCompleted: 0,
          page: params.page,
          pageSize: params.pageSize,
        },
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      }) as unknown as ReturnType<typeof useRuns>,
  )
}

let navigate: ReturnType<typeof useNavigate>
function CaptureNavigate() {
  navigate = useNavigate()
  return null
}

function renderPage(initialUrl = '/') {
  const queryClient = new QueryClient()
  const tree = () => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialUrl]}>
        <CaptureNavigate />
        <RunsPage />
      </MemoryRouter>
    </QueryClientProvider>
  )
  const result = render(tree())
  return { rerender: () => result.rerender(tree()) }
}

function lastRequestedPage() {
  return vi.mocked(useRuns).mock.lastCall?.[0].page
}

// Both tests start on page 1, so target - 1 clicks on Next must reach the target page.
function goToPage(target: number) {
  for (let i = 1; i < target; i++) {
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  }
  expect(lastRequestedPage()).toBe(target)
}

describe('RunsPage pagination', () => {
  beforeEach(() => {
    vi.mocked(useRuns).mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('steps back to the last page when deleting empties the current page', () => {
    totalFor = () => 21
    mockRuns()
    const { rerender } = renderPage('/?project=app')
    goToPage(3)

    // The only run on page 3 was deleted: two pages remain.
    totalFor = () => 20
    rerender()

    expect(lastRequestedPage()).toBe(2)
    expect(screen.getByText('Page 2 of 2')).toBeTruthy()
  })

  it('starts on page 1 when a filter is applied, even if its cached data has fewer pages', () => {
    // Full list: 5 pages. Filtered list (cached after a delete): 2 pages.
    totalFor = (params) => (params.project === 'app' ? 20 : 50)
    mockRuns()
    renderPage('/')
    goToPage(3)

    act(() => {
      navigate('/?project=app')
    })

    expect(lastRequestedPage()).toBe(1)
    expect(screen.getByText('Page 1 of 2')).toBeTruthy()
  })
})
