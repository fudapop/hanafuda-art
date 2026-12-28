/**
 * @fileoverview Lazy Firebase Admin SDK initialization.
 *
 * Uses Application Default Credentials so Cloud Run and local
 * `gcloud auth application-default login` work without a JSON key file.
 * Initialization is deferred until the first Auth, App Check, or Firestore
 * call so unit tests can inject verifiers without contacting Google.
 */

import { applicationDefault, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAppCheck as getAdminAppCheck, type AppCheck } from 'firebase-admin/app-check'
import { getAuth as getAdminAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth'
import { getFirestore as getAdminFirestore, type Firestore } from 'firebase-admin/firestore'
import type { AppCheckClaims } from './types.js'

let app: App | undefined

/**
 * Returns the Firebase Admin app, initializing it once with ADC.
 *
 * @param projectId - Google Cloud / Firebase project id
 * @returns The singleton Admin app
 */
export function getFirebaseApp(projectId = 'new-hanafuda'): App {
  if (app) return app

  const existing = getApps()[0]
  if (existing) {
    app = existing
    return app
  }

  app = initializeApp({
    credential: applicationDefault(),
    projectId,
  })
  return app
}

/**
 * Returns the Firebase Auth admin client.
 *
 * @param projectId - Google Cloud / Firebase project id
 * @returns Auth client bound to the singleton app
 */
export function getAuth(projectId?: string): Auth {
  return getAdminAuth(getFirebaseApp(projectId))
}

/**
 * Returns the Firebase App Check admin client.
 *
 * @param projectId - Google Cloud / Firebase project id
 * @returns App Check client bound to the singleton app
 */
export function getAppCheck(projectId?: string): AppCheck {
  return getAdminAppCheck(getFirebaseApp(projectId))
}

/**
 * Returns the Firestore admin client for the existing Admin app.
 *
 * @param projectId - Google Cloud / Firebase project id
 * @returns Firestore client bound to the singleton app
 */
export function getFirestore(projectId?: string): Firestore {
  return getAdminFirestore(getFirebaseApp(projectId))
}

/**
 * Verifies a Firebase Auth ID token with the Admin SDK.
 *
 * @param token - Raw bearer token
 * @param projectId - Google Cloud / Firebase project id
 * @returns Decoded ID token
 */
export async function verifyIdToken(token: string, projectId?: string): Promise<DecodedIdToken> {
  return getAuth(projectId).verifyIdToken(token)
}

/**
 * Verifies a Firebase App Check token with the Admin SDK.
 *
 * @param token - Raw `X-Firebase-AppCheck` header value
 * @param projectId - Google Cloud / Firebase project id
 * @returns The verified App Check app id
 */
export async function verifyAppCheckToken(
  token: string,
  projectId?: string,
): Promise<AppCheckClaims> {
  const decoded = await getAppCheck(projectId).verifyToken(token)
  return { appId: decoded.appId }
}

/**
 * Clears the cached Admin app. Used by tests.
 */
export function resetFirebaseAppForTests(): void {
  app = undefined
}
