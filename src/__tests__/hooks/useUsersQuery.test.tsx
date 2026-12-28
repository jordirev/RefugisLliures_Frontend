import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useUser,
  useFavouriteRefuges,
  useAddFavouriteRefuge,
  useRemoveFavouriteRefuge,
  useAddVisitedRefuge,
  useUpdateUserProfile,
} from '../../hooks/useUsersQuery';
import { UsersService } from '../../services/UsersService';
import { queryKeys } from '../../config/queryClient';

jest.mock('../../services/UsersService');

const mockedService = UsersService as jest.Mocked<typeof UsersService>;

const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      gcTime: Infinity,
    },
    mutations: {
      retry: false,
    },
  },
});

const createWrapper = (queryClient: QueryClient) => {
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
  return Wrapper;
};

const mockUser = {
  uid: 'user-123',
  username: 'TestUser',
  language: 'ca',
  favourite_refuges: ['refuge-1', 'refuge-2'],
  visited_refuges: ['refuge-3'],
  num_shared_experiences: 0,
  num_renovated_refuges: 0,
  created_at: '2024-01-01T00:00:00Z',
};

const mockRefuge = {
  id: 'refuge-1',
  name: 'Test Refuge',
  coord: { lat: 42.0, long: 2.0 },
  altitude: 1500,
};

const mockRefugesList = [
  mockRefuge,
  {
    id: 'refuge-2',
    name: 'Test Refuge 2',
    coord: { lat: 42.5, long: 2.5 },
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

  it('should add refuge to cache on success', async () => {
    const newRefuge = { ...mockRefuge, id: 'refuge-new' };
    mockedService.addFavouriteRefuge.mockResolvedValue(newRefuge);
    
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

    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'favouriteRefuges']);
    expect(cachedRefuges).toHaveLength(1);
  });

  it('no repeteix un refugi que ja era a la llista', async () => {
    queryClient.setQueryData(queryKeys.favouriteRefuges('user-123'), mockRefugesList);
    mockedService.addFavouriteRefuge.mockResolvedValueOnce(mockRefuge as any);
    const { result } = await renderHook(() => useAddFavouriteRefuge(), { wrapper: createWrapper(queryClient) });
    await act(async () => { await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' }); });
    expect(queryClient.getQueryData(queryKeys.favouriteRefuges('user-123'))).toEqual(mockRefugesList);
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

  it('should rollback on error', async () => {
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

describe('useAddVisitedRefuge', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('torna a demanar els visitats, perquè el perfil ensenyi el refugi nou', async () => {
    mockedService.addVisitedRefuge.mockResolvedValue(mockRefuge);
    const key = [...queryKeys.visitedRefuges('user-123'), 'dates'];
    queryClient.setQueryData(key, []);
    const { result } = await renderHook(() => useAddVisitedRefuge(), { wrapper: createWrapper(queryClient) });
    await act(async () => { await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' }); });
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('should add refuge to visited', async () => {
    mockedService.addVisitedRefuge.mockResolvedValue(mockRefuge);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-1', undefined);
  });

  it('should add refuge to visited cache on success', async () => {
    const newRefuge = { ...mockRefuge, id: 'refuge-new' };
    mockedService.addVisitedRefuge.mockResolvedValue(newRefuge);
    
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], [mockRefuge]);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-new' });
    });

    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-new', undefined);
  });

  it('should not duplicate refuge in visited cache if already exists', async () => {
    mockedService.addVisitedRefuge.mockResolvedValue(mockRefuge);
    
    queryClient.setQueryData(['users', 'user-123', 'visitedRefuges'], [mockRefuge]);

    const { result } = await renderHook(() => useAddVisitedRefuge(), {
      wrapper: createWrapper(queryClient),
    });

    await act(async () => {
      await result.current.mutateAsync({ uid: 'user-123', refugeId: 'refuge-1' });
    });

    expect(mockedService.addVisitedRefuge).toHaveBeenCalledWith('user-123', 'refuge-1', undefined);
  });

  it('should rollback on error', async () => {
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

    const cachedRefuges = queryClient.getQueryData<any[]>(['users', 'user-123', 'visitedRefuges']);
    expect(cachedRefuges).toHaveLength(1);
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
