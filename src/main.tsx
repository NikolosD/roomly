import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/inter'
import './style.css'
import App from './App'

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 0 } },
})
const root = createRoot(document.getElementById('root')!)
async function start() {
  if (!import.meta.env.VITE_BOOKINGS_API) {
    const { startMocks } = await import('./mocks/browser')
    await startMocks()
  }
  root.render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  )
}
start().catch(() => {
  root.render(
    <main role="alert" className="state">
      <p>Не удалось запустить демо. Разрешите сервис-воркеры и локальное хранилище в браузере.</p>
      <button className="primary" onClick={() => location.reload()}>
        Повторить
      </button>
    </main>,
  )
})
