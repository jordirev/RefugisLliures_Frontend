import { getAuth } from 'firebase/auth';

export async function isUserAdmin(): Promise<boolean> {
  try {
    const token = await getAuth().currentUser?.getIdTokenResult();
    return token?.claims.role === 'admin';
  } catch (error) {
    console.error('Error checking admin status:', error);
    return false;
  }
}
