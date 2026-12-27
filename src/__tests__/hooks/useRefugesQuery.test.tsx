import React from 'react';
import { renderHook, waitFor, act } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useRefuges,
  useRefuge,
} from '../../hooks/useRefugesQuery';
import { RefugisService } from '../../services/RefugisService';

jest.mock('../../services/RefugisService');

const mockedService = RefugisService as jest.Mocked<typeof RefugisService>;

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

const mockRefuge = {
  id: 'refuge-1',
  name: 'Test Refuge',
  coord: { lat: 42.0, long: 2.0 },
  altitude: 1500,
  region: 'Catalunya',
};

const mockRefugesList = [
  mockRefuge,
  {
    id: 'refuge-2',
    name: 'Test Refuge 2',
    coord: { lat: 42.5, long: 2.5 },
    altitude: 2000,
    region: 'Aragon',
  },
];

describe('useRefuges', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should fetch all refuges', async () => {
    mockedService.getAllRefugis.mockResolvedValue(mockRefugesList);

    const { result } = await renderHook(() => useRefuges(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockRefugesList);
    expect(mockedService.getAllRefugis).toHaveBeenCalledWith();
  });

  it('should handle error', async () => {
    mockedService.getAllRefugis.mockRejectedValue(new Error('Network error'));

    const { result } = await renderHook(() => useRefuges(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });
});

describe('useRefuge', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
    jest.clearAllMocks();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it('should fetch a single refuge by ID', async () => {
    mockedService.getRefugiById.mockResolvedValue(mockRefuge);

    const { result } = await renderHook(() => useRefuge('refuge-1'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockRefuge);
    expect(mockedService.getRefugiById).toHaveBeenCalledWith('refuge-1');
  });

  it('should not fetch when ID is undefined', async () => {
    const { result } = await renderHook(() => useRefuge(undefined), {
      wrapper: createWrapper(queryClient),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedService.getRefugiById).not.toHaveBeenCalled();
  });

  it('should handle error', async () => {
    mockedService.getRefugiById.mockRejectedValue(new Error('Not found'));

    const { result } = await renderHook(() => useRefuge('invalid-id'), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });
});
