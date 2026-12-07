import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { Mail, Lock, LogIn, Sparkles } from 'lucide-react';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { useAuth } from '../context/AuthContext';

import { API_URL } from '../config/api';

export default function Login() {
  const navigate = useNavigate();
  const { setAuthUser } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth <= 640 : false);

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 640);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    setError('');
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        email: 'aarav.sharma@studymate.ac.in',
        password: 'StudyMate@2026'
      }, { withCredentials: true, timeout: 8000 });

      if (response.data.success && response.data.user) {
        setAuthUser(response.data.user, response.data.token);
        navigate('/app/dashboard');
      } else {
        throw new Error(response.data.message || 'Demo login failed');
      }
    } catch (err) {
      console.warn('Backend waking or demo login network note:', err.message);
      // Instant resilient student demo access fallback
      const guestDemoUser = {
        _id: 'demo_guest_aarav_sharma',
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: 'aarav.sharma@studymate.ac.in',
        userType: 'student'
      };
      localStorage.setItem('user', JSON.stringify(guestDemoUser));
      if (setAuthUser) {
        setAuthUser(guestDemoUser);
      }
      navigate('/app/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.email || !formData.password) {
      setError('All fields are required');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        email: formData.email,
        password: formData.password
      }, { withCredentials: true });

      if (response.data.success) {
        if (response.data.user) {
          setAuthUser(response.data.user, response.data.token);
        }
        navigate('/app/dashboard');
      }
    } catch (err) {
      const serverMsg = err.response?.data?.error || 
                        (Array.isArray(err.response?.data?.errors) ? err.response.data.errors[0] : null) || 
                        err.response?.data?.message || 
                        'Login failed. Please try again.';
      setError(serverMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      backgroundColor: 'var(--bg-primary)', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      padding: '20px'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '450px',
        backgroundColor: 'var(--bg-secondary)',
        border: '2px solid #3b82f6',
        borderRadius: '16px',
        padding: isMobile ? '24px 16px' : '40px 32px',
        boxShadow: '0 10px 25px rgba(59, 130, 246, 0.1)'
      }}>
        <h1 style={{ 
          fontSize: '28px', 
          fontWeight: 'bold', 
          color: '#3b82f6', 
          textAlign: 'center',
          marginBottom: '20px'
        }}>
          Log in
        </h1>

        {/* One-Click Demo Student Access */}
        <div style={{
          marginBottom: '24px',
          padding: '16px',
          backgroundColor: 'rgba(59, 130, 246, 0.08)',
          border: '1px dashed #3b82f6',
          borderRadius: '12px',
          textAlign: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '6px' }}>
            <Sparkles style={{ width: '18px', height: '18px', color: '#3b82f6' }} />
            <span style={{ fontSize: '14px', fontWeight: '600', color: '#3b82f6' }}>Instant Demo Access</span>
          </div>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '12px', lineHeight: 1.4 }}>
            Explore full student analytics, Obsidian graph & study rooms instantly:
          </p>
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px 16px',
              backgroundColor: '#3b82f6',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '600',
              fontSize: '14px',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 2px 8px rgba(59, 130, 246, 0.3)'
            }}
          >
            <Sparkles style={{ width: '16px', height: '16px' }} />
            <span>⚡ One-Click Demo Student Login</span>
          </button>
        </div>

        {error && (
          <div style={{ 
            backgroundColor: '#fee2e2', 
            border: '1px solid #ef4444', 
            color: '#dc2626', 
            padding: '12px', 
            borderRadius: '8px', 
            marginBottom: '20px',
            fontSize: '14px'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '16px', fontWeight: '500', color: 'var(--text-primary)', marginBottom: '8px' }}>
              Email Address
            </label>
            <div style={{ position: 'relative' }}>
              <Mail style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', width: '20px', height: '20px', color: '#3b82f6' }} />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="abcdef@gmail.com"
                style={{
                  width: '100%',
                  padding: '12px 12px 12px 44px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid #3b82f6',
                  borderRadius: '8px',
                  color: 'var(--text-primary)',
                  fontSize: '16px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Password */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', fontSize: '16px', fontWeight: '500', color: 'var(--text-primary)', marginBottom: '8px' }}>
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <Lock style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', width: '20px', height: '20px', color: '#3b82f6' }} />
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                style={{
                  width: '100%',
                  padding: '12px 12px 12px 44px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid #3b82f6',
                  borderRadius: '8px',
                  color: 'var(--text-primary)',
                  fontSize: '16px',
                  outline: 'none',
                  boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* Continue with Google */}
          <div style={{ marginBottom: '16px', width: '100%' }}>
            <GoogleAuthButton
              label="Continue with Google"
              onSuccessNavigate={() => navigate('/app/dashboard')}
              onError={(msg) => setError(msg)}
            />
          </div>

          {/* OR Divider */}
          <div style={{ display: 'flex', alignItems: 'center', margin: '20px 0' }}>
            <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
            <span style={{ padding: '0 12px', color: 'var(--text-secondary)', fontSize: '15px' }}>OR</span>
            <div style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-color)' }}></div>
          </div>

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '14px',
              background: loading ? 'var(--bg-card)' : 'linear-gradient(to right, #3b82f6, #06b6d4)',
              border: 'none',
              borderRadius: '8px',
              color: 'white',
              fontSize: '16px',
              fontWeight: '600',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}
          >
            <LogIn style={{ width: '20px', height: '20px' }} />
            {loading ? 'Logging in...' : 'Continue'}
          </button>
        </form>

        {/* Signup Link */}
        <p style={{ textAlign: 'center', marginTop: '24px', color: 'var(--text-secondary)', fontSize: '15px' }}>
          Don't have an account?{' '}
          <Link to="/signup" style={{ color: '#3b82f6', textDecoration: 'none', fontWeight: '500' }}>
            Sign up
          </Link>
        </p>

        {/* Terms */}
        <p style={{ textAlign: 'center', marginTop: '16px', color: 'var(--text-secondary)', fontSize: '13px' }}>
          By continuing, you agree to StudyMate's{' '}
          <Link to="/terms" style={{ color: '#3b82f6', textDecoration: 'none' }}>Terms of Service</Link>
          {' '}and{' '}
          <Link to="/privacy" style={{ color: '#3b82f6', textDecoration: 'none' }}>Privacy Policy</Link>
        </p>
      </div>
    </div>
  );
}
