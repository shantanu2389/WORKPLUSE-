import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  AUTH_STORAGE_KEYS,
  AUTH_UNAUTHORIZED_EVENT,
  clearAuthStorage,
} from '../services/api';
import {
  authService,
  type AuthUser,
  type LoginPayload,
  type LoginResponse,
  type OrganizationSummary,
  type RegisterPayload,
  type RegisterResponse,
} from '../services/auth.service';

export interface AuthContextValue {
  user: AuthUser | null;
  organizations: OrganizationSummary[];
  activeOrganization: OrganizationSummary | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<LoginResponse>;
  register: (payload: RegisterPayload) => Promise<RegisterResponse>;
  logout: () => void;
  setActiveOrganization: (organizationId: string) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(() =>
    localStorage.getItem(AUTH_STORAGE_KEYS.accessToken),
  );
  const [user, setUser] = useState<AuthUser | null>(() =>
    readStoredJson<AuthUser | null>(AUTH_STORAGE_KEYS.user, null),
  );
  const [organizations, setOrganizations] = useState<OrganizationSummary[]>(() =>
    readStoredJson<OrganizationSummary[]>(AUTH_STORAGE_KEYS.organizations, []),
  );
  const [activeOrganizationId, setActiveOrganizationId] = useState<string | null>(
    () => localStorage.getItem(AUTH_STORAGE_KEYS.activeOrganizationId),
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem(AUTH_STORAGE_KEYS.accessToken)),
  );

  const persistSession = useCallback(
    (
      token: string,
      nextUser: AuthUser,
      nextOrganizations: OrganizationSummary[],
      preferredOrgId?: string | null,
    ) => {
      const resolvedOrgId =
        nextOrganizations.find((org) => org.id === preferredOrgId)?.id ??
        nextOrganizations[0]?.id ??
        null;

      localStorage.setItem(AUTH_STORAGE_KEYS.accessToken, token);
      localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(nextUser));
      localStorage.setItem(
        AUTH_STORAGE_KEYS.organizations,
        JSON.stringify(nextOrganizations),
      );
      if (resolvedOrgId) {
        localStorage.setItem(
          AUTH_STORAGE_KEYS.activeOrganizationId,
          resolvedOrgId,
        );
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEYS.activeOrganizationId);
      }

      setAccessToken(token);
      setUser(nextUser);
      setOrganizations(nextOrganizations);
      setActiveOrganizationId(resolvedOrgId);
    },
    [],
  );

  const logout = useCallback(() => {
    clearAuthStorage();
    setAccessToken(null);
    setUser(null);
    setOrganizations([]);
    setActiveOrganizationId(null);
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [logout]);

  useEffect(() => {
    const token = localStorage.getItem(AUTH_STORAGE_KEYS.accessToken);
    if (!token) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    authService
      .me()
      .then((data) => {
        if (cancelled) return;
        const storedOrgId = localStorage.getItem(
          AUTH_STORAGE_KEYS.activeOrganizationId,
        );
        persistSession(token, data.user, data.organizations, storedOrgId);
      })
      .catch(() => {
        if (cancelled) return;
        logout();
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [logout, persistSession]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<LoginResponse> => {
      const response = await authService.login(payload);
      persistSession(
        response.accessToken,
        response.user,
        response.organizations,
        response.organizations[0]?.id,
      );
      return response;
    },
    [persistSession],
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<RegisterResponse> => {
      const response = await authService.register(payload);
      const nextOrganizations: OrganizationSummary[] = [
        {
          id: response.organization.id,
          name: response.organization.name,
          slug: response.organization.slug,
          role: response.membership.role,
        },
      ];
      persistSession(
        response.accessToken,
        response.user,
        nextOrganizations,
        response.organization.id,
      );
      return response;
    },
    [persistSession],
  );

  const setActiveOrganization = useCallback((organizationId: string) => {
    localStorage.setItem(AUTH_STORAGE_KEYS.activeOrganizationId, organizationId);
    setActiveOrganizationId(organizationId);
  }, []);

  const activeOrganization = useMemo(
    () =>
      organizations.find((org) => org.id === activeOrganizationId) ??
      organizations[0] ??
      null,
    [organizations, activeOrganizationId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      organizations,
      activeOrganization,
      accessToken,
      isAuthenticated: Boolean(accessToken && user),
      isLoading,
      login,
      register,
      logout,
      setActiveOrganization,
    }),
    [
      user,
      organizations,
      activeOrganization,
      accessToken,
      isLoading,
      login,
      register,
      logout,
      setActiveOrganization,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
