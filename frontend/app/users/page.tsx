'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface User {
  id: number
  login: string
  email: string
  active: boolean
  user_role: string
  must_change_password: boolean
}

interface UserFormData {
  login: string
  password: string
  email: string
  active: boolean
  user_role: string
}

export default function UsersPage() {
  const router = useRouter()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [generatedPassword, setGeneratedPassword] = useState<{userId: number, password: string} | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterRole, setFilterRole] = useState('')
  const [filterActive, setFilterActive] = useState('')
  
  const [formData, setFormData] = useState<UserFormData>({
    login: '',
    password: '',
    email: '',
    active: true,
    user_role: 'Operator'
  })

  useEffect(() => {
    checkAuth()
  }, [])

  useEffect(() => {
    if (currentUser) {
      fetchUsers()
    }
  }, [currentUser, searchTerm, filterRole, filterActive])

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

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()
      if (searchTerm) params.append('search', searchTerm)
      if (filterRole) params.append('role', filterRole)
      if (filterActive) params.append('active', filterActive)

      const response = await fetch(`http://localhost:8000/api/users/?${params.toString()}`, {
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to fetch users')
      }
      const data = await response.json()
      setUsers(data.results || data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
      setUsers([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const response = await fetch('http://localhost:8000/api/users/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(formData),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to create user')
      }
      
      setShowCreateForm(false)
      setFormData({ login: '', password: '', email: '', active: true, user_role: 'Operator' })
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingUser) return
    
    try {
      const updateData: Partial<UserFormData> = {
        login: formData.login,
        email: formData.email,
        active: formData.active,
        user_role: formData.user_role,
      }
      
      if (formData.password) {
        updateData.password = formData.password
      }
      
      const response = await fetch(`http://localhost:8000/api/users/${editingUser.id}/`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify(updateData),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to update user')
      }
      
      setEditingUser(null)
      setFormData({ login: '', password: '', email: '', active: true, user_role: 'Operator' })
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleDelete = async (userId: number) => {
    if (!confirm('Are you sure you want to delete this user?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/users/${userId}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        throw new Error('Failed to delete user')
      }
      
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleGeneratePassword = async (userId: number) => {
    if (!confirm('Generate a new password for this user? The password will be shown once.')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/users/${userId}/generate_initial_password/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || errorData.message || 'Failed to generate password')
      }
      
      const data = await response.json()
      setGeneratedPassword({ userId, password: data.initial_password })
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleActivate = async (userId: number) => {
    try {
      const response = await fetch(`http://localhost:8000/api/users/${userId}/activate/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to activate user')
      }
      
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleDeactivate = async (userId: number) => {
    if (!confirm('Are you sure you want to deactivate this user?')) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/users/${userId}/deactivate/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${getSessionToken()}`,
        },
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to deactivate user')
      }
      
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const handleChangeRole = async (userId: number, newRole: string) => {
    if (!confirm(`Change user role to ${newRole}?`)) return
    
    try {
      const response = await fetch(`http://localhost:8000/api/users/${userId}/change_role/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getSessionToken()}`,
        },
        body: JSON.stringify({ user_role: newRole }),
      })
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to change role')
      }
      
      fetchUsers()
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    }
  }

  const startEdit = (user: User) => {
    setEditingUser(user)
    setFormData({
      login: user.login,
      password: '',
      email: user.email,
      active: user.active,
      user_role: user.user_role,
    })
  }

  const cancelEdit = () => {
    setEditingUser(null)
    setFormData({ login: '', password: '', email: '', active: true, user_role: 'Operator' })
  }

  const cancelCreate = () => {
    setShowCreateForm(false)
    setFormData({ login: '', password: '', email: '', active: true, user_role: 'Operator' })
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

  return (
    <main style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto', backgroundColor: '#fff', color: '#333' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0, color: '#333' }}>Manage Users (Admin Only)</h1>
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

      {generatedPassword && (
        <div style={{ 
          padding: '1rem', 
          backgroundColor: '#d4edda', 
          border: '1px solid #c3e6cb', 
          borderRadius: '4px', 
          marginBottom: '1rem',
          color: '#155724'
        }}>
          <strong style={{ color: '#155724' }}>Password Generated for User ID {generatedPassword.userId}:</strong><br />
          <code style={{ 
            fontSize: '1.2rem', 
            fontWeight: 'bold', 
            display: 'block', 
            marginTop: '0.5rem',
            padding: '0.5rem',
            backgroundColor: '#fff',
            border: '1px solid #c3e6cb',
            borderRadius: '4px',
            color: '#155724'
          }}>
            {generatedPassword.password}
          </code>
          <small style={{ color: '#155724', display: 'block', marginTop: '0.5rem' }}>User must change password on next login. Please provide this password securely.</small>
          <button 
            onClick={() => setGeneratedPassword(null)}
            style={{ ...buttonStyle, marginTop: '0.5rem', backgroundColor: '#6c757d', color: 'white' }}
          >
            Close
          </button>
        </div>
      )}

      {/* Search and Filter */}
      <div style={{ ...formStyle, padding: '1rem' }}>
        <h3 style={{ marginTop: 0, color: '#333' }}>Search & Filter</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: '#333' }}>Search</label>
            <input
              type="text"
              placeholder="Login or Email"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: '#333' }}>Role</label>
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="">All Roles</option>
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Operator">Operator</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', color: '#333' }}>Active Status</label>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {showCreateForm && (
        <div style={formStyle}>
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Create New User</h2>
          <form onSubmit={handleCreate}>
            <input
              type="text"
              placeholder="Login"
              value={formData.login}
              onChange={(e) => setFormData({ ...formData, login: e.target.value })}
              required
              style={inputStyle}
            />
            <input
              type="password"
              placeholder="Password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
              style={inputStyle}
            />
            <input
              type="email"
              placeholder="Email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              style={inputStyle}
            />
            <select
              value={formData.user_role}
              onChange={(e) => setFormData({ ...formData, user_role: e.target.value })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Operator">Operator</option>
            </select>
            <label style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem', color: '#333' }}>
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                style={{ marginRight: '0.5rem' }}
              />
              Active
            </label>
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

      {editingUser && (
        <div style={formStyle}>
          <h2 style={{ color: '#333', marginBottom: '1rem' }}>Edit User (ID: {editingUser.id})</h2>
          <form onSubmit={handleUpdate}>
            <input
              type="text"
              placeholder="Login"
              value={formData.login}
              onChange={(e) => setFormData({ ...formData, login: e.target.value })}
              required
              style={inputStyle}
            />
            <input
              type="password"
              placeholder="Password (leave empty to keep current)"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              style={inputStyle}
            />
            <input
              type="email"
              placeholder="Email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              required
              style={inputStyle}
            />
            <select
              value={formData.user_role}
              onChange={(e) => setFormData({ ...formData, user_role: e.target.value })}
              required
              style={{ ...inputStyle, backgroundColor: '#fff', color: '#333' }}
            >
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Operator">Operator</option>
            </select>
            <label style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem', color: '#333' }}>
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                style={{ marginRight: '0.5rem' }}
              />
              Active
            </label>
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
          {showCreateForm ? 'Hide Create Form' : 'Create User'}
        </button>
        <button 
          onClick={fetchUsers}
          style={{ ...buttonStyle, backgroundColor: '#6c757d', color: 'white' }}
        >
          Refresh
        </button>
      </div>
      
      {loading && <p style={{ color: '#333' }}>Loading users...</p>}
      
      {!loading && !error && (
        <>
          {users.length === 0 ? (
            <p style={{ color: '#333' }}>No users found.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', color: '#333' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #ddd', backgroundColor: '#f8f9fa' }}>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>ID</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Login</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Email</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Role</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Active</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Must Change Password</th>
                    <th style={{ padding: '0.75rem', textAlign: 'left', color: '#333' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} style={{ borderBottom: '1px solid #ddd' }}>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{user.id}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{user.login}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{user.email}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>{user.user_role}</td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>
                        {user.active ? '✓' : '✗'}
                      </td>
                      <td style={{ padding: '0.75rem', color: '#333' }}>
                        {user.must_change_password ? '⚠️ Yes' : 'No'}
                      </td>
                      <td style={{ padding: '0.75rem' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                          <button
                            onClick={() => startEdit(user)}
                            style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleGeneratePassword(user.id)}
                            style={{ ...buttonStyle, backgroundColor: '#17a2b8', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                          >
                            Reset Password
                          </button>
                          {user.active ? (
                            <button
                              onClick={() => handleDeactivate(user.id)}
                              style={{ ...buttonStyle, backgroundColor: '#ffc107', color: '#000', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              onClick={() => handleActivate(user.id)}
                              style={{ ...buttonStyle, backgroundColor: '#28a745', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem' }}
                            >
                              Activate
                            </button>
                          )}
                          {user.user_role !== 'Admin' && (
                            <select
                              onChange={(e) => handleChangeRole(user.id, e.target.value)}
                              style={{ ...buttonStyle, backgroundColor: '#6f42c1', color: 'white', marginBottom: '0.25rem', fontSize: '0.8rem', padding: '0.4rem 0.8rem', cursor: 'pointer' }}
                              defaultValue=""
                            >
                              <option value="" disabled>Change Role</option>
                              {user.user_role !== 'Admin' && <option value="Admin">Admin</option>}
                              {user.user_role !== 'Manager' && <option value="Manager">Manager</option>}
                              {user.user_role !== 'Operator' && <option value="Operator">Operator</option>}
                            </select>
                          )}
                          <button
                            onClick={() => handleDelete(user.id)}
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
  )
}



