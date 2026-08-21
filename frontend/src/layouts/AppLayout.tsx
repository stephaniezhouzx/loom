import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import CollaborationDetailPage from '../pages/CollaborationDetailPage.tsx'
import CollaborationCenterPage from '../pages/CollaborationCenterPage.tsx'
import CreatorArchivePage from '../pages/CreatorArchivePage.tsx'
import CreatorProfilePage from '../pages/CreatorProfilePage.tsx'
import DashboardPage from '../pages/DashboardPage.tsx'

function AppLayout() {
  const location = useLocation()
  const isDashboard = location.pathname === '/dashboard'
  const isCollaborationDetail = location.pathname.includes('/collaboration/')
  const isCreators =
    location.pathname === '/creators' ||
    (location.pathname.startsWith('/creator/') && !isCollaborationDetail)
  const isCollaborations =
    location.pathname === '/collaborations' || isCollaborationDetail

  return (
    <div className="app-layout">
      <header className="global-nav">
        <div className="global-nav__inner">
          <Link className="global-nav__brand" to="/dashboard" aria-label="Loom 首页">
            <span className="global-nav__mark" aria-hidden="true"></span>
            <span>Loom</span>
          </Link>

          <nav className="global-nav__links" aria-label="全局导航">
            <Link
              className={`global-nav__link${isDashboard ? ' is-active' : ''}`}
              to="/dashboard"
              aria-current={isDashboard ? 'page' : undefined}
            >
              今日关注
            </Link>
            <Link
              className={`global-nav__link${isCollaborations ? ' is-active' : ''}`}
              to="/collaborations"
              aria-current={isCollaborations ? 'page' : undefined}
            >
              合作管理
            </Link>
            <Link
              className={`global-nav__link${isCreators ? ' is-active' : ''}`}
              to="/creators"
              aria-current={isCreators ? 'page' : undefined}
            >
              达人库
            </Link>
          </nav>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/samples" element={<Navigate to="/collaborations" replace />} />
        <Route path="/creators" element={<CreatorArchivePage />} />
        <Route path="/collaborations" element={<CollaborationCenterPage />} />
        <Route
          path="/creator/:creatorId/collaboration/:collaborationId"
          element={<CollaborationDetailPage />}
        />
        <Route path="/creator/:id" element={<CreatorProfilePage />} />
      </Routes>
    </div>
  )
}

export default AppLayout
