import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useAddFavouriteRefuge, useRemoveFavouriteRefuge } from './useUsersQuery';

/** Com s'envia el canvi. Per defecte, directament; qui ho crida pot desar-ho si no hi ha connexió. */
export type DeliverFavourite = (on: boolean, send: () => Promise<unknown>) => Promise<unknown>;
const directly: DeliverFavourite = (_on, send) => send();

export default function useFavourite(refugeId?: string, deliver: DeliverFavourite = directly) {
  const { firebaseUser, favouriteRefugeIds, setFavouriteRefugeIds } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  
  const addFavouriteMutation = useAddFavouriteRefuge();
  const removeFavouriteMutation = useRemoveFavouriteRefuge();

  // Local optimistic state
  const [optimisticFavourite, setOptimisticFavourite] = useState<boolean | null>(null);

  // Use optimistic state if available, otherwise use context state
  const isFavourite = optimisticFavourite ?? (refugeId ? favouriteRefugeIds.includes(refugeId) : false);
  
  const toggleFavourite = useCallback(async () => {
    if (!refugeId) {
      console.warn('[useFavourite] Cannot toggle favourite - no refuge ID provided');
      return;
    }
    if (isProcessing) return;
    if (!firebaseUser?.uid) return;
    
    setIsProcessing(true);

    console.log('[useFavourite] Toggling favourite for refuge:', refugeId);
    const currentlyFavourite = favouriteRefugeIds.includes(refugeId);
    
    // Optimistic UI update
    setOptimisticFavourite(!currentlyFavourite);

    try {
      if (currentlyFavourite) {
        console.log('[useFavourite] Removing refuge from favourites:', refugeId);
        await deliver(false, () => removeFavouriteMutation.mutateAsync({ uid: firebaseUser.uid, refugeId }));
        
        // Update context
        setFavouriteRefugeIds((ids) => ids.filter((id) => id !== refugeId));
      } else {
        console.log('[useFavourite] Adding refuge to favourites:', refugeId);
        await deliver(true, () => addFavouriteMutation.mutateAsync({ uid: firebaseUser.uid, refugeId }));
        
        // Sobre la llista del moment: tocar dos cors seguits no en pot perdre cap
        setFavouriteRefugeIds((ids) => (ids.includes(refugeId) ? ids : [...ids, refugeId]));
      }
      
      // Clear optimistic state after successful mutation
      setOptimisticFavourite(null);
    } catch (err) {
      // Revert optimistic update on error
      setOptimisticFavourite(null);
      console.error('Error toggling favourite via hook:', err);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [refugeId, favouriteRefugeIds, firebaseUser, addFavouriteMutation, removeFavouriteMutation, deliver, isProcessing, setFavouriteRefugeIds]);
  
  return { isFavourite, toggleFavourite, isProcessing };
}
