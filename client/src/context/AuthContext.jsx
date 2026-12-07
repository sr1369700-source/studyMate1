import { createContext, useState, useEffect, useContext } from 'react';
import { checkSession, login as loginApi, googleLogin as googleLoginApi, logout as logoutApi, TOKEN_STORAGE_KEY } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkSessionStatus();
  }, []);

  const checkSessionStatus = async () => {
    try {
      const response = await checkSession();
      if (response.data.success && response.data.isLoggedIn) {
        setUser(response.data.user);
        setIsLoggedIn(true);
      } else {
        setUser(null);
        setIsLoggedIn(false);
      }
    } catch (error) {
      console.error('Error checking session:', error);
      setUser(null);
      setIsLoggedIn(false);
    } finally {
      setLoading(false);
    }
  };

  const setAuthUser = (userData, token) => {
    setUser(userData);
    setIsLoggedIn(Boolean(userData));
    if (userData) {
      localStorage.setItem('user', JSON.stringify(userData));
    } else {
      localStorage.removeItem('user');
    }
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  };

  const login = async (email, password) => {
    try {
      const response = await loginApi(email, password);
      if (response.data.success) {
        setAuthUser(response.data.user, response.data.token);
        return { success: true };
      }
      return { success: false, errors: response.data.errors };
    } catch (error) {
      return { 
        success: false, 
        errors: error.response?.data?.errors || ['An error occurred during login'] 
      };
    }
  };

  const googleLogin = async (googlePayload) => {
    try {
      const response = await googleLoginApi(googlePayload);
      if (response.data.success) {
        setAuthUser(response.data.user, response.data.token);
        return { success: true };
      }
      return {
        success: false,
        errors: response.data.errors || [response.data.message || 'Google sign-in failed']
      };
    } catch (error) {
      console.error('Error logging in with Google:', error);
      return {
        success: false,
        errors: error.response?.data?.errors || [error.response?.data?.message || 'Error during Google sign-in']
      };
    }
  };

  const logout = async () => {
    try {
      await logoutApi();
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem('user');
      setUser(null);
      setIsLoggedIn(false);
      return { success: true };
    } catch (error) {
      console.error('Error logging out:', error);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem('user');
      setUser(null);
      setIsLoggedIn(false);
      return { success: false };
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoggedIn, loading, login, googleLogin, logout, checkSessionStatus, setAuthUser }}>
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
