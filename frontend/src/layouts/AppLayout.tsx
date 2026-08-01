import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import CreatorArchivePage from '../pages/CreatorArchivePage.tsx'
import CreatorProfilePage from '../pages/CreatorProfilePage.tsx'
import DashboardPage from '../pages/DashboardPage.tsx'

function AppLayout() {
  const location = useLocation()
  const isDashboard = location.pathname === '/dashboard'
  const isCreators =
    location.pathname === '/creators' ||
    location.pathname.startsWith('/creator/')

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
              className={`global-nav__link${isCreators ? ' is-active' : ''}`}
              to="/creators"
              aria-current={isCreators ? 'page' : undefined}
            >
              达人库
            </Link>
            <span className="global-nav__link is-disabled" aria-disabled="true">
              合作管理
            </span>
          </nav>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/creators" element={<CreatorArchivePage />} />
        <Route path="/creator/:id" element={<CreatorProfilePage />} />
      </Routes>
    </div>
  )
}

export default AppLayout
