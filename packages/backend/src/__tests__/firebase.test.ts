import { beforeEach, describe, expect, it, vi } from 'vitest'

const initializeApp = vi.fn((options: unknown) => ({ name: 'mock-app', options }))
const getApps = vi.fn(() => [] as unknown[])
const applicationDefault = vi.fn(() => ({ type: 'adc' }))
const verifyIdToken = vi.fn()
const verifyToken = vi.fn()
const firestore = { kind: 'firestore' }

vi.mock('firebase-admin/app', () => ({
  initializeApp,
  getApps,
  applicationDefault,
}))

vi.mock('firebase-admin/auth', () => ({
  getAuth: () => ({ verifyIdToken }),
}))

vi.mock('firebase-admin/app-check', () => ({
  getAppCheck: () => ({ verifyToken }),
}))

vi.mock('firebase-admin/firestore', () => ({
  getFirestore: () => firestore,
}))

describe('Firebase Admin initialization', () => {
  beforeEach(async () => {
    vi.resetModules()
    initializeApp.mockClear()
    getApps.mockReset()
    getApps.mockReturnValue([])
    applicationDefault.mockClear()
    const { resetFirebaseAppForTests } = await import('../firebase.js')
    resetFirebaseAppForTests()
  })

  it('initializes once with Application Default Credentials', async () => {
    const { getFirebaseApp } = await import('../firebase.js')

    const first = getFirebaseApp('new-hanafuda')
    const second = getFirebaseApp('new-hanafuda')

    expect(first).toBe(second)
    expect(applicationDefault).toHaveBeenCalledTimes(1)
    expect(initializeApp).toHaveBeenCalledTimes(1)
    expect(initializeApp).toHaveBeenCalledWith({
      credential: { type: 'adc' },
      projectId: 'new-hanafuda',
    })
  })

  it('returns a Firestore client bound to the same Admin app', async () => {
    const { getFirebaseApp, getFirestore } = await import('../firebase.js')

    getFirebaseApp('new-hanafuda')
    expect(getFirestore('new-hanafuda')).toBe(firestore)
    expect(initializeApp).toHaveBeenCalledTimes(1)
  })
})
