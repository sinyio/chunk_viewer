import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            padding: 24,
            color: '#fff',
            background: '#400',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap',
          }}
        >
          <h2>Ошибка запуска приложения</h2>
          <p>{this.state.error.message}</p>
          <pre style={{ fontSize: 12 }}>{this.state.error.stack}</pre>
        </div>
      )
    }
    return this.props.children
  }
}

async function bootstrap() {
  const rootEl = document.getElementById('root')
  if (!rootEl) {
    document.body.innerHTML =
      '<p style="color:red;padding:16px">Элемент #root не найден</p>'
    return
  }

  const root = createRoot(rootEl)
  root.render(
    <div style={{ padding: 16, color: '#fff' }}>Загрузка…</div>,
  )

  try {
    const { default: App } = await import('./App.tsx')
    root.render(
      <ErrorBoundary>
        <App />
      </ErrorBoundary>,
    )
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    console.error(err)
    root.render(
      <div
        style={{
          padding: 24,
          color: '#fff',
          background: '#400',
          fontFamily: 'monospace',
          whiteSpace: 'pre-wrap',
        }}
      >
        <h2>Не удалось загрузить модуль</h2>
        <p>{err.message}</p>
        <pre style={{ fontSize: 12 }}>{err.stack}</pre>
      </div>,
    )
  }
}

void bootstrap()
