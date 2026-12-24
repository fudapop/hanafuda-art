import type { DecodedIdToken } from 'firebase-admin/auth'

/** Authenticated Firebase user attached to the Hono context. */
export type AuthUser = {
  uid: string
  email?: string
  emailVerified?: boolean
}

/** Verified App Check token claims attached to the Hono context. */
export type AppCheckClaims = {
  appId: string
}

export type AppEnv = {
  Variables: {
    user?: AuthUser
    appCheck?: AppCheckClaims
  }
}

export type IdTokenVerifier = (token: string) => Promise<DecodedIdToken>

export type AppCheckVerifier = (token: string) => Promise<AppCheckClaims>
