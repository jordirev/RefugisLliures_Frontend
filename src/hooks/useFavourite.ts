import { useCallback, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useAddFavouriteRefuge, useRemoveFavouriteRefuge } from './useUsersQuery';

export type DeliverFavourite = (on: boolean, send: () => Promise<unknown>) => Promise<unknown>;
const directly: DeliverFavourite = (_on, send) => send();

export default function useFavourite(refugeId?: string, deliver: DeliverFavourite = directly) {
  const { firebaseUser, favouriteRefugeIds, setFavouriteRefugeIds } = useAuth();
  const [isProcessing, setIsProcessing] = useState(false);
  
  const addFavouriteMutation = useAddFavouriteRefuge();
  const removeFavouriteMutation = useRemoveFavouriteRefuge();

  const [optimisticFavourite, setOptimisticFavourite] = useState<boolean | null>(null);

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
    
    setOptimisticFavourite(!currentlyFavourite);

    try {
      if (currentlyFavourite) {
        console.log('[useFavourite] Removing refuge from favourites:', refugeId);
        await deliver(false, () => removeFavouriteMutation.mutateAsync({ uid: firebaseUser.uid, refugeId }));
        
        setFavouriteRefugeIds((ids) => ids.filter((id) => id !== refugeId));
      } else {
        console.log('[useFavourite] Adding refuge to favourites:', refugeId);
        await deliver(true, () => addFavouriteMutation.mutateAsync({ uid: firebaseUser.uid, refugeId }));
        
        setFavouriteRefugeIds((ids) => (ids.includes(refugeId) ? ids : [...ids, refugeId]));
      }
      
      setOptimisticFavourite(null);
    } catch (err) {
      setOptimisticFavourite(null);
      console.error('Error toggling favourite via hook:', err);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [refugeId, favouriteRefugeIds, firebaseUser, addFavouriteMutation, removeFavouriteMutation, deliver, isProcessing, setFavouriteRefugeIds]);
  
  return { isFavourite, toggleFavourite, isProcessing };
}
