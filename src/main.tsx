import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { prepareCalendar } from './calendar/marks'
import './index.css'

declare global {
  interface Window {
    __DUESDAY_PORTABLE__?: boolean
  }
}

async function start() {
  await prepareCalendar()
  createRoot(document.getElementById('root')!).render(<App />)

  if (
    import.meta.env.PROD &&
    !window.__DUESDAY_PORTABLE__ &&
    /^https?:$/.test(location.protocol) &&
    'serviceWorker' in navigator
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // The calendar can still run when persistent caches are disabled.
    })
  }
}

void start()
