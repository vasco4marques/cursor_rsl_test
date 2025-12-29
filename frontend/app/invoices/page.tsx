'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface InvoiceLine {
  id?: number
  order: number
  product_id: number
  product_name?: string
  quantity: number
  product_vat?: number | string
  product_price?: number | string
  value?: number | string
  value_with_vat?: number | string
}

interface Invoice {
  id: number
  customer_id: number
  customer_name: string
  customer_fiscal_id: string
  creation_date: string
  approval_date: string | null
  date_issue: string | null
  paid_date: string | null
  status: string
  value: number | string
  value_with_vat: number | string
  invoice_lines: InvoiceLine[]
}

interface Customer {
  id: number
  name: string
  fiscal_id: string
}

interface Product {
  id: number
  name: string
  value: number | string
  vat_value: number | string
}

interface InvoiceFormData {
  customer_id: number | null
  customer_data: {
    name: string
    fiscal_id: string
    bank_id: string
    email: string
    phone: string
  } | null
  creation_date: string
  status: string
  invoice_lines: InvoiceLine[]
}

export default function InvoicesPage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null)
  const [showCreateCustomer, setShowCreateCustomer] = useState(false)
  const [showPendingOnly, setShowPendingOnly] = useState(false)
  const [printingInvoice, setPrintingInvoice] = useState<Invoice | null>(null)
  const [selectedInvoices, setSelectedInvoices] = useState<number[]>([])
  
  const [formData, setFormData] = useState<InvoiceFormData>({
    customer_id: null,
    customer_data: null,
    creation_date: new Date().toISOString().split('T')[0],
    status: 'PEND',
    invoice_lines: []
  })

  useEffect(() => {
    checkAuth()
  }, [])

  useEffect(() => {
    if (currentUser) {
      fetchInvoices()
      fetchCustomers()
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

  const fetchInvoices = async () => {
    try {
      setLoading(true)
      const url = showPendingOnly && (currentUser.user_role === 'Manager' || currentUser.user_role === 'Admin')
        ? 'http://localhost:8000/api/invoices/pending_approval/'
        : 'http://localhost:8000/api/invoices/'
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch invoices')
      }
      const data = await response.json()
      setInvoices(data.results || data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setInvoices([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (currentUser) {
      fetchInvoices()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPendingOnly])

  const fetchCustomers = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/customers/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (response.ok) {
        const data = await response.json()
        setCustomers(data.results || data)
      }
    } catch (err) {
      // Ignore errors
    }
  }

  const fetchProducts = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/products/', {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (response.ok) {
        const data = await response.json()
        setProducts(data.results || data)
      }
    } catch (err) {
      // Ignore errors
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.customer_id && !formData.customer_data) {
      setError('Please select a customer or create a new one')
      return
    }
    
    if (formData.invoice_lines.length === 0) {
      setError('Please add at least one invoice line')
      return
    }

    try {
      const payload: any = {
        creation_date: formData.creation_date,
        status: formData.status,
        invoice_lines: formData.invoice_lines.map(line => ({
          order: line.order,
          product_id: line.product_id,
          quantity: line.quantity
        }))
      }

      if (formData.customer_id) {
        payload.customer_id = formData.customer_id
      } else if (formData.customer_data) {
        payload.customer_data = formData.customer_data
      }

      const response = await fetch('http://localhost:8000/api/invoices/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(payload),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to create invoice')
      }
      
      setShowCreateForm(false)
      setShowCreateCustomer(false)
      setFormData({
        customer_id: null,
        customer_data: null,
        creation_date: new Date().toISOString().split('T')[0],
        status: 'PEND',
        invoice_lines: []
      })
      fetchInvoices()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleDelete = async (invoiceId: number) => {
    if (!confirm('Are you sure you want to delete this invoice? Only pending invoices can be deleted.')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/invoices/${invoiceId}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to delete invoice')
      }
      
      fetchInvoices()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleApprove = async (invoiceId: number) => {
    if (!confirm('Approve this invoice?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/invoices/${invoiceId}/approve/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to approve invoice')
      }
      
      fetchInvoices()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleReject = async (invoiceId: number) => {
    if (!confirm('Reject this invoice?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/invoices/${invoiceId}/reject/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to reject invoice')
      }
      
      fetchInvoices()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleIssue = async (invoiceId: number) => {
    if (!confirm('Issue this invoice?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/invoices/${invoiceId}/issue/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to issue invoice')
      }
      
      fetchInvoices()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleRegisterPayment = async (invoiceId: number) => {
    if (!confirm('Register payment for this invoice?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/invoices/${invoiceId}/register_payment/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to register payment')
      }
      
      fetchInvoices()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const addInvoiceLine = () => {
    const newOrder = formData.invoice_lines.length > 0 
      ? Math.max(...formData.invoice_lines.map(l => l.order)) + 1 
      : 1
    setFormData({
      ...formData,
      invoice_lines: [
        ...formData.invoice_lines,
        { order: newOrder, product_id: 0, quantity: 1 }
      ]
    })
  }

  const removeInvoiceLine = (index: number) => {
    setFormData({
      ...formData,
      invoice_lines: formData.invoice_lines.filter((_, i) => i !== index)
    })
  }

  const updateInvoiceLine = (index: number, field: string, value: any) => {
    const newLines = [...formData.invoice_lines]
    newLines[index] = { ...newLines[index], [field]: value }
    setFormData({ ...formData, invoice_lines: newLines })
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setShowCreateCustomer(false)
    setFormData({
      customer_id: null,
      customer_data: null,
      creation_date: new Date().toISOString().split('T')[0],
      status: 'PEND',
      invoice_lines: []
    })
  }

  const handlePrintInvoice = async (invoice: Invoice) => {
    try {
      // Validate precondition on backend
      const response = await fetch(`http://localhost:8000/api/invoices/${invoice.id}/print/`, {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to prepare invoice for printing')
      }
      
      const invoiceData = await response.json()
      setPrintingInvoice(invoiceData)
      setTimeout(() => {
        window.print()
      }, 100)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const closePrintView = () => {
    setPrintingInvoice(null)
  }

  const handleToggleInvoiceSelection = (invoiceId: number) => {
    setSelectedInvoices(prev => 
      prev.includes(invoiceId) 
        ? prev.filter(id => id !== invoiceId)
        : [...prev, invoiceId]
    )
  }

  const handleSelectAll = () => {
    if (selectedInvoices.length === invoices.length) {
      setSelectedInvoices([])
    } else {
      setSelectedInvoices(invoices.map(inv => inv.id))
    }
  }

  const handleExportInvoices = async () => {
    if (selectedInvoices.length === 0) {
      setError('Please select at least one invoice to export')
      return
    }

    try {
      const response = await fetch('http://localhost:8000/api/invoices/export/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify({ invoice_ids: selectedInvoices }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to export invoices')
      }

      // Download the file
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `invoices_export_${new Date().toISOString().split('T')[0]}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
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
    <>
      {printingInvoice && (
        <div style={{
          padding: '2rem',
          maxWidth: '800px',
          margin: '0 auto',
          backgroundColor: '#fff',
          color: '#000'
        }} className="print-view">
          <div style={{ textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid #000', paddingBottom: '1rem' }}>
            <h1 style={{ margin: 0, fontSize: '24pt' }}>INVOICE</h1>
            <p style={{ margin: '0.5rem 0', fontSize: '12pt' }}>Invoice #{printingInvoice.id}</p>
          </div>
          
          <div style={{ marginBottom: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <div>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '14pt' }}>Bill To:</h3>
                <p style={{ margin: 0, fontSize: '11pt' }}><strong>{printingInvoice.customer_name}</strong></p>
                <p style={{ margin: 0, fontSize: '11pt' }}>Fiscal ID: {printingInvoice.customer_fiscal_id}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ margin: '0.25rem 0', fontSize: '11pt' }}><strong>Date:</strong> {printingInvoice.creation_date}</p>
                {printingInvoice.date_issue && (
                  <p style={{ margin: '0.25rem 0', fontSize: '11pt' }}><strong>Issue Date:</strong> {printingInvoice.date_issue}</p>
                )}
                {printingInvoice.paid_date && (
                  <p style={{ margin: '0.25rem 0', fontSize: '11pt' }}><strong>Paid Date:</strong> {printingInvoice.paid_date}</p>
                )}
                <p style={{ margin: '0.25rem 0', fontSize: '11pt' }}><strong>Status:</strong> {printingInvoice.status}</p>
              </div>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '2rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #000' }}>
                <th style={{ padding: '0.5rem', textAlign: 'left', fontSize: '11pt', borderBottom: '1px solid #000' }}>#</th>
                <th style={{ padding: '0.5rem', textAlign: 'left', fontSize: '11pt', borderBottom: '1px solid #000' }}>Product</th>
                <th style={{ padding: '0.5rem', textAlign: 'right', fontSize: '11pt', borderBottom: '1px solid #000' }}>Qty</th>
                <th style={{ padding: '0.5rem', textAlign: 'right', fontSize: '11pt', borderBottom: '1px solid #000' }}>Price</th>
                <th style={{ padding: '0.5rem', textAlign: 'right', fontSize: '11pt', borderBottom: '1px solid #000' }}>VAT</th>
                <th style={{ padding: '0.5rem', textAlign: 'right', fontSize: '11pt', borderBottom: '1px solid #000' }}>Total</th>
                <th style={{ padding: '0.5rem', textAlign: 'right', fontSize: '11pt', borderBottom: '1px solid #000' }}>Total w/ VAT</th>
              </tr>
            </thead>
            <tbody>
              {printingInvoice.invoice_lines.map((line: InvoiceLine, idx: number) => (
                <tr key={line.id || idx} style={{ borderBottom: '1px solid #ccc' }}>
                  <td style={{ padding: '0.5rem', fontSize: '10pt' }}>{line.order}</td>
                  <td style={{ padding: '0.5rem', fontSize: '10pt' }}>{line.product_name}</td>
                  <td style={{ padding: '0.5rem', textAlign: 'right', fontSize: '10pt' }}>{line.quantity}</td>
                  <td style={{ padding: '0.5rem', textAlign: 'right', fontSize: '10pt' }}>€{Number(line.product_price).toFixed(2)}</td>
                  <td style={{ padding: '0.5rem', textAlign: 'right', fontSize: '10pt' }}>{Number(line.product_vat).toFixed(1)}%</td>
                  <td style={{ padding: '0.5rem', textAlign: 'right', fontSize: '10pt' }}>€{Number(line.value).toFixed(2)}</td>
                  <td style={{ padding: '0.5rem', textAlign: 'right', fontSize: '10pt', fontWeight: 'bold' }}>€{Number(line.value_with_vat).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ textAlign: 'right', marginTop: '2rem', borderTop: '2px solid #000', paddingTop: '1rem' }}>
            <div style={{ marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '12pt', fontWeight: 'bold' }}>Subtotal: </span>
              <span style={{ fontSize: '12pt' }}>€{Number(printingInvoice.value).toFixed(2)}</span>
            </div>
            <div>
              <span style={{ fontSize: '14pt', fontWeight: 'bold' }}>Total (with VAT): </span>
              <span style={{ fontSize: '14pt', fontWeight: 'bold' }}>€{Number(printingInvoice.value_with_vat).toFixed(2)}</span>
            </div>
          </div>

          <div style={{ marginTop: '3rem', textAlign: 'center', fontSize: '10pt', color: '#666' }}>
            <p>Thank you for your business!</p>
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
      )}
      <main style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }} className={printingInvoice ? 'no-print' : ''}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Manage Invoices</h1>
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
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Create New Invoice</h2>
          <form onSubmit={handleCreate}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', marginBottom: '0.5rem', color: '#333', fontWeight: '500' }}>
                Customer
              </label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
                <select
                  value={formData.customer_id || ''}
                  onChange={(e) => {
                    const customerId = e.target.value ? parseInt(e.target.value) : null
                    setFormData({ ...formData, customer_id: customerId, customer_data: null })
                    setShowCreateCustomer(false)
                  }}
                  disabled={showCreateCustomer}
                  style={{ ...inputStyle, flex: 1, backgroundColor: showCreateCustomer ? '#f0f0f0' : '#fff' }}
                >
                  <option value="">Select Customer</option>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} ({customer.fiscal_id})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateCustomer(!showCreateCustomer)
                    if (!showCreateCustomer) {
                      setFormData({ ...formData, customer_id: null, customer_data: { name: '', fiscal_id: '', bank_id: '', email: '', phone: '' } })
                    }
                  }}
                  style={{ ...buttonStyle, backgroundColor: showCreateCustomer ? '#6c757d' : '#17a2b8', color: 'white' }}
                >
                  {showCreateCustomer ? 'Cancel' : 'New Customer'}
                </button>
              </div>
              
              {showCreateCustomer && formData.customer_data && (
                <div style={{ border: '1px solid #ddd', padding: '1rem', borderRadius: '4px', backgroundColor: '#fff' }}>
                  <h3 style={{ marginTop: 0, color: '#333' }}>Create Customer</h3>
                  <input
                    type="text"
                    placeholder="Name *"
                    value={formData.customer_data.name}
                    onChange={(e) => setFormData({
                      ...formData,
                      customer_data: { ...formData.customer_data!, name: e.target.value }
                    })}
                    required
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="Fiscal ID *"
                    value={formData.customer_data.fiscal_id}
                    onChange={(e) => setFormData({
                      ...formData,
                      customer_data: { ...formData.customer_data!, fiscal_id: e.target.value.toUpperCase() }
                    })}
                    required
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="Bank ID (optional)"
                    value={formData.customer_data.bank_id}
                    onChange={(e) => setFormData({
                      ...formData,
                      customer_data: { ...formData.customer_data!, bank_id: e.target.value.toUpperCase() }
                    })}
                    style={inputStyle}
                  />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={formData.customer_data.email}
                    onChange={(e) => setFormData({
                      ...formData,
                      customer_data: { ...formData.customer_data!, email: e.target.value }
                    })}
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    placeholder="Phone *"
                    value={formData.customer_data.phone}
                    onChange={(e) => setFormData({
                      ...formData,
                      customer_data: { ...formData.customer_data!, phone: e.target.value }
                    })}
                    required
                    style={inputStyle}
                  />
                </div>
              )}
            </div>

            <input
              type="date"
              value={formData.creation_date}
              onChange={(e) => setFormData({ ...formData, creation_date: e.target.value })}
              required
              style={inputStyle}
            />

            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="PEND">Pending</option>
              <option value="Approved">Approved</option>
              <option value="REJ">Rejected</option>
              <option value="Issued">Issued</option>
              <option value="Paid">Paid</option>
              <option value="Deleted">Deleted</option>
            </select>

            <div style={{ marginTop: '1.5rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <h3 style={{ margin: 0, color: '#333' }}>Invoice Lines</h3>
                <button
                  type="button"
                  onClick={addInvoiceLine}
                  style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white' }}
                >
                  Add Line
                </button>
              </div>
              
              {formData.invoice_lines.map((line, index) => {
                const product = products.find(p => p.id === line.product_id)
                return (
                  <div key={index} style={{ border: '1px solid #ddd', padding: '1rem', borderRadius: '4px', marginBottom: '0.5rem', backgroundColor: '#fff' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0.5rem', alignItems: 'end' }}>
                      <div>
                        <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.9rem', color: '#333' }}>Product</label>
                        <select
                          value={line.product_id || ''}
                          onChange={(e) => updateInvoiceLine(index, 'product_id', parseInt(e.target.value))}
                          required
                          style={{ ...inputStyle, marginBottom: 0, backgroundColor: '#fff', color: '#333' }}
                        >
                          <option value="">Select Product</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} (€{Number(p.value).toFixed(2)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.9rem', color: '#333' }}>Quantity</label>
                        <input
                          type="number"
                          min="1"
                          value={line.quantity || 1}
                          onChange={(e) => updateInvoiceLine(index, 'quantity', parseInt(e.target.value) || 1)}
                          required
                          style={{ ...inputStyle, marginBottom: 0 }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', marginBottom: '0.25rem', fontSize: '0.9rem', color: '#333' }}>Order</label>
                        <input
                          type="number"
                          min="1"
                          value={line.order}
                          onChange={(e) => updateInvoiceLine(index, 'order', parseInt(e.target.value) || 1)}
                          required
                          style={{ ...inputStyle, marginBottom: 0 }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeInvoiceLine(index)}
                        style={{ ...buttonStyle, backgroundColor: '#dc3545', color: 'white', marginBottom: 0 }}
                      >
                        Remove
                      </button>
                    </div>
                    {product && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.9rem', color: '#666' }}>
                        Price: €{Number(product.value).toFixed(2)} | VAT: {Number(product.vat_value).toFixed(1)}% | 
                        Line Total: €{(Number(product.value) * line.quantity).toFixed(2)} | 
                        With VAT: €{(Number(product.value) * line.quantity * (1 + Number(product.vat_value) / 100)).toFixed(2)}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div>
              <button 
                type="submit"
                style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white' }}
              >
                Create Invoice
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

      <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button 
          onClick={() => setShowCreateForm(!showCreateForm)}
          style={{ ...buttonStyle, backgroundColor: '#0070f3', color: 'white' }}
        >
          {showCreateForm ? 'Hide Create Form' : 'Create Invoice'}
        </button>
        {(currentUser.user_role === 'Manager' || currentUser.user_role === 'Admin') && (
          <button 
            onClick={() => setShowPendingOnly(!showPendingOnly)}
            style={{ ...buttonStyle, backgroundColor: showPendingOnly ? '#28a745' : '#6c757d', color: 'white' }}
          >
            {showPendingOnly ? 'Show All' : 'Show Pending Only'}
          </button>
        )}
        {invoices.length > 0 && (
          <>
            <button 
              onClick={handleSelectAll}
              style={{ ...buttonStyle, backgroundColor: '#6f42c1', color: 'white' }}
            >
              {selectedInvoices.length === invoices.length ? 'Deselect All' : 'Select All'}
            </button>
            <button 
              onClick={handleExportInvoices}
              disabled={selectedInvoices.length === 0}
              style={{ 
                ...buttonStyle, 
                backgroundColor: selectedInvoices.length === 0 ? '#ccc' : '#28a745', 
                color: 'white',
                cursor: selectedInvoices.length === 0 ? 'not-allowed' : 'pointer'
              }}
            >
              Export Selected ({selectedInvoices.length})
            </button>
          </>
        )}
        <button 
          onClick={fetchInvoices}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
        >
          Refresh
        </button>
      </div>
      
      {loading && <p style={{ color: '#333' }}>Loading invoices...</p>}
      
      {!loading && !error && (
        <>
          {invoices.length === 0 ? (
            <p style={{ color: '#333' }}>No invoices found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {invoices.map((invoice) => (
                <div key={invoice.id} style={{ 
                  border: selectedInvoices.includes(invoice.id) ? '2px solid #28a745' : '1px solid #ddd', 
                  borderRadius: '8px', 
                  padding: '1.5rem', 
                  backgroundColor: selectedInvoices.includes(invoice.id) ? '#f0fff4' : '#f9f9f9'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'start', gap: '1rem', flex: 1 }}>
                      <input
                        type="checkbox"
                        checked={selectedInvoices.includes(invoice.id)}
                        onChange={() => handleToggleInvoiceSelection(invoice.id)}
                        style={{ marginTop: '0.25rem', cursor: 'pointer', width: '18px', height: '18px' }}
                      />
                      <div style={{ flex: 1 }}>
                        <h3 style={{ margin: 0, color: '#333' }}>Invoice #{invoice.id}</h3>
                        <p style={{ margin: '0.25rem 0', color: '#666' }}>
                          Customer: {invoice.customer_name} ({invoice.customer_fiscal_id})
                        </p>
                        <p style={{ margin: '0.25rem 0', color: '#666' }}>
                          Created: {invoice.creation_date} | Status: <strong>{invoice.status}</strong>
                        </p>
                        {invoice.approval_date && (
                          <p style={{ margin: '0.25rem 0', color: '#666', fontSize: '0.9rem' }}>
                            Approved: {invoice.approval_date}
                          </p>
                        )}
                        {invoice.date_issue && (
                          <p style={{ margin: '0.25rem 0', color: '#666', fontSize: '0.9rem' }}>
                            Issued: {invoice.date_issue}
                          </p>
                        )}
                        {invoice.paid_date && (
                          <p style={{ margin: '0.25rem 0', color: '#666', fontSize: '0.9rem' }}>
                            Paid: {invoice.paid_date}
                          </p>
                        )}
                        <p style={{ margin: '0.25rem 0', color: '#333', fontWeight: 'bold' }}>
                          Total: €{Number(invoice.value).toFixed(2)} | With VAT: €{Number(invoice.value_with_vat).toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {/* Manager/Admin actions for Pending invoices */}
                      {(currentUser.user_role === 'Manager' || currentUser.user_role === 'Admin') && invoice.status === 'PEND' && (
                        <>
                          <button
                            onClick={() => handleApprove(invoice.id)}
                            style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white', marginBottom: 0 }}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(invoice.id)}
                            style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: 0 }}
                          >
                            Reject
                          </button>
                        </>
                      )}
                      
                      {/* Operator+ actions for Approved invoices */}
                      {invoice.status === 'Approved' && (
                        <button
                          onClick={() => handleIssue(invoice.id)}
                          style={{ ...buttonStyle, backgroundColor: '#007bff', color: 'white', marginBottom: 0 }}
                        >
                          Issue Invoice
                        </button>
                      )}
                      
                      {/* Operator+ actions for Issued invoices */}
                      {invoice.status === 'Issued' && (
                        <button
                          onClick={() => handleRegisterPayment(invoice.id)}
                          style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white', marginBottom: 0 }}
                        >
                          Register Payment
                        </button>
                      )}
                      
                      {/* Print button for Approved, Issued, or Paid invoices */}
                      {['Approved', 'Issued', 'Paid'].includes(invoice.status) && (
                        <button
                          onClick={() => handlePrintInvoice(invoice)}
                          style={{ ...buttonStyle, backgroundColor: '#17a2b8', color: 'white', marginBottom: 0 }}
                        >
                          Print
                        </button>
                      )}
                      
                      {/* Delete only for Pending invoices */}
                      {invoice.status === 'PEND' && (
                        <button
                          onClick={() => handleDelete(invoice.id)}
                          style={{ ...buttonStyle, backgroundColor: '#dc3545', color: 'white', marginBottom: 0 }}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {invoice.invoice_lines.length > 0 && (
                    <div>
                      <h4 style={{ color: '#333', marginBottom: '0.5rem' }}>Invoice Lines:</h4>
                      <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff' }}>
                        <thead>
                          <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f8f9fa' }}>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>Order</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>Product</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>Quantity</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>Price</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>VAT</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>Total</th>
                            <th style={{ padding: '0.5rem', textAlign: 'left', color: '#333' }}>Total w/ VAT</th>
                          </tr>
                        </thead>
                        <tbody>
                          {invoice.invoice_lines.map((line) => (
                            <tr key={line.id} style={{ borderBottom: '1px solid #ddd' }}>
                              <td style={{ padding: '0.5rem', color: '#333' }}>{line.order}</td>
                              <td style={{ padding: '0.5rem', color: '#333' }}>{line.product_name}</td>
                              <td style={{ padding: '0.5rem', color: '#333' }}>{line.quantity}</td>
                              <td style={{ padding: '0.5rem', color: '#333' }}>€{Number(line.product_price).toFixed(2)}</td>
                              <td style={{ padding: '0.5rem', color: '#333' }}>{Number(line.product_vat).toFixed(1)}%</td>
                              <td style={{ padding: '0.5rem', color: '#333' }}>€{Number(line.value).toFixed(2)}</td>
                              <td style={{ padding: '0.5rem', color: '#333', fontWeight: 'bold' }}>€{Number(line.value_with_vat).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
    </>
  )
}

