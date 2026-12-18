import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { RouteErrorView } from './RouteErrorPage'
import { isStaleBuildError } from './staleBuild'

const crash = () => {
  const error = new TypeError("Cannot read properties of undefined (reading 'name')")
  error.stack = 'TypeError: ...\n    at SecretComponent (src/pages/Secret.jsx:12:3)'
  return error
}

describe('crash screen', () => {
  it('shows a friendly message with Reload and Go to home', () => {
    render(<RouteErrorView error={crash()} />)
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to home' })).toHaveAttribute('href', '/dashboard')
  })

  it('never shows the error or stack trace in production', () => {
    const { container } = render(<RouteErrorView error={crash()} isDev={false} />)
    expect(container.textContent).not.toMatch(/SecretComponent|Cannot read properties|Secret\.jsx/)
  })

  it('shows the error message (but no stack) in development', () => {
    const { container } = render(<RouteErrorView error={crash()} isDev />)
    expect(screen.getByText(/Cannot read properties of undefined/)).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/SecretComponent/)
  })

  it('asks the user to reload when a page fails to load after a deployment', () => {
    const error = new TypeError('Failed to fetch dynamically imported module: https://app/assets/QuizPage-abc123.js')
    render(<RouteErrorView error={error} />)
    expect(screen.getByRole('heading', { name: 'A new version of ResQLearn is available' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })
})

describe('stale build detection', () => {
  it('recognises failed page loads from different browsers', () => {
    for (const message of [
      'Failed to fetch dynamically imported module: /assets/a.js',
      'error loading dynamically imported module',
      'Importing a module script failed.',
      'Unable to preload CSS for /assets/a.css',
    ]) {
      expect(isStaleBuildError(new Error(message)), message).toBe(true)
    }
  })

  it('does not treat ordinary errors as a new version', () => {
    expect(isStaleBuildError(new Error('Network Error'))).toBe(false)
    expect(isStaleBuildError(null)).toBe(false)
  })
})
