import { getAuth } from 'firebase/auth';

/** Si l'usuari autenticat té rol d'administrador. Només per a la interfície: qui autoritza és el servidor. */
export async function isUserAdmin(): Promise<boolean> {
  try {
    const token = await getAuth().currentUser?.getIdTokenResult();
    return token?.claims.role === 'admin';
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
}
