import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiRequestError,
  apiRequest,
  setAccessToken,
  setUnauthorizedHandler,
} from "../api/client";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  religion: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  isReady: boolean;
  restoreError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

let restorePromise: Promise<AuthUser | null> | null = null;

function restoreSession(): Promise<AuthUser | null> {
  if (!restorePromise) {
    // Share the single-use refresh request across React StrictMode effect replay.
    const request = (async (): Promise<AuthUser | null> => {
      try {
        const response = await apiRequest<{ accessToken: string }>("/auth/refresh", {
          method: "POST",
        });
        setAccessToken(response.accessToken);
        return await apiRequest<AuthUser>("/auth/me");
      } catch (error) {
        setAccessToken(null);
        if (error instanceof ApiRequestError && error.statusCode === 401) {
          return null;
        }
        throw error;
      }
    })();

    restorePromise = request.catch((error: unknown) => {
      restorePromise = null;
      throw error;
    });
  }
  return restorePromise;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const removeUnauthorizedHandler = setUnauthorizedHandler(() => {
      setAccessToken(null);
      setUser(null);
    });

    void restoreSession()
      .then((restoredUser) => {
        if (active) setUser(restoredUser);
      })
      .catch((error: unknown) => {
        if (active) {
          setRestoreError(
            error instanceof Error ? error.message : "Gagal memulihkan sesi.",
          );
        }
      })
      .finally(() => {
        if (active) setIsReady(true);
      });

    return () => {
      active = false;
      removeUnauthorizedHandler();
    };
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const response = await apiRequest<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(response.accessToken);

    try {
      setUser(await apiRequest<AuthUser>("/auth/me"));
    } catch (error) {
      setAccessToken(null);
      setUser(null);
      throw error;
    }
  }

  async function logout(): Promise<void> {
    try {
      try {
        await apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
      } catch (error) {
        if (!(error instanceof ApiRequestError) || error.statusCode !== 401) {
          throw error;
        }
        // The logout endpoint is guarded, so retry it with a refreshed token.
        const response = await apiRequest<{ accessToken: string }>("/auth/refresh", {
          method: "POST",
        });
        setAccessToken(response.accessToken);
        await apiRequest<{ message: string }>("/auth/logout", { method: "POST" });
      }
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, isReady, restoreError, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth must be used within AuthProvider");
  return auth;
}
