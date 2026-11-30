import { createContext, useCallback, useState, type ReactNode } from 'react';
import {
  authApi,
  setApiAuthToken,
  type BecomeDonorPayload,
  type RegisterDonorPayload,
  type RegisterUserPayload,
} from '../services/api';
import type { AuthUser, FullDonor } from '../types';

export interface AuthContextValue {
  user: AuthUser | null;
  donor: FullDonor | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isDonor: boolean;
  login: (
    email: string,
    password: string,
    portal?: 'standard' | 'donor' | 'admin'
  ) => Promise<AuthUser>;
  registerUser: (payload: RegisterUserPayload) => Promise<AuthUser>;
  registerDonor: (payload: RegisterDonorPayload) => Promise<AuthUser>;
  becomeDonor: (payload: BecomeDonorPayload) => Promise<AuthUser>;
  setupFirstAdmin: (payload: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<AuthUser>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  updateUserDisplayName: (fullName: string) => void;
  setDonorProfile: (donor: FullDonor | null) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [donor, setDonor] = useState<FullDonor | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const establishSession = useCallback(
    (nextToken: string, nextUser: AuthUser, nextDonor: FullDonor | null = null) => {
      setApiAuthToken(nextToken);
      setToken(nextToken);
      setUser(nextUser);
      setDonor(nextDonor);
    },
    []
  );

  const login = useCallback(
    async (
      email: string,
      password: string,
      portal: 'standard' | 'donor' | 'admin' = 'standard'
    ): Promise<AuthUser> => {
      const response = await authApi.login({ email, password, portal });
      establishSession(response.token, response.user, response.donor ?? null);
      return response.user;
    },
    [establishSession]
  );

  const registerUser = useCallback(
    async (payload: RegisterUserPayload): Promise<AuthUser> => {
      const response = await authApi.registerUser(payload);
      establishSession(response.token, response.user, response.donor ?? null);
      return response.user;
    },
    [establishSession]
  );

  const registerDonor = useCallback(
    async (payload: RegisterDonorPayload): Promise<AuthUser> => {
      const response = await authApi.registerDonor(payload);
      establishSession(response.token, response.user, response.donor);
      return response.user;
    },
    [establishSession]
  );

  const becomeDonor = useCallback(
    async (payload: BecomeDonorPayload): Promise<AuthUser> => {
      const response = await authApi.becomeDonor(payload);
      establishSession(response.token, response.user, response.donor);
      return response.user;
    },
    [establishSession]
  );

  const setupFirstAdmin = useCallback(
    async (payload: { fullName: string; email: string; password: string }): Promise<AuthUser> => {
      const response = await authApi.setupFirstAdmin(payload);
      establishSession(response.token, response.user, null);
      return response.user;
    },
    [establishSession]
  );

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const data = await authApi.getMe();
    setUser(data.user);
    setDonor(data.donor);
  }, [token]);

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setToken(null);
    setUser(null);
    setDonor(null);
  }, []);

  const updateUserDisplayName = useCallback((fullName: string) => {
    setUser((prev) => (prev ? { ...prev, fullName } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        donor,
        token,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        isDonor: user?.role === 'donor' || Boolean(donor),
        login,
        registerUser,
        registerDonor,
        becomeDonor,
        setupFirstAdmin,
        logout,
        refreshMe,
        updateUserDisplayName,
        setDonorProfile: setDonor,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
