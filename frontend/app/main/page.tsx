'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface User {
  id: number
  login: string
  email: string
  user_role: string
  active: boolean
  must_change_password: boolean
}

export default function MainScreen() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    const sessionToken = localStorage.getItem('session_token')
    const storedUser = localStorage.getItem('user')

    if (!sessionToken || !storedUser) {
      router.push('/login')
      return
    }

    try {
      // Verify session with backend
      const response = await fetch('http://localhost:8000/api/auth/current-user/', {
        headers: {
          'Authorization': `Bearer ${sessionToken}`,
        },
      })

      if (!response.ok) {
        // Session invalid, redirect to login
        localStorage.removeItem('session_token')
        localStorage.removeItem('user')
        router.push('/login')
        return
      }

      const userData = await response.json()
      setUser(userData)
      localStorage.setItem('user', JSON.stringify(userData))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      localStorage.removeItem('session_token')
      localStorage.removeItem('user')
      router.push('/login')
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    const sessionToken = localStorage.getItem('session_token')

    if (sessionToken) {
      try {
        await fetch('http://localhost:8000/api/auth/logout/', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${sessionToken}`,
          },
        })
      } catch (err) {
        // Ignore errors on logout
      }
    }

    localStorage.removeItem('session_token')
    localStorage.removeItem('user')
    router.push('/login')
  }

  if (loading) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center', color: '#333' }}>
        <p>Loading...</p>
      </main>
    )
  }

  if (error || !user) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center', color: '#333' }}>
        <p style={{ color: '#c00' }}>Error: {error || 'User not found'}</p>
        <button
          onClick={() => router.push('/login')}
          style={{
            marginTop: '1rem',
            padding: '0.5rem 1rem',
            backgroundColor: '#0070f3',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Go to Login
        </button>
      </main>
    )
  }

  const isAdmin = user.user_role === 'Admin'
  const isManager = user.user_role === 'Manager' || isAdmin
  const isOperator = user.user_role === 'Operator' || isManager

  return (
    <main style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }}>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        marginBottom: '2rem',
        paddingBottom: '1rem',
        borderBottom: '2px solid #ddd'
      }}>
        <div>
          <h1 style={{ margin: 0, color: '#333' }}>Hello {user.login}!</h1>
          <p style={{ margin: '0.5rem 0 0 0', color: '#666' }}>
            Role: {user.user_role} | Email: {user.email}
          </p>
          {user.must_change_password && (
            <p style={{ margin: '0.5rem 0 0 0', color: '#f00', fontWeight: 'bold' }}>
              ⚠️ You must change your password
            </p>
          )}
        </div>
        <button
          onClick={handleLogout}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.9rem'
          }}
        >
          Logout
        </button>
      </div>

      <div style={{ marginTop: '2rem' }}>
        <h2 style={{ color: '#333', marginBottom: '1rem' }}>Navigation</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {isOperator && (
            <Link
              href="/main"
              style={{
                padding: '1rem',
                backgroundColor: '#f8f9fa',
                border: '1px solid #ddd',
                borderRadius: '4px',
                textDecoration: 'none',
                color: '#333',
                display: 'block'
              }}
            >
              <strong>Main Screen</strong> - Current page
            </Link>
          )}
          
          {isAdmin && (
            <>
              <Link
                href="/users"
                style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  color: '#333',
                  display: 'block'
                }}
              >
                <strong>Manage Users</strong> - Admin only
              </Link>
              <Link
                href="/vat"
                style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  color: '#333',
                  display: 'block'
                }}
              >
                <strong>Manage VAT Categories</strong> - Reference data
              </Link>
              <Link
                href="/products"
                style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  color: '#333',
                  display: 'block'
                }}
              >
                <strong>Manage Products</strong> - Products with VAT
              </Link>
              <Link
                href="/customers"
                style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  color: '#333',
                  display: 'block'
                }}
              >
                <strong>Manage Customers</strong> - Customers and VIP
              </Link>
              <Link
                href="/closed-invoices"
                style={{
                  padding: '1rem',
                  backgroundColor: '#f8f9fa',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  textDecoration: 'none',
                  color: '#333',
                  display: 'block'
                }}
              >
                <strong>Archived Invoices</strong> - View and manage archived invoices
              </Link>
            </>
          )}

          {isManager && (
            <div
              style={{
                padding: '1rem',
                backgroundColor: '#f0f0f0',
                border: '1px solid #ddd',
                borderRadius: '4px',
                color: '#666'
              }}
            >
              <strong>Manager Features</strong> - Coming soon
            </div>
          )}

          {isOperator && (
            <Link
              href="/invoices"
              style={{
                padding: '1rem',
                backgroundColor: '#f8f9fa',
                border: '1px solid #ddd',
                borderRadius: '4px',
                textDecoration: 'none',
                color: '#333',
                display: 'block'
              }}
            >
              <strong>Manage Invoices</strong> - Create and manage invoices
            </Link>
          )}
        </div>
      </div>
    </main>
  )
}

