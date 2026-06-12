import { initializeApp, getApps, cert, type ServiceAccount } from 'firebase-admin/app'
import { getMessaging } from 'firebase-admin/messaging'

/**
 * Firebase Admin SDK — runs server-side only (API routes).
 *
 * Requires the following environment variables in .env.local:
 *   FIREBASE_ADMIN_PROJECT_ID
 *   FIREBASE_ADMIN_CLIENT_EMAIL
 *   FIREBASE_ADMIN_PRIVATE_KEY   (the full PEM string, with \n)
 */

function getAdminApp() {
    if (getApps().length > 0) return getApps()[0]

    const serviceAccount: ServiceAccount = {
        projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
        clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
        // .env files escape newlines as literal "\n" — convert them back
        privateKey: process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    }

    return initializeApp({ credential: cert(serviceAccount) })
}

const adminApp = getAdminApp()
export const adminMessaging = getMessaging(adminApp)
