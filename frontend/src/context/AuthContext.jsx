import React, { createContext, useContext, useState } from 'react'
import { authAPI } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => localStorage.getItem('dms_user'))
  const [token, setToken] = useState(() => localStorage.getItem('dms_token'))

  const login = async (username, password) => {
    const res = await authAPI.login(username, password)
    localStorage.setItem('dms_token', res.data.token)
    localStorage.setItem('dms_user', res.data.username)
    setToken(res.data.token)
    setUser(res.data.username)
  }

  const logout = () => {
    localStorage.removeItem('dms_token')
    localStorage.removeItem('dms_user')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
