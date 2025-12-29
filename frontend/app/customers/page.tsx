'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Customer {
  id: number
  name: string
  fiscal_id: string
  bank_id: string | null
  email: string | null
  phone: string
  image: string | null
  image_url: string | null
  is_vip: boolean
  discount_rate: number | string | null
}

interface CustomerFormData {
  name: string
  fiscal_id: string
  bank_id: string
  email: string
  phone: string
  image: File | null
}

export default function CustomersPage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [printingCustomer, setPrintingCustomer] = useState<Customer | null>(null)
  
  const [formData, setFormData] = useState<CustomerFormData>({
    name: '',
    fiscal_id: '',
    bank_id: '',
    email: '',
    phone: '',
    image: null
  })

  useEffect(() => {
    checkAuth()
  }, [])

  useEffect(() => {
    if (currentUser) {
      fetchCustomers()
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

      // Only Admin can access this page
      if (userData.user_role !== 'Admin') {
        router.push('/main')
        return
      }
    } catch (err) {
      localStorage.removeItem('session_token')
      localStorage.removeItem('user')
      router.push('/login')
    }
  }

  const getSessionToken = () => {
    return localStorage.getItem('session_token') || ''
  }

  const fetchCustomers = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:8000/api/customers/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch customers')
      }
      const data = await response.json()
      setCustomers(data.results || data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setCustomers([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const formDataToSend = new FormData()
      formDataToSend.append('name', formData.name)
      formDataToSend.append('fiscal_id', formData.fiscal_id)
      if (formData.bank_id) formDataToSend.append('bank_id', formData.bank_id)
      if (formData.email) formDataToSend.append('email', formData.email)
      formDataToSend.append('phone', formData.phone)
      if (formData.image) formDataToSend.append('image', formData.image)

      const response = await fetch('http://localhost:8000/api/customers/', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: formDataToSend,
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to create customer')
      }
      
      setShowCreateForm(false)
      setFormData({ name: '', fiscal_id: '', bank_id: '', email: '', phone: '', image: null })
      fetchCustomers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCustomer) return
    
    try {
      const formDataToSend = new FormData()
      formDataToSend.append('name', formData.name)
      if (formData.bank_id) formDataToSend.append('bank_id', formData.bank_id)
      if (formData.email) formDataToSend.append('email', formData.email)
      formDataToSend.append('phone', formData.phone)
      if (formData.image) formDataToSend.append('image', formData.image)

      const response = await fetch(`http://localhost:8000/api/customers/${editingCustomer.id}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: formDataToSend,
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to update customer')
      }
      
      setEditingCustomer(null)
      setFormData({ name: '', fiscal_id: '', bank_id: '', email: '', phone: '', image: null })
      fetchCustomers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleDelete = async (customerId: number) => {
    if (!confirm('Are you sure you want to delete this customer?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/customers/${customerId}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to delete customer')
      }
      
      fetchCustomers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleMakeVIP = async (customerId: number) => {
    const discountRate = prompt('Enter discount rate (default 20%):', '20')
    if (discountRate === null) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/customers/${customerId}/make_vip/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify({ discount_rate: parseFloat(discountRate) || 20.0 }),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to make customer VIP')
      }
      
      fetchCustomers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleRemoveVIP = async (customerId: number) => {
    if (!confirm('Remove VIP status from this customer?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/customers/${customerId}/remove_vip/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to remove VIP status')
      }
      
      fetchCustomers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const startEdit = (customer: Customer) => {
    setEditingCustomer(customer)
    setFormData({
      name: customer.name,
      fiscal_id: customer.fiscal_id,
      bank_id: customer.bank_id || '',
      email: customer.email || '',
      phone: customer.phone,
      image: null
    })
  }

  const cancelEdit = () => {
    setEditingCustomer(null)
    setFormData({ name: '', fiscal_id: '', bank_id: '', email: '', phone: '', image: null })
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setFormData({ name: '', fiscal_id: '', bank_id: '', email: '', phone: '', image: null })
  }

  const handlePrintCustomer = async (customer: Customer) => {
    try {
      // Get customer data from backend for printing
      const response = await fetch(`http://localhost:8000/api/customers/${customer.id}/print/`, {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to prepare customer profile for printing')
      }
      
      const customerData = await response.json()
      setPrintingCustomer(customerData)
      setTimeout(() => {
        window.print()
      }, 100)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const closePrintView = () => {
    setPrintingCustomer(null)
  }

  if (!currentUser || currentUser.user_role !== 'Admin') {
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

  // Print view component
  const PrintCustomerView = ({ customer }: { customer: Customer }) => (
    <div style={{
      display: printingCustomer ? 'block' : 'none',
      padding: '2rem',
      maxWidth: '800px',
      margin: '0 auto',
      backgroundColor: '#fff',
      color: '#000'
    }} className="print-view">
      <div style={{ textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid #000', paddingBottom: '1rem' }}>
        <h1 style={{ margin: 0, fontSize: '24pt' }}>CUSTOMER PROFILE</h1>
      </div>
      
      <div style={{ marginBottom: '2rem' }}>
        {customer.image_url && (
          <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
            <img 
              src={customer.image_url} 
              alt={customer.name} 
              style={{ maxWidth: '200px', maxHeight: '200px', border: '1px solid #000' }}
            />
          </div>
        )}
        
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <tbody>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold', width: '40%' }}>Customer ID:</td>
              <td style={{ padding: '0.75rem', fontSize: '12pt' }}>{customer.id}</td>
            </tr>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold' }}>Name:</td>
              <td style={{ padding: '0.75rem', fontSize: '12pt' }}><strong>{customer.name}</strong></td>
            </tr>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold' }}>Fiscal ID:</td>
              <td style={{ padding: '0.75rem', fontSize: '12pt' }}>{customer.fiscal_id}</td>
            </tr>
            {customer.bank_id && (
              <tr style={{ borderBottom: '1px solid #ccc' }}>
                <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold' }}>Bank ID:</td>
                <td style={{ padding: '0.75rem', fontSize: '12pt' }}>{customer.bank_id}</td>
              </tr>
            )}
            {customer.email && (
              <tr style={{ borderBottom: '1px solid #ccc' }}>
                <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold' }}>Email:</td>
                <td style={{ padding: '0.75rem', fontSize: '12pt' }}>{customer.email}</td>
              </tr>
            )}
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold' }}>Phone:</td>
              <td style={{ padding: '0.75rem', fontSize: '12pt' }}>{customer.phone}</td>
            </tr>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '0.75rem', fontSize: '12pt', fontWeight: 'bold' }}>VIP Status:</td>
              <td style={{ padding: '0.75rem', fontSize: '12pt' }}>
                {customer.is_vip ? (
                  <strong>Yes - {customer.discount_rate}% discount</strong>
                ) : (
                  'No'
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div style={{ marginTop: '3rem', textAlign: 'center', fontSize: '10pt', color: '#666' }}>
        <p>Customer Profile Report</p>
        <p>Generated on {new Date().toLocaleDateString()}</p>
      </div>

      <div style={{ marginTop: '2rem', textAlign: 'center' }} className="no-print">
        <button
          onClick={closePrintView}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
        >
          Close Print View
        </button>
      </div>
    </div>
  )

  return (
    <>
      {printingCustomer && <PrintCustomerView customer={printingCustomer} />}
      <main style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }} className={printingCustomer ? 'no-print' : ''}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Manage Customers</h1>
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
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Create New Customer</h2>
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
              placeholder="Fiscal ID (9-12 chars, alphanumeric)"
              value={formData.fiscal_id}
              onChange={(e) => setFormData({ ...formData, fiscal_id: e.target.value.toUpperCase() })}
              required
              maxLength={12}
              style={inputStyle}
            />
            <input
              type="text"
              placeholder="Bank ID (IBAN format, optional)"
              value={formData.bank_id}
              onChange={(e) => setFormData({ ...formData, bank_id: e.target.value.toUpperCase() })}
              maxLength={34}
              style={inputStyle}
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              style={inputStyle}
            />
            <input
              type="text"
              placeholder="Phone"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              required
              maxLength={12}
              style={inputStyle}
            />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFormData({ ...formData, image: e.target.files?.[0] || null })}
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

      {editingCustomer && (
        <div style={formStyle}>
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Edit Customer (ID: {editingCustomer.id})</h2>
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
            <div style={{ ...inputStyle, backgroundColor: '#f0f0f0', padding: '0.75rem' }}>
              <strong>Fiscal ID:</strong> {editingCustomer.fiscal_id} (cannot be changed)
            </div>
            <input
              type="text"
              placeholder="Bank ID (IBAN format, optional)"
              value={formData.bank_id}
              onChange={(e) => setFormData({ ...formData, bank_id: e.target.value.toUpperCase() })}
              maxLength={34}
              style={inputStyle}
            />
            <input
              type="email"
              placeholder="Email (optional)"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              style={inputStyle}
            />
            <input
              type="text"
              placeholder="Phone"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              required
              maxLength={12}
              style={inputStyle}
            />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFormData({ ...formData, image: e.target.files?.[0] || null })}
              style={inputStyle}
            />
            {editingCustomer.image_url && (
              <div>
                <p>Current image:</p>
                <img src={editingCustomer.image_url} alt="Customer" style={{ maxWidth: '200px', maxHeight: '200px' }} />
              </div>
            )}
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
          {showCreateForm ? 'Hide Create Form' : 'Create Customer'}
        </button>
        <button 
          onClick={fetchCustomers}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
        >
          Refresh
        </button>
      </div>
      
      {loading && <p style={{ color: '#333' }}>Loading customers...</p>}
      
      {!loading && !error && (
        <>
          {customers.length === 0 ? (
            <p style={{ color: '#333' }}>No customers found.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', color: '#333' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f8f9fa' }}>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>ID</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Image</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Name</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Fiscal ID</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Bank ID</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Email</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Phone</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>VIP</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer) => (
                    <tr key={customer.id} style={{ borderBottom: '1px solid #ddd' }}>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{customer.id}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>
                        {customer.image_url ? (
                          <img src={customer.image_url} alt={customer.name} style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px' }} />
                        ) : (
                          '-'
                        )}
                      </td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{customer.name}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{customer.fiscal_id}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{customer.bank_id || '-'}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{customer.email || '-'}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{customer.phone}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>
                        {customer.is_vip ? (
                          <span style={{ color: '#28a745', fontWeight: 'bold' }}>
                            ✓ VIP ({customer.discount_rate}%)
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                          <button
                            onClick={() => startEdit(customer)}
                            style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                          >
                            Edit
                          </button>
                          {customer.is_vip ? (
                            <button
                              onClick={() => handleRemoveVIP(customer.id)}
                              style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                            >
                              Remove VIP
                            </button>
                          ) : (
                            <button
                              onClick={() => handleMakeVIP(customer.id)}
                              style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                            >
                              Make VIP
                            </button>
                          )}
                          <button
                            onClick={() => handlePrintCustomer(customer)}
                            style={{ ...buttonStyle, backgroundColor: '#17a2b8', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                          >
                            Print
                          </button>
                          <button
                            onClick={() => handleDelete(customer.id)}
                            style={{ ...buttonStyle, backgroundColor: '#dc3545', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                          >
                            Delete
                          </button>
                        </div>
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
    </>
  )
}



