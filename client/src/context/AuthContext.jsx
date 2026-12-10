import {
  createContext,
  useContext,
  useState,
  useEffect
} from "react";

import API, { setAuthToken } from "../services/api";

const AuthContext = createContext();

const AUTH_EXEMPT_401_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/verify-password",
  "/auth/me"
];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const interceptorId = API.interceptors.response.use(
      (response) => response,
      (error) => {
        const requestUrl = error.config?.url || "";
        const isExempt = AUTH_EXEMPT_401_PATHS.some((path) =>
          requestUrl.includes(path)
        );

        if (error.response?.status === 401 && !isExempt) {
          setAuthToken(null);
          setUser(null);
        }

        return Promise.reject(error);
      }
    );

    const checkUser = async () => {
      try {
        const response = await API.get("/auth/me");
        setUser(response.data.user);
      } catch {
        setAuthToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkUser();

    return () => {
      API.interceptors.response.eject(interceptorId);
    };
  }, []);

  const login = async (email, password) => {
    try {
      const response = await API.post("/auth/login", {
        email,
        password
      });

      if (response.data.token) {
        setAuthToken(response.data.token);
      }

      setUser(response.data.user);
      return response.data;
    } catch (error) {
      throw new Error(
        error.response?.data?.message || "Login failed",
        { cause: error }
      );
    }
  };

  const register = async (name, email, password) => {
    try {
      const response = await API.post("/auth/register", {
        name,
        email,
        password
      });

      const loginResponse = await API.post("/auth/login", {
        email,
        password
      });

      if (loginResponse.data.token) {
        setAuthToken(loginResponse.data.token);
      }

      setUser(loginResponse.data.user);
      return response.data;
    } catch (error) {
      throw new Error(
        error.response?.data?.message || "Registration failed",
        { cause: error }
      );
    }
  };

  // Verify the existing login password
  const verifyPassword = async (password) => {
    try {
      const response = await API.post("/auth/verify-password", {
        password
      });

      return response.data.verified;
    } catch (error) {
      throw new Error(
        error.response?.data?.message ||
        "Password verification failed",
        { cause: error }
      );
    }
  };

  const logout = async () => {
    try {
      await API.post("/auth/logout");
    } catch (error) {
      if (error.response?.status !== 401) {
        throw new Error(
          error.response?.data?.message || "Logout failed",
          { cause: error }
        );
      }
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        verifyPassword
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
