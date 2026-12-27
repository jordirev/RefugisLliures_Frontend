import fs from 'fs';
import path from 'path';
import { AndroidConfig, withAndroidManifest } from 'expo/config-plugins';

const rootPath = path.resolve(__dirname, 'google-services.json');

const googleServices = process.env.GOOGLE_SERVICES_JSON_BASE64;
if (googleServices) {
  try {
    const config = path.isAbsolute(googleServices) && fs.existsSync(googleServices)
      ? fs.readFileSync(googleServices, 'utf-8')
      : Buffer.from(googleServices, 'base64').toString('utf-8');

    JSON.parse(config);

    fs.writeFileSync(rootPath, config);

    console.log("✅ google-services.json generat correctament a l'arrel per al prebuild.");
  } catch (e) {
    console.error("❌ ERROR: GOOGLE_SERVICES_JSON_BASE64 no és ni un fitxer JSON ni un Base64 vàlid.");
    console.error(e.message);
  }
} else {
  console.warn("⚠️ ADVERTÈNCIA: GOOGLE_SERVICES_JSON_BASE64 no detectada (ignora això si estàs en local sense .env).");
}

// Sense això, Firebase crea un identificador en obrir l'app encara que ningú hagi activat les notificacions
const withoutPushAutoInit = (config) => withAndroidManifest(config, (result) => {
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(result.modResults);
  AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, "firebase_messaging_auto_init_enabled", "false");
  return result;
});

// react-native-compressor porta TAndroidLame, que declara allowBackup="true": sense tools:replace la build falla
const ownAllowBackup = (config) => withAndroidManifest(config, (result) => {
  result.modResults = AndroidConfig.Manifest.ensureToolsAvailable(result.modResults);
  AndroidConfig.Manifest.getMainApplicationOrThrow(result.modResults).$['tools:replace'] = 'android:allowBackup';
  return result;
});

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
      bundleIdentifier: "cat.refugislliures.app",
      buildNumber: "1",
      googleServicesFile: "./GoogleService-Info.plist"
    },
    
    android: {
      backgroundColor: "#1C3D32",
      adaptiveIcon: {
        foregroundImage: "./assets/logo.png",
        monochromeImage: "./assets/logo.png",
        backgroundColor: "#FFFFFF"
      },
      package: "com.refugislliures.app",
      // El perfil i el que encara no s'ha enviat acabarien a la còpia de Google Drive
      allowBackup: false,
      versionCode: 1,
      googleServicesFile: "./google-services.json",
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
      ["expo-splash-screen", { "image": "./src/assets/images/logo-white.png", "imageWidth": 150, "backgroundColor": "#1C3D32", "dark": { "image": "./src/assets/images/logo-white.png", "backgroundColor": "#24473C" } }],
      [
        "expo-location",
        {
          "locationAlwaysAndWhenInUsePermission": "Allow Refugis Lliures to use your location."
        }
      ],
      ["expo-image-picker", { "cameraPermission": false, "microphonePermission": false }],
      "@react-native-google-signin/google-signin",
      "@react-native-firebase/app",
      "@react-native-firebase/app-check",
      ["expo-notifications", { "icon": "./assets/notification-icon.png", "color": "#1C3D32", "defaultChannel": "avisos" }],
      withoutPushAutoInit,
      ownAllowBackup,
      "expo-video",
      "expo-image",
      "expo-sharing",
      "expo-status-bar",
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