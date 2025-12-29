'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function Home() {
  const router = useRouter()

  useEffect(() => {
    // Check if user is logged in
    const sessionToken = localStorage.getItem('session_token')
    const user = localStorage.getItem('user')

    if (sessionToken && user) {
      // User is logged in, redirect to main screen
      router.push('/main')
    } else {
      // User is not logged in, redirect to login
      router.push('/login')
    }
  }, [router])

  return (
    <main style={{ padding: '2rem', textAlign: 'center', color: '#333' }}>
      <p>Redirecting...</p>
    </main>
  )
}
