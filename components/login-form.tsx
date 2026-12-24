'use client'
import { useState, type FormEvent } from 'react'
import { ArrowRight, LockKeyhole } from 'lucide-react'
export default function LoginForm({ destination }: { destination: string }) {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
      })
      if (!response.ok) throw new Error((await response.json()).error)
      window.location.assign(destination)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sign-in failed. Try again.')
      setBusy(false)
    }
  }
  return <form className="editor-panel login-card" onSubmit={submit}><span className="brand-icon"><LockKeyhole size={19}/></span><h1>Creator sign-in.</h1>
    <p>Enter your administrator password to create and manage birthday surprises.</p>
    <label>Password<input autoComplete="current-password" type="password" value={password} onChange={e => setPassword(e.target.value)} maxLength={512} required/></label>
    {message && <p role="alert" className="form-error">{message}</p>}
    <button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={16}/></button>
  </form>
}
