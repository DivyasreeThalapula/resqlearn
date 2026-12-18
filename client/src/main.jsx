import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import './index.css'
import { router } from './app/router'
import { AuthProvider } from './features/auth/context/AuthProvider'
import { reloadOnceForNewVersion } from './features/errors/staleBuild'

// Vite fires this when a page's code can't be loaded, usually because a new
// version was deployed while this tab was open. Reload once to get it; if that
// doesn't help, the error screen explains what to do.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnceForNewVersion()) event.preventDefault()
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
)
