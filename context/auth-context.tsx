'use client'

import { useState, useEffect, createContext, useContext, ReactNode } from 'react'
import { auth, db } from '@/lib/firebase'
import { onAuthStateChanged, User, reload, signOut } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { Profile } from '@/types/profile'
import { getDefaultAvatarUrl } from '@/lib/assets'
import { useRouter, usePathname } from 'next/navigation'

export type UserRole = 'root' | 'admin'

interface AuthContextType {
  user: User | null
  profile: Profile | null
  role: UserRole | null
  loading: boolean
  error: string | null
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [role, setRole] = useState<UserRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const router = useRouter()
  const pathname = usePathname()

  const logout = async () => {
    setIsLoggingOut(true)
    await signOut(auth)
    router.push('/login')
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        const isPublicRoute = ['/login', '/verify', '/forgot-password', '/reset-password'].includes(pathname)

        if (firebaseUser) {
          // Fresh Firebase Auth state
          try { await reload(firebaseUser) } catch { /* non-fatal */ }

          // Admin/root profiles live in the 'admins' collection
          const profileDocRef = doc(db, 'admins', firebaseUser.uid)
          const profileDocSnap = await getDoc(profileDocRef)

          const defaultAvatar = (firebaseUser.photoURL || '').trim() || getDefaultAvatarUrl()

          const defaults: Profile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            fullName: firebaseUser.displayName || '',
            phone: '',
            role: 'admin',
            status: 'active',
            avatar: defaultAvatar,
            photoURL: defaultAvatar,
            createdAt: new Date().toISOString(),
            emailVerified: firebaseUser.emailVerified || false,
          }

          let userProfile: Profile
          if (profileDocSnap.exists()) {
            const data = profileDocSnap.data()
            const dataAvatar = typeof data.avatar === 'string' ? data.avatar.trim() : ''
            const dataPhotoURL = typeof data.photoURL === 'string' ? data.photoURL.trim() : ''
            const enforcedAvatar = dataAvatar || dataPhotoURL || defaultAvatar
            userProfile = {
              ...defaults,
              ...data,
              status: 'active',
              avatar: enforcedAvatar,
              photoURL: enforcedAvatar,
            }
            await setDoc(profileDocRef, userProfile, { merge: true })
          } else {
            userProfile = defaults
            await setDoc(profileDocRef, userProfile)
          }

          // Check Verification Status
          const isVerified = userProfile.emailVerified === true || firebaseUser.emailVerified;

          if (!isVerified) {
            if (!isPublicRoute) {
              router.push('/verify')
            }
            // Do not return here so profile/user state is still set for the verify page
          }

          setProfile(userProfile)
          setRole(userProfile.role)
          setUser(firebaseUser)
        } else {
          if (!isPublicRoute && !isLoggingOut) {
            router.push('/login')
          }
          setIsLoggingOut(false)
          setUser(null)
          setProfile(null)
          setRole(null)
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch user profile')
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [pathname, router, isLoggingOut])

  return (
    <AuthContext.Provider value={{ user, profile, role, loading, error, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
