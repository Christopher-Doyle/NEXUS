import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { Link, matchPath, useLocation } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { truncateMiddle } from '../components/CopyableHash'
import { api } from '../lib/api'

type Crumb = { label: string; to?: string }

const STATIC: Record<string, string> = {
  '/tasks/new': 'New task',
  '/history': 'History',
  '/artifacts': 'Artifacts',
  '/settings': 'Settings',
}

export function Breadcrumbs() {
  const { pathname } = useLocation()
  const taskMatch = matchPath('/tasks/:id/:view', pathname)
  const id = taskMatch && taskMatch.params.id !== 'new' ? taskMatch.params.id : undefined
  const task = useQuery({
    queryKey: ['task', id],
    queryFn: () => api.getTask(id!),
    enabled: Boolean(id),
  })

  const crumbs: Crumb[] = [{ label: 'Overview', to: '/' }]
  if (STATIC[pathname]) crumbs.push({ label: STATIC[pathname] })
  else if (id) {
    crumbs.push({ label: 'History', to: '/history' })
    crumbs.push({ label: task.data ? `Task ${truncateMiddle(task.data.id, 4)}` : 'Task' })
    crumbs.push({ label: taskMatch?.params.view === 'plan' ? 'Plan review' : 'Execution' })
  }
  if (crumbs.length === 1) crumbs[0] = { label: 'Overview' }

  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1
          return (
            <li key={`${crumb.label}-${index}`}>
              {crumb.to && !last ? (
                <Link to={crumb.to}>{crumb.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
              )}
              {!last && <Icon icon={ChevronRight} size={14} className="breadcrumbs__sep" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
