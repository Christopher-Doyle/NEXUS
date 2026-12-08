import { Route, Routes } from 'react-router-dom'
import { ArtifactsPage } from '../pages/ArtifactsPage'
import { CockpitPage } from '../pages/CockpitPage'
import { HistoryPage } from '../pages/HistoryPage'
import { NewTaskPage } from '../pages/NewTaskPage'
import { OverviewPage } from '../pages/OverviewPage'
import { PlanReviewPage } from '../pages/PlanReviewPage'
import { SettingsPage } from '../pages/SettingsPage'

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<OverviewPage />} />
      <Route path="/tasks/new" element={<NewTaskPage />} />
      <Route path="/tasks/:id/plan" element={<PlanReviewPage />} />
      <Route path="/tasks/:id/run" element={<CockpitPage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/artifacts" element={<ArtifactsPage />} />
      <Route path="/settings" element={<SettingsPage />} />
    </Routes>
  )
}
