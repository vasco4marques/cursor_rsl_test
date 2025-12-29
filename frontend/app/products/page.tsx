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

interface Product {
  id: number
  name: string
  description: string
  vat_code: number
  vat_value: number | string
  vat_name: string
  value: number | string
  value_with_vat: number | string
}

interface ProductFormData {
  name: string
  description: string
  vat_code: number
  value: number
}

export default function ProductsPage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [vatList, setVatList] = useState<VAT[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)
  
  const [formData, setFormData] = useState<ProductFormData>({
    name: '',
    description: '',
    vat_code: 0,
    value: 0
  })

  useEffect(() => {
    checkAuth()
  }, [])

  useEffect(() => {
    if (currentUser) {
      fetchVAT()
      fetchProducts()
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
      const response = await fetch('http://localhost:8000/api/vat/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (response.ok) {
        const data = await response.json()
        setVatList(data.results || data)
      }
    } catch (err) {
      // Ignore VAT fetch errors
    }
  }

  const fetchProducts = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:8000/api/products/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch products')
      }
      const data = await response.json()
      const productsList = data.results || data
      // Ensure numeric values are properly converted
      const normalizedProducts = productsList.map((p: any) => ({
        ...p,
        value: typeof p.value === 'string' ? parseFloat(p.value) : p.value,
        value_with_vat: typeof p.value_with_vat === 'string' ? parseFloat(p.value_with_vat) : p.value_with_vat,
        vat_value: typeof p.vat_value === 'string' ? parseFloat(p.vat_value) : p.vat_value,
      }))
      setProducts(normalizedProducts)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setProducts([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await fetch('http://localhost:8000/api/products/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(formData),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to create product')
      }
      
      setShowCreateForm(false)
      setFormData({ name: '', description: '', vat_code: 0, value: 0 })
      fetchProducts()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingProduct) return
    
    try {
      const updateData: Partial<ProductFormData> = {
        name: formData.name,
        description: formData.description,
        value: formData.value,
      }
      
      if (formData.vat_code) {
        updateData.vat_code = formData.vat_code
      }
      
      const response = await fetch(`http://localhost:8000/api/products/${editingProduct.id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(updateData),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to update product')
      }
      
      setEditingProduct(null)
      setFormData({ name: '', description: '', vat_code: 0, value: 0 })
      fetchProducts()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleDelete = async (productId: number) => {
    if (!confirm('Are you sure you want to delete this product?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/products/${productId}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to delete product')
      }
      
      fetchProducts()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const startEdit = (product: Product) => {
    setEditingProduct(product)
    setFormData({
      name: product.name,
      description: product.description || '',
      vat_code: product.vat_code,
      value: typeof product.value === 'string' ? parseFloat(product.value) : product.value
    })
  }

  const cancelEdit = () => {
    setEditingProduct(null)
    setFormData({ name: '', description: '', vat_code: 0, value: 0 })
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setFormData({ name: '', description: '', vat_code: 0, value: 0 })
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
    <main style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Manage Products</h1>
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
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Create New Product</h2>
          <form onSubmit={handleCreate}>
            <input
              type="text"
              placeholder="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              maxLength={50}
              style={inputStyle}
            />
            <input
              type="text"
              placeholder="Description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              maxLength={50}
              style={inputStyle}
            />
            <select
              value={formData.vat_code || ''}
              onChange={(e) => setFormData({ ...formData, vat_code: parseInt(e.target.value) || 0 })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="">Select VAT Category</option>
              {vatList.map((vat) => (
                <option key={vat.code} value={vat.code}>
                  {vat.code} - {vat.name} ({vat.value}%)
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="Price Without VAT"
              value={formData.value || ''}
              onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
              required
              min="0"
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

      {editingProduct && (
        <div style={formStyle}>
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Edit Product (ID: {editingProduct.id})</h2>
          <form onSubmit={handleUpdate}>
            <input
              type="text"
              placeholder="Name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              maxLength={50}
              style={inputStyle}
            />
            <input
              type="text"
              placeholder="Description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              maxLength={50}
              style={inputStyle}
            />
            <select
              value={formData.vat_code || ''}
              onChange={(e) => setFormData({ ...formData, vat_code: parseInt(e.target.value) || 0 })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="">Select VAT Category</option>
              {vatList.map((vat) => (
                <option key={vat.code} value={vat.code}>
                  {vat.code} - {vat.name} ({vat.value}%)
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="Price Without VAT"
              value={formData.value || ''}
              onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
              required
              min="0"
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
          {showCreateForm ? 'Hide Create Form' : 'Create Product'}
        </button>
        <button 
          onClick={fetchProducts}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
        >
          Refresh
        </button>
      </div>
      
      {loading && <p style={{ color: '#333' }}>Loading products...</p>}
      
      {!loading && !error && (
        <>
          {products.length === 0 ? (
            <p style={{ color: '#333' }}>No products found.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', color: '#333' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f8f9fa' }}>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>ID</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Name</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Description</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>VAT Code</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>VAT Value (%)</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Price (w/o VAT)</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Price (w/ VAT)</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} style={{ borderBottom: '1px solid #ddd' }}>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{product.id}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{product.name}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{product.description || '-'}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{product.vat_code} ({product.vat_name})</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{product.vat_value}%</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>€{Number(product.value).toFixed(2)}</td>
                      <td style={{ padding: '0.75rem', color: '#333', fontWeight: 'bold' }}>€{Number(product.value_with_vat).toFixed(2)}</td>
                      <td style={{ padding: '0.75rem' }}>
                        <button
                          onClick={() => startEdit(product)}
                          style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          style={{ ...buttonStyle, backgroundColor: '#dc3545', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </main>
  )
}

