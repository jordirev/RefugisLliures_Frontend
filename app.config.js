import fs from 'fs';
import path from 'path';

// 1. Ruta a l'arrel del projecte (on Expo busca per defecte durant el prebuild)
const rootPath = path.resolve(__dirname, 'google-services.json');

// 2. Injecció del fitxer de Firebase des de la variable d'entorn d'EAS: de tipus fitxer (EAS en dona la ruta) o text en Base64
const googleServices = process.env.GOOGLE_SERVICES_JSON_BASE64;
if (googleServices) {
  try {
    const config = path.isAbsolute(googleServices) && fs.existsSync(googleServices)
      ? fs.readFileSync(googleServices, 'utf-8')
      : Buffer.from(googleServices, 'base64').toString('utf-8');

    // Validem que el contingut sigui un JSON vàlid
    JSON.parse(config);

    // Escrivim el fitxer a l'arrel
    fs.writeFileSync(rootPath, config);

    console.log("✅ google-services.json generat correctament a l'arrel per al prebuild.");
  } catch (e) {
    console.error("❌ ERROR: GOOGLE_SERVICES_JSON_BASE64 no és ni un fitxer JSON ni un Base64 vàlid.");
    console.error(e.message);
  }
} else {
  console.warn("⚠️ ADVERTÈNCIA: GOOGLE_SERVICES_JSON_BASE64 no detectada (ignora això si estàs en local sense .env).");
}

export default {
  expo: {
    name: "Refugis Lliures",
    slug: "refugis-lliures",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    owner: "jordirevs-organization",
    
    assetBundlePatterns: ["**/*"],
    
    ios: {
      supportsTablet: true,
      bundleIdentifier: "cat.refugislliures.app", // Cambiar valor. Abans s'ha de crear una IOs APP al firebase
      buildNumber: "1", // S'incrementar amb cada nova versió de producció
      // IMPORTANT: Expo farà servir aquest fitxer de l'arrel per generar la carpeta ios/
      googleServicesFile: "./GoogleService-Info.plist"
    },
    
    android: {
      // Es veu un instant entre el logo i l'app: el mateix color que el fons del logo
      backgroundColor: "#1C3D32",
      adaptiveIcon: {
        foregroundImage: "./assets/logo.png",
        monochromeImage: "./assets/logo.png",
        backgroundColor: "#FFFFFF"
      },
      package: "com.refugislliures.app",
      versionCode: 1, // S'incrementar amb cada nova versió de producció
      // IMPORTANT: Expo farà servir aquest fitxer de l'arrel per generar la carpeta android/
      googleServicesFile: "./google-services.json",
      // Es demanen la ubicació i, amb expo-notifications, les notificacions. Les fotos es trien amb el selector del sistema
      permissions: ["ACCESS_FINE_LOCATION", "ACCESS_COARSE_LOCATION"],
      // Les llibreries n'afegeixen d'altres que l'app no fa servir
      blockedPermissions: [
        "android.permission.CAMERA",
        "android.permission.RECORD_AUDIO",
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
        "android.permission.READ_MEDIA_VISUAL_USER_SELECTED",
        "android.permission.SYSTEM_ALERT_WINDOW"
      ]
    },

    plugins: [
      // El que es veu mentre s'obre l'app: igual que `Splash` de RootNavigator, sense salts de color
      ["expo-splash-screen", { "image": "./src/assets/images/logo-white.png", "imageWidth": 150, "backgroundColor": "#1C3D32", "dark": { "image": "./src/assets/images/logo-white.png", "backgroundColor": "#24473C" } }],
      [
        "expo-location",
        {
          "locationAlwaysAndWhenInUsePermission": "Allow Refugis Lliures to use your location."
        }
      ],
      ["expo-image-picker", { "cameraPermission": false, "microphonePermission": false }],
      "@react-native-google-signin/google-signin",
      // App Check (mòduls natius: cal una build nova)
      "@react-native-firebase/app",
      "@react-native-firebase/app-check",
      ["expo-notifications", { "icon": "./assets/notification-icon.png", "color": "#1C3D32", "defaultChannel": "avisos" }],
      "expo-video",
      "expo-image",
      "expo-sharing",
      "expo-status-bar",
      // Compressió de vídeo al client (mòdul natiu: cal un nou build EAS / dev client)
      "react-native-compressor"
    ],

    extra: {
      firebaseApiKey: process.env.FIREBASE_API_KEY,
      firebaseAuthDomain: process.env.FIREBASE_AUTH_DOMAIN,
      firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
      firebaseStorageBucket: process.env.FIREBASE_STORAGE_BUCKET,
      firebaseMessagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
      firebaseAppId: process.env.FIREBASE_APP_ID,
      firebaseMeasurementId: process.env.FIREBASE_MEASUREMENT_ID,
      eas: {
        projectId: "8cdbe180-a8dc-4b85-a1c7-e67a48860e0e"
      }
    }
  }
};