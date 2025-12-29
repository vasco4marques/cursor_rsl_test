'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface ClosedInvoice {
  id: number
  customer_id: number
  customer_name: string
  customer_fiscal_id: string
  date_creation: string
  date_approval: string | null
  date_paid: string | null
  date_deleted: string | null
  total_value_without_vat: number | string
  total_value_with_vat: number | string
  original_invoice_id: number | null
  archived_at: string
}

export default function ClosedInvoicesPage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [closedInvoices, setClosedInvoices] = useState<ClosedInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [archiving, setArchiving] = useState(false)
  const [archiveYear, setArchiveYear] = useState<number | null>(null)
  const [exportYear, setExportYear] = useState<number | null>(null)

  const getSessionToken = () => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('session_token') || ''
    }
    return ''
  }

  const checkAuth = async () => {
    const sessionToken = localStorage.getItem('session_token')
    const storedUser = localStorage.getItem('user')

    if (!sessionToken || !storedUser) {
      router.push('/login')
      return
    }

    try {
      const response = await fetch('http://localhost:8000/api/auth/current-user/', {
        headers: {
          'Authorization': `Bearer ${sessionToken}`,
        },
      })

      if (!response.ok) {
        localStorage.removeItem('session_token')
        localStorage.removeItem('user')
        router.push('/login')
        return
      }

      const userData = await response.json()
      setCurrentUser(userData)

      // Only Admins can access this page
      if (userData.user_role !== 'Admin') {
        router.push('/main')
        return
      }
    } catch (err) {
      localStorage.removeItem('session_token')
      localStorage.removeItem('user')
      router.push('/login')
    } finally {
      setLoading(false)
    }
  }

  const fetchClosedInvoices = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/closed-invoices/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })

      if (!response.ok) {
        throw new Error('Failed to fetch closed invoices')
      }

      const data = await response.json()
      // Handle paginated response (data.results) or direct array
      setClosedInvoices(Array.isArray(data) ? data : (data.results || []))
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleArchive = async () => {
    if (!confirm('Archive paid invoices from the previous year? This will create archive records for all paid invoices.')) {
      return
    }

    setArchiving(true)
    setError(null)

    try {
      const requestBody: any = {}
      if (archiveYear) {
        requestBody.year = archiveYear
      }

      const response = await fetch('http://localhost:8000/api/closed-invoices/archive/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to archive invoices')
      }

      const result = await response.json()
      alert(result.message + '\n\n' + result.output)
      fetchClosedInvoices()
      setArchiveYear(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setArchiving(false)
    }
  }

  const handleExport = async () => {
    try {
      const requestBody: any = {}
      if (exportYear) {
        requestBody.year = exportYear
      }

      const response = await fetch('http://localhost:8000/api/closed-invoices/export/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(requestBody),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to export closed invoices')
      }

      // Download the file
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const filename = exportYear 
        ? `closed_invoices_${exportYear}_export_${new Date().toISOString().split('T')[0]}.xlsx`
        : `closed_invoices_export_${new Date().toISOString().split('T')[0]}.xlsx`
      a.download = filename
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  useEffect(() => {
    checkAuth()
  }, [router])

  useEffect(() => {
    if (currentUser && currentUser.user_role === 'Admin') {
      fetchClosedInvoices()
    }
  }, [currentUser])

  if (!currentUser) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center', color: '#333' }}>
        <p>Loading...</p>
      </main>
    )
  }

  if (currentUser.user_role !== 'Admin') {
    return (
      <main style={{ padding: '2rem', textAlign: 'center', color: '#333' }}>
        <p>Access denied. Admin only.</p>
        <Link href="/main" style={{ color: '#0070f3' }}>Go to Main</Link>
      </main>
    )
  }

  const buttonStyle: React.CSSProperties = {
    padding: '0.5rem 1rem',
    marginRight: '0.5rem',
    marginBottom: '0.5rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.9rem',
    backgroundColor: '#0070f3',
    color: 'white'
  }

  const inputStyle: React.CSSProperties = {
    padding: '0.5rem',
    marginRight: '0.5rem',
    marginBottom: '0.5rem',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontSize: '0.9rem',
    width: '120px'
  }

  // Get unique years from archived invoices
  const archiveYears = Array.isArray(closedInvoices) ? Array.from(
    new Set(
      closedInvoices.map(inv => new Date(inv.archived_at).getFullYear())
    )
  ).sort((a, b) => b - a) : []

  return (
    <main style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Archived Invoices</h1>
        <Link
          href="/main"
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#6c757d',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '4px'
          }}
        >
          Back to Main
        </Link>
      </div>

      {error && (
        <div style={{ 
          padding: '1rem', 
          marginBottom: '1rem', 
          backgroundColor: '#f8d7da', 
          color: '#721c24', 
          borderRadius: '4px',
          border: '1px solid #f5c6cb'
        }}>
          {error}
        </div>
      )}

      {/* Archive Section */}
      <div style={{ 
        border: '1px solid #ddd', 
        borderRadius: '8px', 
        padding: '1.5rem', 
        marginBottom: '2rem', 
        backgroundColor: '#f9f9f9' 
      }}>
        <h2 style={{ margin: '0 0 1rem 0', color: '#333' }}>Archive Paid Invoices</h2>
        <p style={{ margin: '0 0 1rem 0', color: '#666', fontSize: '0.9rem' }}>
          Archive all paid invoices from a specific year. By default, archives from the previous year.
        </p>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ marginRight: '0.5rem', color: '#333' }}>
            Year (optional, defaults to previous year):
          </label>
          <input
            type="number"
            value={archiveYear || ''}
            onChange={(e) => setArchiveYear(e.target.value ? parseInt(e.target.value) : null)}
            placeholder="e.g. 2023"
            style={inputStyle}
            min="2000"
            max={new Date().getFullYear()}
          />
          <button
            onClick={handleArchive}
            disabled={archiving}
            style={{ 
              ...buttonStyle, 
              backgroundColor: archiving ? '#ccc' : '#28a745',
              cursor: archiving ? 'not-allowed' : 'pointer'
            }}
          >
            {archiving ? 'Archiving...' : 'Archive Invoices'}
          </button>
        </div>
      </div>

      {/* Export Section */}
      <div style={{ 
        border: '1px solid #ddd', 
        borderRadius: '8px', 
        padding: '1.5rem', 
        marginBottom: '2rem', 
        backgroundColor: '#f9f9f9' 
      }}>
        <h2 style={{ margin: '0 0 1rem 0', color: '#333' }}>Export Archived Invoices</h2>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
          <label style={{ marginRight: '0.5rem', color: '#333' }}>
            Filter by year (optional):
          </label>
          <select
            value={exportYear || ''}
            onChange={(e) => setExportYear(e.target.value ? parseInt(e.target.value) : null)}
            style={{ ...inputStyle, width: '150px' }}
          >
            <option value="">All years</option>
            {archiveYears.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
          <button
            onClick={handleExport}
            style={{ ...buttonStyle, backgroundColor: '#17a2b8' }}
          >
            Export to XLSX
          </button>
        </div>
      </div>

      {/* Closed Invoices List */}
      <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0, color: '#333' }}>Archived Invoices ({Array.isArray(closedInvoices) ? closedInvoices.length : 0})</h2>
        <button 
          onClick={fetchClosedInvoices}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', marginBottom: 0 }}
        >
          Refresh
        </button>
      </div>

      {loading && <p style={{ color: '#333' }}>Loading archived invoices...</p>}

      {!loading && (!Array.isArray(closedInvoices) || closedInvoices.length === 0) && (
        <p style={{ color: '#333' }}>No archived invoices found.</p>
      )}

      {!loading && Array.isArray(closedInvoices) && closedInvoices.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {closedInvoices.map((invoice) => (
            <div 
              key={invoice.id} 
              style={{ 
                border: '1px solid #ddd', 
                borderRadius: '8px', 
                padding: '1.5rem', 
                backgroundColor: '#f9f9f9' 
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                <div style={{ flex: 1 }}>
                  <h3 style={{ margin: '0 0 0.5rem 0', color: '#333' }}>
                    Archived Invoice #{invoice.id}
                    {invoice.original_invoice_id && (
                      <span style={{ color: '#666', fontSize: '0.9rem', fontWeight: 'normal' }}>
                        {' '}(Original: #{invoice.original_invoice_id})
                      </span>
                    )}
                  </h3>
                  <p style={{ margin: '0.25rem 0', color: '#666' }}>
                    <strong>Customer:</strong> {invoice.customer_name} ({invoice.customer_fiscal_id})
                  </p>
                  <p style={{ margin: '0.25rem 0', color: '#666' }}>
                    <strong>Creation Date:</strong> {invoice.date_creation}
                  </p>
                  {invoice.date_approval && (
                    <p style={{ margin: '0.25rem 0', color: '#666' }}>
                      <strong>Approval Date:</strong> {invoice.date_approval}
                    </p>
                  )}
                  {invoice.date_paid && (
                    <p style={{ margin: '0.25rem 0', color: '#666' }}>
                      <strong>Paid Date:</strong> {invoice.date_paid}
                    </p>
                  )}
                  {invoice.date_deleted && (
                    <p style={{ margin: '0.25rem 0', color: '#666' }}>
                      <strong>Deleted Date:</strong> {invoice.date_deleted}
                    </p>
                  )}
                  <p style={{ margin: '0.5rem 0', color: '#333', fontWeight: 'bold' }}>
                    <strong>Total:</strong> €{Number(invoice.total_value_without_vat).toFixed(2)} | 
                    <strong> With VAT:</strong> €{Number(invoice.total_value_with_vat).toFixed(2)}
                  </p>
                  <p style={{ margin: '0.25rem 0', color: '#999', fontSize: '0.85rem' }}>
                    <strong>Archived at:</strong> {new Date(invoice.archived_at).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  )
}

