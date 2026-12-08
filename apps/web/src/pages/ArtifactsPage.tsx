import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileCheck2,
  GitCompareArrows,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../components/Badge'
import { Card, CardHeader } from '../components/Card'
import { CopyableHash } from '../components/CopyableHash'
import { DataTable } from '../components/DataTable'
import { Dialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { SkeletonRows } from '../components/Skeleton'
import { reportDiff } from '../features/artifacts/reportDiff'
import { api, type ArtifactRecord } from '../lib/api'
import { formatBytes, formatDateTime } from '../lib/format'

const PAGE_SIZE = 20

export function ArtifactsPage() {
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [leftId, setLeftId] = useState('')
  const [rightId, setRightId] = useState('')
  const artifacts = useQuery({
    queryKey: ['artifact-library', offset],
    queryFn: () => api.artifactLibrary(offset),
  })
  const preview = useQuery({
    queryKey: ['artifact-preview', selectedId],
    queryFn: () => api.artifactText(selectedId!),
    enabled: Boolean(selectedId),
  })
  const canCompare = Boolean(leftId && rightId && leftId !== rightId)
  const left = useQuery({
    queryKey: ['artifact-preview', leftId],
    queryFn: () => api.artifactText(leftId),
    enabled: canCompare,
  })
  const right = useQuery({
    queryKey: ['artifact-preview', rightId],
    queryFn: () => api.artifactText(rightId),
    enabled: canCompare,
  })
  const differences = left.data && right.data ? reportDiff(left.data, right.data) : undefined
  const selected = artifacts.data?.items.find((item) => item.id === selectedId)
  const added = differences?.filter((line) => line.kind === 'added').length ?? 0
  const removed = differences?.filter((line) => line.kind === 'removed').length ?? 0

  function goTo(nextOffset: number) {
    setSelectedId(null)
    setLeftId('')
    setRightId('')
    setOffset(nextOffset)
  }

  return (
    <div className="page">
      <PageHeader
        title="Artifacts"
        description="Reports written by approved tasks. NEXUS records each file's SHA-256 digest and checks it again on every download."
      />

      <Card aria-labelledby="files-title">
        <CardHeader id="files-title" title="Reports" />
        {artifacts.isLoading ? (
          <SkeletonRows rows={4} label="Loading artifacts" />
        ) : artifacts.isError ? (
          <p role="alert" className="form-error">
            {artifacts.error.message}
          </p>
        ) : (
          <>
            <DataTable<ArtifactRecord>
              caption="Reports"
              rows={artifacts.data?.items ?? []}
              rowKey={(item) => item.id}
              columns={[
                {
                  id: 'file',
                  header: 'File',
                  hideLabelWhenStacked: true,
                  sortValue: (item) => item.filename,
                  cell: (item) => (
                    <span className="file-cell">
                      <Icon icon={FileCheck2} size={18} className="file-cell__icon" />
                      <span>
                        <span className="table-title mono">{item.filename}</span>
                        <span className="file-cell__source small muted">
                          From <Link to={`/tasks/${item.task_id}/run`}>{item.task_goal}</Link>
                        </span>
                      </span>
                    </span>
                  ),
                },
                {
                  id: 'digest',
                  header: 'SHA-256',
                  cell: (item) => (
                    <span className="digest-cell">
                      <Badge tone="success" icon={FileCheck2}>
                        Verified
                      </Badge>
                      <CopyableHash value={item.sha256} />
                    </span>
                  ),
                },
                {
                  id: 'size',
                  header: 'Size',
                  numeric: true,
                  align: 'end',
                  sortValue: (item) => item.size_bytes,
                  cell: (item) => formatBytes(item.size_bytes),
                },
                {
                  id: 'created',
                  header: 'Created',
                  sortValue: (item) => item.created_at,
                  cell: (item) => formatDateTime(item.created_at),
                },
              ]}
              actionsLabel="Preview or download"
              actions={(item) => (
                <>
                  <button
                    className="button button--secondary button--small"
                    onClick={() => setSelectedId(item.id)}
                    aria-label={`Preview ${item.filename}`}
                  >
                    <Icon icon={Eye} size={16} weight="semibold" />
                    Preview
                  </button>
                  <a
                    className="icon-button"
                    href={`/api/v1/artifacts/${item.id}`}
                    aria-label={`Download ${item.filename} from ${item.task_goal}`}
                  >
                    <Icon icon={Download} size={18} />
                  </a>
                </>
              )}
              empty={
                <EmptyState
                  icon={Archive}
                  title="No reports yet"
                  action={
                    <Link className="button button--primary" to="/tasks/new">
                      Create a task
                    </Link>
                  }
                >
                  <p>
                    A report appears here after you approve its write and the worker verifies the
                    file.
                  </p>
                </EmptyState>
              }
            />
            {artifacts.data && artifacts.data.total > PAGE_SIZE && (
              <nav className="pager" aria-label="Report pages">
                <button
                  className="button button--secondary button--small"
                  disabled={offset === 0}
                  onClick={() => goTo(Math.max(0, offset - PAGE_SIZE))}
                >
                  <Icon icon={ChevronLeft} size={16} weight="semibold" />
                  Previous
                </button>
                <span className="pager__range numeric">
                  {offset + 1}–{offset + artifacts.data.items.length} of {artifacts.data.total}
                </span>
                <button
                  className="button button--secondary button--small"
                  disabled={offset + PAGE_SIZE >= artifacts.data.total}
                  onClick={() => goTo(offset + PAGE_SIZE)}
                >
                  Next
                  <Icon icon={ChevronRight} size={16} weight="semibold" />
                </button>
              </nav>
            )}
          </>
        )}
      </Card>

      {artifacts.data && artifacts.data.items.length > 1 && (
        <Card aria-labelledby="compare-title">
          <CardHeader
            id="compare-title"
            title="Compare reports"
            description="Choose two reports to see which lines were added and removed. Reports up to 200 lines are compared here."
          />
          <div className="compare-controls">
            <div className="field">
              <label htmlFor="compare-before">Before</label>
              <select
                id="compare-before"
                value={leftId}
                onChange={(event) => setLeftId(event.target.value)}
              >
                <option value="">Choose a report</option>
                {artifacts.data.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.filename} — {item.task_goal}
                  </option>
                ))}
              </select>
            </div>
            <Icon icon={GitCompareArrows} size={20} className="compare-controls__icon" />
            <div className="field">
              <label htmlFor="compare-after">After</label>
              <select
                id="compare-after"
                value={rightId}
                onChange={(event) => setRightId(event.target.value)}
              >
                <option value="">Choose a report</option>
                {artifacts.data.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.filename} — {item.task_goal}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {canCompare &&
            (left.isLoading || right.isLoading ? (
              <SkeletonRows rows={3} label="Loading comparison" />
            ) : left.isError || right.isError ? (
              <p role="alert" className="form-error">
                {left.error?.message || right.error?.message}
              </p>
            ) : differences === null ? (
              <p role="status" className="notice">
                One report has more than 200 lines. Download both reports to compare them.
              </p>
            ) : (
              <>
                <p className="diff-summary small">
                  <span className="diff-summary__added numeric">+{added}</span> added ·{' '}
                  <span className="diff-summary__removed numeric">−{removed}</span> removed
                </p>
                {/* The diff is a scrollable region; keyboard users need focus to scroll it
                    (WCAG 2.1.1, axe scrollable-region-focusable). */}
                {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
                <ol className="diff-list" aria-label="Report differences" tabIndex={0}>
                  {differences?.map((line, index) => (
                    <li key={index} className={`diff-${line.kind}`}>
                      <span className="diff-list__sign" aria-hidden="true">
                        {line.kind === 'added' ? '+' : line.kind === 'removed' ? '−' : ' '}
                      </span>
                      <span className="sr-only">
                        {line.kind === 'added'
                          ? 'Added: '
                          : line.kind === 'removed'
                            ? 'Removed: '
                            : 'Unchanged: '}
                      </span>
                      <code>{line.text || ' '}</code>
                    </li>
                  ))}
                </ol>
              </>
            ))}
        </Card>
      )}

      <Dialog
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        variant="drawer"
        title={selected ? `Report preview: ${selected.filename}` : 'Report preview'}
        description={
          selected && (
            <>
              <p>
                From <Link to={`/tasks/${selected.task_id}/run`}>{selected.task_goal}</Link>
              </p>
              <p className="digest-cell">
                <Badge tone="success" icon={FileCheck2}>
                  Verified
                </Badge>
                <CopyableHash value={selected.sha256} keep={10} />
              </p>
            </>
          )
        }
        footer={
          selected && (
            <a className="button button--primary" href={`/api/v1/artifacts/${selected.id}`}>
              <Icon icon={Download} size={18} weight="semibold" />
              Download report
            </a>
          )
        }
      >
        {preview.isLoading ? (
          <SkeletonRows rows={6} label="Loading preview" />
        ) : preview.isError ? (
          <p role="alert" className="form-error">
            {preview.error.message}
          </p>
        ) : (
          // The preview scrolls; keyboard users need focus to scroll it (WCAG 2.1.1).
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          <pre className="artifact-preview" tabIndex={0} aria-label="Report text">
            {preview.data}
          </pre>
        )}
      </Dialog>
    </div>
  )
}
