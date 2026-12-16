import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { createApiClient, type TokenStore } from "./api-client";
import { setOffline } from "./network-status";

export { ApiError } from "./api-client";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";
const REFRESH_TOKEN_KEY = "dawn.refreshToken";

/** Keeps the refresh token in the iOS Keychain or Android Keystore. */
const secureTokenStore: TokenStore = {
  getRefreshToken: () => SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  setRefreshToken: (token) => SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token),
  clearRefreshToken: () => SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY)
};

/**
 * The web build is only for previewing during development, and browsers have no secure storage, so there the token
 * lives in memory and a reload signs you out.
 */
function memoryTokenStore(): TokenStore {
  let token: string | null = null;
  return {
    getRefreshToken: async () => token,
    setRefreshToken: async (value) => {
      token = value;
    },
    clearRefreshToken: async () => {
      token = null;
    }
  };
}

function deviceName() {
  const name = Device.deviceName || Device.modelName || Platform.OS;
  return `${name} (dawn app)`;
}

export const api = createApiClient({
  baseUrl: API_URL,
  tokenStore: Platform.OS === "web" ? memoryTokenStore() : secureTokenStore,
  deviceName: deviceName(),
  onReachable: () => setOffline(false),
  onNetworkError: (path, error) => {
    setOffline(true);
    if (__DEV__) console.warn(`Request to ${API_URL}${path} could not be sent:`, error);
  }
});
