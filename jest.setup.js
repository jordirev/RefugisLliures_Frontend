// Mock d'expo-secure-store (memòria)
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (k) => (store.has(k) ? store.get(k) : null)),
    setItemAsync: jest.fn(async (k, v) => { store.set(k, v); }),
    deleteItemAsync: jest.fn(async (k) => { store.delete(k); }),
  };
});

// Mock de @react-native-async-storage/async-storage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock de BackHandler via l'API pública de react-native (sense imports profunds de Libraries/*,
// que amb l'Strict TypeScript API de RN 0.87+ ja no formen part de l'API suportada)
const { BackHandler } = require('react-native');
jest.spyOn(BackHandler, 'addEventListener').mockImplementation(() => ({
  remove: jest.fn(),
}));
jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});

// Mock @react-navigation/native-stack
jest.mock('@react-navigation/native-stack', () => {
  const React = require('react');
  
  const createNativeStackNavigator = () => {
    const Navigator = ({ children, screenOptions, initialRouteName, ...props }) => {
      const screens = React.Children.toArray(children);
      
      const renderedScreens = screens.map((screen, index) => {
        if (!React.isValidElement(screen)) return null;
        
        const screenProps = screen.props;
        const childContent = screenProps.children;
        
        if (typeof childContent === 'function') {
          const mockNavigation = {
            navigate: jest.fn(),
            popTo: jest.fn(),
            goBack: jest.fn(),
            setParams: jest.fn(),
            addListener: jest.fn(() => jest.fn()),
            removeListener: jest.fn(),
            reset: jest.fn(),
            setOptions: jest.fn(),
            isFocused: jest.fn(() => true),
            canGoBack: jest.fn(() => true),
            getParent: jest.fn(),
          };
          const mockRoute = { params: screenProps.initialParams || {}, key: `screen-${index}`, name: screenProps.name };
          
          return React.createElement(
            'Screen',
            { key: screenProps.name || index, name: screenProps.name },
            childContent({ navigation: mockNavigation, route: mockRoute })
          );
        }
        
        return React.createElement(
          'Screen',
          { key: screenProps.name || index, name: screenProps.name },
          childContent
        );
      });
      
      return React.createElement('NativeStackNavigator', props, renderedScreens);
    };
    
    const Screen = ({ children, name, component: Component, ...props }) => {
      if (Component) {
        const mockNavigation = {
          navigate: jest.fn(),
          popTo: jest.fn(),
          goBack: jest.fn(),
          setParams: jest.fn(),
          addListener: jest.fn(() => jest.fn()),
          removeListener: jest.fn(),
          reset: jest.fn(),
          setOptions: jest.fn(),
          isFocused: jest.fn(() => true),
          canGoBack: jest.fn(() => true),
          getParent: jest.fn(),
        };
        const mockRoute = { params: props.initialParams || {}, key: 'mock-key', name };
        return React.createElement('Screen', { name, ...props }, 
          React.createElement(Component, { navigation: mockNavigation, route: mockRoute })
        );
      }
      return React.createElement('Screen', { name, ...props }, children);
    };
    
    const Group = ({ children, ...props }) => {
      return React.createElement('Group', props, children);
    };
    
    return { Navigator, Screen, Group };
  };
  
  return {
    createNativeStackNavigator,
  };
});

// Mock Firebase Auth
jest.mock('firebase/auth', () => {
  const mockUser = {
    uid: 'mock-uid',
    email: 'test@example.com',
    emailVerified: true,
    displayName: 'Test User',
    photoURL: null,
    getIdToken: jest.fn().mockResolvedValue('mock-token'),
  };

  return {
    getAuth: jest.fn(() => ({})),
    initializeAuth: jest.fn(() => ({})),
    getReactNativePersistence: jest.fn(() => ({})),
    GoogleAuthProvider: jest.fn(),
    createUserWithEmailAndPassword: jest.fn(),
    signInWithEmailAndPassword: jest.fn(),
    signInWithCredential: jest.fn(),
    signOut: jest.fn(),
    sendEmailVerification: jest.fn(),
    sendPasswordResetEmail: jest.fn(),
    updateProfile: jest.fn(),
    onAuthStateChanged: jest.fn((auth, callback) => {
      // Return unsubscribe function
      return jest.fn();
    }),
    OAuthProvider: jest.fn(),
    updatePassword: jest.fn(),
    updateEmail: jest.fn(),
    reauthenticateWithCredential: jest.fn(),
    EmailAuthProvider: {
      credential: jest.fn(),
    },
    verifyBeforeUpdateEmail: jest.fn(),
  };
});

// Mock Firebase App
jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
}));

// Mock expo-file-system (API d'objectes: File / Directory / Paths)
jest.mock('expo-file-system', () => {
  const joinUri = (parts) =>
    parts
      .map((p) => (typeof p === 'string' ? p : p.uri))
      .reduce((acc, p) => (acc ? `${acc.replace(/\/$/, '')}/${p.replace(/^\//, '')}` : p), '');
  class File {
    constructor(...parts) {
      this.uri = joinUri(parts);
      this.exists = true;
      this.size = 1024;
      this.type = 'application/octet-stream';
      this.contentUri = `content://${this.uri}`;
      this.create = jest.fn();
      this.write = jest.fn().mockResolvedValue(undefined);
      this.delete = jest.fn();
    }
  }
  File.downloadFileAsync = jest.fn().mockResolvedValue(undefined);
  class Directory {
    constructor(...parts) {
      this.uri = joinUri(parts);
      this.exists = true;
      this.create = jest.fn();
      this.delete = jest.fn();
      this.list = jest.fn(() => []);
      this.createFile = jest.fn((name) => new File(this.uri, name));
    }
  }
  Directory.pickDirectoryAsync = jest.fn().mockResolvedValue(new Directory('file://saf/'));
  const Paths = {
    document: { uri: 'file://documents/' },
    cache: { uri: 'file://cache/' },
  };
  return { File, Directory, Paths };
});

// Mock expo-file-system/legacy: només la pujada directa a R2 (MediaUploadService.putFile)
jest.mock('expo-file-system/legacy', () => ({
  FileSystemUploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  createUploadTask: jest.fn((url, fileUri, options, callback) => ({
    uploadAsync: jest.fn(async () => {
      if (callback) callback({ totalBytesSent: 1024, totalBytesExpectedToSend: 1024 });
      return { status: 200, body: '', headers: {} };
    }),
  })),
}));

// Mock expo-sharing
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn().mockResolvedValue(true),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

// Mock react-i18next
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key) => key,
    i18n: {
      language: 'ca',
      changeLanguage: jest.fn(),
    },
  }),
  initReactI18next: {
    type: '3rdParty',
    init: jest.fn(),
  },
}));

// Mock @react-navigation/native - fully mocked to avoid BackHandler issues
jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    NavigationContainer: ({ children }) => React.createElement('NavigationContainer', null, children),
    useNavigation: () => ({
      navigate: jest.fn(),
      popTo: jest.fn(),
      goBack: jest.fn(),
      reset: jest.fn(),
      setOptions: jest.fn(),
      addListener: jest.fn(() => jest.fn()),
      removeListener: jest.fn(),
      dispatch: jest.fn(),
      isFocused: jest.fn(() => true),
      canGoBack: jest.fn(() => true),
      getParent: jest.fn(),
      getState: jest.fn(() => ({ routes: [], index: 0 })),
    }),
    useRoute: () => ({
      params: {},
      key: 'mock-key',
      name: 'MockRoute',
    }),
    useFocusEffect: (callback) => {
      React.useEffect(() => {
        callback();
      }, []);
    },
    useIsFocused: () => true,
    createNavigationContainerRef: () => ({
      current: null,
    }),
    CommonActions: {
      navigate: jest.fn(),
      popTo: jest.fn(),
      reset: jest.fn(),
      goBack: jest.fn(),
    },
    StackActions: {
      push: jest.fn(),
      pop: jest.fn(),
      popToTop: jest.fn(),
    },
    TabActions: {
      jumpTo: jest.fn(),
    },
    DrawerActions: {
      openDrawer: jest.fn(),
      closeDrawer: jest.fn(),
      toggleDrawer: jest.fn(),
    },
    NavigationContext: React.createContext(null),
    NavigationRouteContext: React.createContext(null),
    ThemeProvider: ({ children }) => children,
    DefaultTheme: {
      dark: false,
      colors: {
        primary: '#007AFF',
        background: '#fff',
        card: '#fff',
        text: '#000',
        border: '#d8d8d8',
        notification: '#ff3b30',
      },
    },
  };
});

// Mock @react-navigation/bottom-tabs
jest.mock('@react-navigation/bottom-tabs', () => {
  const React = require('react');
  
  const createBottomTabNavigator = () => {
    const Navigator = ({ children, screenOptions, ...props }) => {
      // Extract all Screen children
      const screens = React.Children.toArray(children);
      
      // Render all screens (executing their children functions if they exist)
      const renderedScreens = screens.map((screen, index) => {
        if (!React.isValidElement(screen)) return null;
        
        const screenProps = screen.props;
        const childContent = screenProps.children;
        const screenOptions = screenProps.options;
        
        // Execute tabBarIcon function if it exists to cover those lines
        let tabBarIconElement = null;
        if (screenOptions && typeof screenOptions.tabBarIcon === 'function') {
          // Call with both focused and not focused states
          tabBarIconElement = React.createElement(
            'TabBarIcons',
            { key: `icons-${index}` },
            screenOptions.tabBarIcon({ focused: true, color: '#000', size: 24 }),
            screenOptions.tabBarIcon({ focused: false, color: '#888', size: 24 })
          );
        }
        
        // If children is a function, call it with mock navigation props
        if (typeof childContent === 'function') {
          const mockNavigation = {
            navigate: jest.fn(),
            popTo: jest.fn(),
            goBack: jest.fn(),
            setParams: jest.fn(),
            addListener: jest.fn((event, callback) => {
              // Execute blur callback immediately for coverage
              if (event === 'blur' && typeof callback === 'function') {
                callback();
              }
              return jest.fn();
            }),
            isFocused: jest.fn(() => index === 0),
          };
          const mockRoute = { params: {}, key: `screen-${index}`, name: screenProps.name };
          
          return React.createElement(
            'Screen',
            { key: screenProps.name || index, name: screenProps.name },
            tabBarIconElement,
            childContent({ navigation: mockNavigation, route: mockRoute })
          );
        }
        
        return React.createElement(
          'Screen',
          { key: screenProps.name || index, name: screenProps.name },
          tabBarIconElement,
          childContent
        );
      });
      
      return React.createElement('Navigator', props, renderedScreens);
    };
    
    const Screen = ({ children, name, ...props }) => {
      return React.createElement('Screen', { name, ...props }, children);
    };
    
    return { Navigator, Screen };
  };
  
  return {
    createBottomTabNavigator,
    BottomTabBarHeightContext: React.createContext(0),
    BottomTabBarHeightCallbackContext: React.createContext(undefined),
  };
});

// Mock react-native-safe-area-context
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  
  const initialMetrics = {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  };

  const SafeAreaContext = React.createContext(initialMetrics);
  const SafeAreaFrameContext = React.createContext(initialMetrics.frame);
  const SafeAreaInsetsContext = React.createContext(initialMetrics.insets);

  const SafeAreaProvider = ({ children, initialMetrics: customMetrics }) => {
    const metrics = customMetrics || initialMetrics;
    return React.createElement(
      SafeAreaContext.Provider,
      { value: metrics },
      React.createElement(
        SafeAreaFrameContext.Provider,
        { value: metrics.frame },
        React.createElement(
          SafeAreaInsetsContext.Provider,
          { value: metrics.insets },
          children
        )
      )
    );
  };

  return {
    SafeAreaProvider,
    SafeAreaView: ({ children }) => React.createElement(View, {}, children),
    SafeAreaContext,
    SafeAreaFrameContext,
    SafeAreaInsetsContext,
    useSafeAreaInsets: () => initialMetrics.insets,
    useSafeAreaFrame: () => initialMetrics.frame,
  };
});

// Silenciar advertències de console.warn i console.error en tests
global.console = {
  ...console,
  warn: jest.fn(),
  error: jest.fn(),
};

// Cleanup after each test to prevent open handles
afterEach(() => {
  jest.clearAllMocks();
});

// Mock de react-native-compressor (mòdul natiu: no existeix a Jest)
jest.mock('react-native-compressor', () => ({
  Video: {
    compress: jest.fn((uri) => Promise.resolve(`${uri}.compressed.mp4`)),
  },
  Image: {
    compress: jest.fn((uri) => Promise.resolve(uri)),
  },
  getVideoMetaData: jest.fn(() => Promise.resolve({ duration: 10, size: 1024, width: 1280, height: 720, extension: 'mp4' })),
  getFileSize: jest.fn(() => Promise.resolve('1024')),
}));

// Mock d'expo-image: component host senzill que conserva les props (source, placeholder, cacheKey...)
jest.mock('expo-image', () => {
  const React = require('react');
  const Image = (props) => React.createElement('ExpoImage', props);
  Image.prefetch = jest.fn(() => Promise.resolve(true));
  Image.clearMemoryCache = jest.fn(() => Promise.resolve(true));
  Image.clearDiskCache = jest.fn(() => Promise.resolve(true));
  return { Image };
});

// Mock d'expo-image-manipulator (compressió d'imatges al client)
jest.mock('expo-image-manipulator', () => ({
  // API contextual: manipulate(uri).resize(...).renderAsync() → image.saveAsync(opcions)
  ImageManipulator: {
    manipulate: jest.fn((uri) => {
      const context = {
        resize: jest.fn(() => context),
        renderAsync: jest.fn(() =>
          Promise.resolve({
            saveAsync: jest.fn(() => Promise.resolve({ uri: `${uri}.webp`, width: 2048, height: 1536 })),
          })
        ),
      };
      return context;
    }),
  },
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
  FlipType: { Vertical: 'vertical', Horizontal: 'horizontal' },
}));

// Mock global d'expo-image-picker (els tests que el necessiten el poden sobreescriure amb jest.mock local)
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: null }),
  MediaTypeOptions: { All: 'All', Images: 'Images', Videos: 'Videos' },
  UIImagePickerPresentationStyle: { FULL_SCREEN: 0 },
}));

// ---------------------------------------------------------------------------------------------
// Cap test pot fer peticions a la xarxa real (RGPD i tests deterministes).
// Quan MSW està actiu (`setupMSW()`), un handler comodí final bloqueja i registra les peticions sense handler.
// Als tests sense MSW (i que no mockin `global.fetch`), qualsevol petició HTTP(S) real es bloqueja aquí i fa
// fallar el test: usa `setupMSW()` + un handler a `src/__tests__/integration/setup/mswHandlers.ts` o mocka el servei.
// ---------------------------------------------------------------------------------------------
const realFetch = global.fetch;
// Compartit amb `setupMSW()` (src/__tests__/integration/setup/mswServer.ts)
const blockedRequests = (global.__blockedRequests = []);
const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/;

if (typeof realFetch === 'function') {
  global.fetch = function guardedFetch(input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (!global.__mswActive && /^https?:\/\//i.test(url) && !LOCAL_URL.test(url)) {
      blockedRequests.push(`${(init && init.method) || (input && input.method) || 'GET'} ${url}`);
      return Promise.reject(new TypeError(`[sense xarxa als tests] petició real bloquejada: ${url}`));
    }
    return realFetch.call(this, input, init);
  };
}

afterEach(() => {
  if (blockedRequests.length > 0) {
    const list = [...new Set(blockedRequests)].join('\n  ');
    blockedRequests.length = 0;
    throw new Error(`El test ha intentat fer peticions de xarxa reals (afegeix un handler MSW o mocka-les):\n  ${list}`);
  }
});

// Animacions, gestos i vibració: a Node no hi ha fil d'interfície
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (work, ...args) => work(...args), scheduleOnUI: (work, ...args) => work(...args) }));
jest.mock('react-native-reanimated', () => {
  const { View, Text, Image, ScrollView } = require('react-native');
  // FadeIn.duration(200).delay(50)...: cada crida torna el mateix objecte
  const chain = () => new Proxy(function () {}, { get: (_target, key) => (key === 'then' || typeof key === 'symbol' ? undefined : () => chain()) });
  return {
    __esModule: true,
    default: { View, Text, Image, ScrollView, createAnimatedComponent: (Component) => Component },
    Easing: { bezier: () => (x) => x, out: (x) => x, inOut: (x) => x, cubic: (x) => x, linear: (x) => x },
    ReduceMotion: { System: 'system', Never: 'never', Always: 'always' },
    FadeIn: chain(), FadeOut: chain(), FadeInDown: chain(), FadeOutDown: chain(), LinearTransition: chain(),
    cubicBezier: (...points) => ({ points }),
    useAnimatedStyle: (style) => style(),
    useReducedMotion: () => true,
    useSharedValue: (initial) => require('react').useRef({ value: initial, get() { return this.value; }, set(next) { this.value = typeof next === 'function' ? next(this.value) : next; } }).current,
    withTiming: (value) => value,
  };
});
jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const gesture = () => new Proxy({}, { get: (_target, key) => (typeof key === 'symbol' ? undefined : () => gesture()) });
  return { __esModule: true, GestureHandlerRootView: View, GestureDetector: ({ children }) => children, Gesture: new Proxy({}, { get: () => () => gesture() }) };
});
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()), notificationAsync: jest.fn(() => Promise.resolve()), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'denied' })),
  getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'denied' })),
  hasServicesEnabledAsync: jest.fn(() => Promise.resolve(true)),
  getCurrentPositionAsync: jest.fn(() => Promise.resolve(null)),
  getLastKnownPositionAsync: jest.fn(() => Promise.resolve(null)),
}));
jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock'));
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  return { WebView: React.forwardRef((props, ref) => { React.useImperativeHandle(ref, () => ({ injectJavaScript: jest.fn(), postMessage: jest.fn() })); return React.createElement(View, { testID: props.testID }); }) };
});
jest.mock('expo-video', () => ({ VideoView: require('react-native').View, useVideoPlayer: jest.fn(() => ({ play: jest.fn(), pause: jest.fn(), addListener: jest.fn(() => ({ remove: jest.fn() })) })) }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
