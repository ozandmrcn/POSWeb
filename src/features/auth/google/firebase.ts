/*
 * The Google step only: a popup through Firebase that yields an ID token.
 * The SDK is a lazy chunk, keeps nothing on disk (in-memory persistence) and
 * is signed out right away; our own cookie session is the only session.
 */
export interface FirebaseSettings {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

/** Public web settings; null until all of them are configured. */
export function firebaseSettings(): FirebaseSettings | null {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  return apiKey && authDomain && projectId && appId
    ? { apiKey, authDomain, projectId, appId }
    : null;
}

async function load(settings: FirebaseSettings) {
  const [app, auth] = await Promise.all([
    import("firebase/app"),
    import("firebase/auth"),
  ]);
  const instance = app.getApps()[0]
    ? auth.getAuth(app.getApps()[0])
    : auth.initializeAuth(app.initializeApp(settings), {
        persistence: auth.inMemoryPersistence,
        popupRedirectResolver: auth.browserPopupRedirectResolver,
      });
  return { auth, instance };
}

let loading: ReturnType<typeof load> | null = null;

/*
 * Started as soon as the button shows: a popup opened after a slow import no
 * longer counts as the user's press and is blocked (iOS Safari).
 */
export function prepareGoogle(settings: FirebaseSettings) {
  loading ??= load(settings).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

export async function googleIdToken(
  settings: FirebaseSettings,
): Promise<string> {
  const { auth, instance } = await prepareGoogle(settings);
  const result = await auth.signInWithPopup(
    instance,
    new auth.GoogleAuthProvider(),
  );
  try {
    return await result.user.getIdToken();
  } finally {
    await auth.signOut(instance).catch(() => {});
  }
}
