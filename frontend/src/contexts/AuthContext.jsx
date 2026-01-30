import { createContext, useContext, useState, useEffect } from 'react'
import { login as apiLogin, signup as apiSignup, getCurrentUser } from '../api/auth'

const AuthContext = createContext(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  // Load token and user on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('auth_token')
    if (storedToken) {
      getCurrentUser(storedToken)
        .then((userData) => {
          setToken(storedToken)
          setUser(userData)
        })
        .catch((err) => {
          console.error('Failed to load user:', err)
          localStorage.removeItem('auth_token')
        })
        .finally(() => {
          setLoading(false)
        })
    } else {
      setLoading(false)
    }
  }, [])

  const login = async (username, password) => {
    const data = await apiLogin({ username, password })
    localStorage.setItem('auth_token', data.token)
    setToken(data.token)
    setUser(data.user)
    return data
  }

  const signup = async (username, email, password) => {
    const data = await apiSignup({ username, email, password })
    localStorage.setItem('auth_token', data.token)
    setToken(data.token)
    setUser(data.user)
    return data
  }

  const logout = () => {
    localStorage.removeItem('auth_token')
    setToken(null)
    setUser(null)
  }

  const isAuthenticated = !!token && !!user

  const value = {
    user,
    token,
    login,
    signup,
    logout,
    isAuthenticated,
    loading
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
