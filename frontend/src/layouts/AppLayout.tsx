import { Navigate, Route, Routes } from 'react-router-dom'
import CreatorArchivePage from '../pages/CreatorArchivePage.tsx'
import CreatorProfilePage from '../pages/CreatorProfilePage.tsx'
import DashboardPage from '../pages/DashboardPage.tsx'

function AppLayout() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/creators" element={<CreatorArchivePage />} />
      <Route path="/creator/:id" element={<CreatorProfilePage />} />
    </Routes>
  )
}

export default AppLayout
