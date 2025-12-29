'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface VAT {
  code: number
  rate: string
  name: string
  value: number
}

interface VATFormData {
  code: number
  rate: string
  name: string
  value: number
}

export default function VATPage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [vatList, setVatList] = useState<VAT[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingVAT, setEditingVAT] = useState<VAT | null>(null)
  
  const [formData, setFormData] = useState<VATFormData>({
    code: 0,
    rate: 'Standard',
    name: '',
    value: 0
  })

  useEffect(() => {
    checkAuth()
  }, [])

  useEffect(() => {
    if (currentUser) {
      fetchVAT()
    }
  }, [currentUser])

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
    } catch (err) {
      localStorage.removeItem('session_token')
      localStorage.removeItem('user')
      router.push('/login')
    }
  }

  const getSessionToken = () => {
    return localStorage.getItem('session_token') || ''
  }

  const fetchVAT = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:8000/api/vat/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch VAT categories')
      }
      const data = await response.json()
      setVatList(data.results || data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setVatList([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await fetch('http://localhost:8000/api/vat/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(formData),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to create VAT category')
      }
      
      setShowCreateForm(false)
      setFormData({ code: 0, rate: 'Standard', name: '', value: 0 })
      fetchVAT()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingVAT) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/vat/${editingVAT.code}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify({
          rate: formData.rate,
          name: formData.name,
          value: formData.value
        }),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to update VAT category')
      }
      
      setEditingVAT(null)
      setFormData({ code: 0, rate: 'Standard', name: '', value: 0 })
      fetchVAT()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleDelete = async (code: number) => {
    if (!confirm('Are you sure you want to delete this VAT category?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/vat/${code}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to delete VAT category')
      }
      
      fetchVAT()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const startEdit = (vat: VAT) => {
    setEditingVAT(vat)
    setFormData({
      code: vat.code,
      rate: vat.rate,
      name: vat.name,
      value: vat.value
    })
  }

  const cancelEdit = () => {
    setEditingVAT(null)
    setFormData({ code: 0, rate: 'Standard', name: '', value: 0 })
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setFormData({ code: 0, rate: 'Standard', name: '', value: 0 })
  }

  if (!currentUser) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center', color: '#333' }}>
        <p>Loading...</p>
      </main>
    )
  }

  const formStyle: React.CSSProperties = {
    border: '1px solid #ddd',
    borderRadius: '8px',
    padding: '1.5rem',
    marginBottom: '2rem',
    backgroundColor: '#f9f9f9',
    color: '#333'
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '0.5rem',
    marginBottom: '1rem',
    border: '1px solid #ddd',
    borderRadius: '4px',
    fontSize: '1rem',
    backgroundColor: '#fff',
    color: '#333'
  }

  const buttonStyle: React.CSSProperties = {
    padding: '0.5rem 1rem',
    marginRight: '0.5rem',
    marginBottom: '0.5rem',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '0.9rem'
  }

  return (
    <main style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Manage VAT Categories</h1>
        <Link
          href="/main"
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#6c757d',
            color: 'white',
            textDecoration: 'none',
            borderRadius: '4px',
            fontSize: '0.9rem'
          }}
        >
          Back to Main
        </Link>
      </div>
      
      {error && (
        <div style={{ 
          padding: '1rem', 
          backgroundColor: '#fee', 
          border: '1px solid #fcc', 
          borderRadius: '4px', 
          marginBottom: '1rem',
          color: '#c00'
        }}>
          Error: {error}
        </div>
      )}

      {showCreateForm && (
        <div style={formStyle}>
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Create New VAT Category</h2>
          <form onSubmit={handleCreate}>
            <input
              type="number"
              placeholder="Code"
              value={formData.code || ''}
              onChange={(e) => setFormData({ ...formData, code: parseInt(e.target.value) || 0 })}
              required
              style={inputStyle}
            />
            <select
              value={formData.rate}
              onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="Standard">Standard</option>
              <option value="Reduced">Reduced</option>
              <option value="Special">Special</option>
            </select>
            <input
              type="text"
              placeholder="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              maxLength={30}
              style={inputStyle}
            />
            <input
              type="number"
              step="0.1"
              placeholder="Value (%)"
              value={formData.value || ''}
              onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
              required
              min="0"
              max="100"
              style={inputStyle}
            />
            <div>
              <button 
                type="submit"
                style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white' }}
              >
                Create
              </button>
              <button 
                type="button"
                onClick={cancelCreate}
                style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {editingVAT && (
        <div style={formStyle}>
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Edit VAT Category (Code: {editingVAT.code})</h2>
          <form onSubmit={handleUpdate}>
            <select
              value={formData.rate}
              onChange={(e) => setFormData({ ...formData, rate: e.target.value })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="Standard">Standard</option>
              <option value="Reduced">Reduced</option>
              <option value="Special">Special</option>
            </select>
            <input
              type="text"
              placeholder="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              maxLength={30}
              style={inputStyle}
            />
            <input
              type="number"
              step="0.1"
              placeholder="Value (%)"
              value={formData.value || ''}
              onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
              required
              min="0"
              max="100"
              style={inputStyle}
            />
            <div>
              <button 
                type="submit"
                style={{ ...buttonStyle, backgroundColor: '#007bff', color: 'white' }}
              >
                Update
              </button>
              <button 
                type="button"
                onClick={cancelEdit}
                style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div style={{ marginBottom: '1rem' }}>
        <button 
          onClick={() => setShowCreateForm(!showCreateForm)}
          style={{ ...buttonStyle, backgroundColor: '#0070f3', color: 'white' }}
        >
          {showCreateForm ? 'Hide Create Form' : 'Create VAT Category'}
        </button>
        <button 
          onClick={fetchVAT}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
        >
          Refresh
        </button>
      </div>
      
      {loading && <p style={{ color: '#333' }}>Loading VAT categories...</p>}
      
      {!loading && !error && (
        <>
          {vatList.length === 0 ? (
            <p style={{ color: '#333' }}>No VAT categories found.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', color: '#333' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f8f9fa' }}>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Code</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Name</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Rate</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Value (%)</th>
                  <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {vatList.map((vat) => (
                  <tr key={vat.code} style={{ borderBottom: '1px solid #ddd' }}>
                    <td style={{ padding: '0.75rem', color: '#333' }}>{vat.code}</td>
                    <td style={{ padding: '0.75rem', color: '#333' }}>{vat.name}</td>
                    <td style={{ padding: '0.75rem', color: '#333' }}>{vat.rate}</td>
                    <td style={{ padding: '0.75rem', color: '#333' }}>{vat.value}%</td>
                    <td style={{ padding: '0.75rem' }}>
                      <button
                        onClick={() => startEdit(vat)}
                        style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(vat.code)}
                        style={{ ...buttonStyle, backgroundColor: '#dc3545', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </main>
  )
}



