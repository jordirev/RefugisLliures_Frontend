/**
 * Token d'App Check per provar l'API publicada des de Postman, curl o un script.
 *
 * Ús: node getAppCheckToken.js   (llegeix FIREBASE_* del `.env`; docs/integrations/firebase-app-check.md)
 *
 * El token de proves (FIREBASE_APP_CHECK_DEBUG_TOKEN) és secret: qui el té se salta App Check.
 */
require('dotenv').config({ quiet: true });

const { FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_ANDROID_APP_ID, FIREBASE_APP_CHECK_DEBUG_TOKEN } = process.env;

async function main() {
  const missing = Object.entries({ FIREBASE_API_KEY, FIREBASE_PROJECT_ID, FIREBASE_ANDROID_APP_ID, FIREBASE_APP_CHECK_DEBUG_TOKEN })
    .filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw new Error(`Falten al .env: ${missing.join(', ')}`);

  const app = `projects/${FIREBASE_PROJECT_ID}/apps/${FIREBASE_ANDROID_APP_ID}`;
  const response = await fetch(`https://firebaseappcheck.googleapis.com/v1/${app}:exchangeDebugToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': FIREBASE_API_KEY },
    body: JSON.stringify({ debugToken: FIREBASE_APP_CHECK_DEBUG_TOKEN }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? `HTTP ${response.status}`);
  console.log(`X-Firebase-AppCheck: ${data.token}`);
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
