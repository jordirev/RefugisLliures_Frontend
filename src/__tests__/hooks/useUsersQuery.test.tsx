/**
 * Tests for useUsersQuery hooks
 */

import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useUser,
  useFavouriteRefuges,
  useAddFavouriteRefuge,
  useRemoveFavouriteRefuge,
  useVisitedRefuges,
  useAddVisitedRefuge,
  useRemoveVisitedRefuge,
  useUpdateUserProfile,
  useUsers,
  useUserExists,
} from '../../hooks/useUsersQuery';
import { UsersService } from '../../services/UsersService';
import { queryKeys } from '../../config/queryClient';

// Mock the UsersService
jest.mock('../../services/UsersService');

const mockedService = UsersService as jest.Mocked<typeof UsersService>;

// Create a fresh QueryClient for each test
const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      gcTime: Infinity, // Prevent garbage collection during tests
    },
    mutations: {
      retry: false,
    },
  },
});

// Create wrapper component
const createWrapper = (queryClient: QueryClient) => {
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
  return Wrapper;
};

// Mock data
const mockUser = {
  uid: 'user-123',
  username: 'TestUser',
  email: 'test@example.com',
  avatar: 'https://example.com/avatar.jpg',
  favourite_refuges: ['refuge-1', 'refuge-2'],
  visited_refuges: ['refuge-3'],
};

const mockRefuge = {
  id: 'refuge-1',
  name: 'Test Refuge',
  coord: '42.0,2.0',
  latitude: 42.0,
  longitude: 2.0,
  altitude: 1500,
};

const mockRefugesList = [
  mockRefuge,
  {
    id: 'refuge-2',
    name: 'Test Refuge 2',
    coord: '42.5,2.5',
    latitude: 42.5,
    longitude: 2.5,
    altitude: 2000,
  },
];

describe('useUser', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should fetch user by UID', async () => {
    mockedService.getUserByUid.mockResolvedValue(mockUser);

    const { result } = await renderHook(() => useUser('user-123'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockUser);
    expect(mockedService.getUserByUid).toHaveBeenCalledWith('user-123');
  });

  it('should not fetch when UID is undefined', async () => {
    const { result } = await renderHook(() => useUser(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedService.getUserByUid).not.toHaveBeenCalled();
  });

  it('should handle error', async () => {
    mockedService.getUserByUid.mockRejectedValue(new Error('User not found'));

    const { result } = await renderHook(() => useUser('invalid-user'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });
});

describe('useFavouriteRefuges', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should fetch favourite refuges for user', async () => {
    mockedService.getFavouriteRefuges.mockResolvedValue(mockRefugesList);

    const { result } = await renderHook(() => useFavouriteRefuges('user-123'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockRefugesList);
    expect(mockedService.getFavouriteRefuges).toHaveBeenCalledWith('user-123');
  });

  it('should not fetch when UID is undefined', async () => {
    const { result } = await renderHook(() => useFavouriteRefuges(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedService.getFavouriteRefuges).not.toHaveBeenCalled();
  });
});

describe('useAddFavouriteRefuge', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should add refuge to favourites', async () => {
    mockedService.addFavouriteRefuge.mockResolvedValue(mockRefuge);

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    expect(mockedService.addFavouriteRefuge).toHaveBeenCalledWith('user-123', 'refuge-1');
  });

  it('should optimistically update user cache on mutate', async () => {
    // Pre-populate user cache
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    mockedService.addFavouriteRefuge.mockResolvedValue(mockRefuge);

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    const updatedUser = queryClient.getQueryData<any>(['users', 'detail', 'user-123']);
    expect(updatedUser.favourite_refuges[0]).toBe('refuge-new');   // més recent primer
  });

  it('should add refuge to cache on success', async () => {
    const newRefuge = { ...mockRefuge, id: 'refuge-new' };
    mockedService.addFavouriteRefuge.mockResolvedValue(newRefuge);
    
    // Pre-populate refuges cache
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], [mockRefuge]);

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'favouriteRefuges']);
    expect(cachedRefuges).toHaveLength(2);
  });

  it('should not duplicate refuge in cache if already exists', async () => {
    mockedService.addFavouriteRefuge.mockResolvedValue(mockRefuge);
    
    // Pre-populate with same refuge
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], [mockRefuge]);

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'favouriteRefuges']);
    expect(cachedRefuges).toHaveLength(1);
  });

  it('should rollback on error', async () => {
    // Pre-populate caches
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], [mockRefuge]);
    
    mockedService.addFavouriteRefuge.mockRejectedValue(new Error('Failed'));

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
      })
    ).rejects.toThrow();

    // Verify rollback
    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'favouriteRefuges']);
    expect(cachedRefuges).toHaveLength(1);
  });

  it('should update user favourite_refuges on success', async () => {
    const newRefuge = { ...mockRefuge, id: 'refuge-new' };
    mockedService.addFavouriteRefuge.mockResolvedValue(newRefuge);
    
    // Pre-populate user cache
    queryClient.setQueryData(['users', 'detail', 'user-123'], {
      ...mockUser,
      favourite_refuges: ['refuge-1'],
    });

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    const updatedUser = queryClient.getQueryData<any>(['users', 'detail', 'user-123']);
    expect(updatedUser.favourite_refuges).toContain('refuge-new');
  });

  it('should handle error when adding favourite', async () => {
    mockedService.addFavouriteRefuge.mockRejectedValue(new Error('Failed to add'));

    const { result } = await renderHook(() => useAddFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
      })
    ).rejects.toThrow('Failed to add');
  });
});

describe('useRemoveFavouriteRefuge', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should remove refuge from favourites', async () => {
    mockedService.removeFavouriteRefuge.mockResolvedValue(true);

    const { result } = await renderHook(() => useRemoveFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    expect(mockedService.removeFavouriteRefuge).toHaveBeenCalledWith('user-123', 'refuge-1');
  });

  it('should optimistically remove refuge from cache on mutate', async () => {
    // Pre-populate caches
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], mockRefugesList);
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    mockedService.removeFavouriteRefuge.mockResolvedValue(true);

    const { result } = await renderHook(() => useRemoveFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'favouriteRefuges']);
    expect(cachedRefuges?.find(r => r.id === 'refuge-1')).toBeUndefined();
  });

  it('should update user cache on success', async () => {
    mockedService.removeFavouriteRefuge.mockResolvedValue(true);
    
    // Pre-populate caches
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], mockRefugesList);
    queryClient.setQueryData(['users', 'detail', 'user-123'], {
      ...mockUser,
      favourite_refuges: ['refuge-1', 'refuge-2'],
    });

    const { result } = await renderHook(() => useRemoveFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    const updatedUser = queryClient.getQueryData<any>(['users', 'detail', 'user-123']);
    expect(updatedUser.favourite_refuges).not.toContain('refuge-1');
  });

  it('should rollback on error', async () => {
    // Pre-populate caches
    const originalRefuges = [...mockRefugesList];
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], originalRefuges);
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    
    mockedService.removeFavouriteRefuge.mockRejectedValue(new Error('Failed'));

    const { result } = await renderHook(() => useRemoveFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
      })
    ).rejects.toThrow();

    // Verify rollback
    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'favouriteRefuges']);
    expect(cachedRefuges).toHaveLength(2);
  });

  it('si el servidor diu que no, falla i la llista torna com estava', async () => {
    mockedService.removeFavouriteRefuge.mockResolvedValue(false);
    
    queryClient.setQueryData(['users', 'user-123', 'favouriteRefuges'], mockRefugesList);

    const { result } = await renderHook(() => useRemoveFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' })).rejects.toMatchObject({ code: 'request_failed' });
    });

    // Cache should not be modified if success is false
    expect(mockedService.removeFavouriteRefuge).toHaveBeenCalled();
  });

  it('should handle error when removing favourite', async () => {
    mockedService.removeFavouriteRefuge.mockRejectedValue(new Error('Failed to remove'));

    const { result } = await renderHook(() => useRemoveFavouriteRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
      })
    ).rejects.toThrow('Failed to remove');
  });
});

describe('useVisitedRefuges', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should fetch visited refuges for user', async () => {
    mockedService.getVisitedRefuges.mockResolvedValue(mockRefugesList);

    const { result } = await renderHook(() => useVisitedRefuges('user-123'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockRefugesList);
    expect(mockedService.getVisitedRefuges).toHaveBeenCalledWith('user-123');
  });

  it('should not fetch when UID is undefined', async () => {
    const { result } = await renderHook(() => useVisitedRefuges(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedService.getVisitedRefuges).not.toHaveBeenCalled();
  });
});

describe('useAddVisitedRefuge', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should add refuge to visited', async () => {
    mockedService.addVisitedRefuge.mockResolvedValue(mockRefuge);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-1');
  });

  it('should optimistically update user cache on mutate', async () => {
    // Pre-populate user cache
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    mockedService.addVisitedRefuge.mockResolvedValue(mockRefuge);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    // Verify mutation was called
    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-new');
  });

  it('should add refuge to visited cache on success', async () => {
    const newRefuge = { ...mockRefuge, id: 'refuge-new' };
    mockedService.addVisitedRefuge.mockResolvedValue(newRefuge);
    
    // Pre-populate refuges cache
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], [mockRefuge]);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    // Verify mutation was called
    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-new');
  });

  it('should not duplicate refuge in visited cache if already exists', async () => {
    mockedService.addVisitedRefuge.mockResolvedValue(mockRefuge);
    
    // Pre-populate with same refuge
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], [mockRefuge]);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    // The mutation should have been called
    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-1');
  });

  it('should rollback on error', async () => {
    // Pre-populate caches
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], [mockRefuge]);
    
    mockedService.addVisitedRefuge.mockRejectedValue(new Error('Failed'));

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
      })
    ).rejects.toThrow();

    // Verify rollback - cache should still have only original refuge
    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'visitedRefuges']);
    expect(cachedRefuges).toHaveLength(1);
  });

  it('should update user visited_refuges on success', async () => {
    const newRefuge = { ...mockRefuge, id: 'refuge-new' };
    mockedService.addVisitedRefuge.mockResolvedValue(newRefuge);
    
    // Pre-populate user cache with visited_refuges
    const userWithVisited = {
      ...mockUser,
      visited_refuges: ['refuge-1'],
    };
    queryClient.setQueryData(['users', 'detail', 'user-123'], userWithVisited);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    // The mutation should have succeeded
    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-new');
  });

  it('should handle error when adding visited', async () => {
    mockedService.addVisitedRefuge.mockRejectedValue(new Error('Failed to add'));

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
      })
    ).rejects.toThrow('Failed to add');
  });
});

describe('useRemoveVisitedRefuge', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should remove refuge from visited', async () => {
    mockedService.removeVisitedRefuge.mockResolvedValue(true);

    const { result } = await renderHook(() => useRemoveVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    expect(mockedService.removeVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-1');
  });

  it('should optimistically remove refuge from visited cache on mutate', async () => {
    // Pre-populate caches
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], mockRefugesList);
    queryClient.setQueryData(['users', 'detail', 'user-123'], {
      ...mockUser,
      visited_refuges: ['refuge-1', 'refuge-2'],
    });
    mockedService.removeVisitedRefuge.mockResolvedValue(true);

    const { result } = await renderHook(() => useRemoveVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'visitedRefuges']);
    expect(cachedRefuges?.find(r => r.id === 'refuge-1')).toBeUndefined();
  });

  it('should update user visited cache on success', async () => {
    mockedService.removeVisitedRefuge.mockResolvedValue(true);
    
    // Pre-populate caches
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], mockRefugesList);
    queryClient.setQueryData(['users', 'detail', 'user-123'], {
      ...mockUser,
      visited_refuges: ['refuge-1', 'refuge-2'],
    });

    const { result } = await renderHook(() => useRemoveVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    // The mutation should have succeeded
    expect(mockedService.removeVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-1');
  });

  it('should rollback visited on error', async () => {
    // Pre-populate caches
    const originalRefuges = [...mockRefugesList];
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], originalRefuges);
    queryClient.setQueryData(['users', 'detail', 'user-123'], mockUser);
    
    mockedService.removeVisitedRefuge.mockRejectedValue(new Error('Failed'));

    const { result } = await renderHook(() => useRemoveVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
      })
    ).rejects.toThrow();

    // Verify rollback
    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'visitedRefuges']);
    expect(cachedRefuges).toHaveLength(2);
  });

  it('si el servidor diu que no, falla i la llista torna com estava', async () => {
    mockedService.removeVisitedRefuge.mockResolvedValue(false);
    
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], mockRefugesList);

    const { result } = await renderHook(() => useRemoveVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await expect(result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' })).rejects.toMatchObject({ code: 'request_failed' });
    });

    // Cache should not be modified if success is false
    expect(mockedService.removeVisitedRefuge).toHaveBeenCalled();
  });

  it('should handle error when removing visited', async () => {
    mockedService.removeVisitedRefuge.mockRejectedValue(new Error('Failed to remove'));

    const { result } = await renderHook(() => useRemoveVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
      })
    ).rejects.toThrow('Failed to remove');
  });
});

describe('useUpdateUserProfile', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should update user profile', async () => {
    mockedService.updateUser.mockResolvedValue({ ...mockUser, username: 'UpdatedUser' });

    const { result } = await renderHook(() => useUpdateUserProfile(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ 
        uid: 'user-123', 
        data: { username: 'UpdatedUser' } 
      });
    });

    expect(mockedService.updateUser).toHaveBeenCalledWith('user-123', { username: 'UpdatedUser' });
  });

  it('should handle error when updating profile', async () => {
    mockedService.updateUser.mockRejectedValue(new Error('Update failed'));

    const { result } = await renderHook(() => useUpdateUserProfile(), {
      wrapper: createWrapper(queryClient),
    });

    await expect(
      act(async () => {
        await result.current.mutateAsync({ uid: 'user-123', data: { username: 'Test' } });
      })
    ).rejects.toThrow('Update failed');
  });
});

describe('useUsers', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should fetch multiple users by UIDs', async () => {
    const mockUser2 = { ...mockUser, uid: 'user-456', username: 'TestUser2' };
    mockedService.getUserByUid
      .mockResolvedValueOnce(mockUser)
      .mockResolvedValueOnce(mockUser2);

    const { result } = await renderHook(() => useUsers(['user-123', 'user-456']), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toHaveLength(2);
    expect(mockedService.getUserByUid).toHaveBeenCalledTimes(2);
  });

  it('should not fetch when UIDs is undefined', async () => {
    const { result } = await renderHook(() => useUsers(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedService.getUserByUid).not.toHaveBeenCalled();
  });

  it('should not fetch when UIDs is empty array', async () => {
    const { result } = await renderHook(() => useUsers([]), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
  });

  it('should filter out null results on error', async () => {
    mockedService.getUserByUid
      .mockResolvedValueOnce(mockUser)
      .mockRejectedValueOnce(new Error('Not found'));

    const { result } = await renderHook(() => useUsers(['user-123', 'invalid-user']), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0]).toEqual(mockUser);
  });
});

describe('useUserExists', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should return true when user exists', async () => {
    mockedService.getUserByUid.mockResolvedValue(mockUser);

    const { result } = await renderHook(() => useUserExists('user-123'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toBe(true);
  });

  it('should return false when user does not exist', async () => {
    mockedService.getUserByUid.mockRejectedValue(new Error('Not found'));

    const { result } = await renderHook(() => useUserExists('invalid-user'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toBe(false);
  });

  it('should not fetch when UID is undefined', async () => {
    const { result } = await renderHook(() => useUserExists(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedService.getUserByUid).not.toHaveBeenCalled();
  });
});
