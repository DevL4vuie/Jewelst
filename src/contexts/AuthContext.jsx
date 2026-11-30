import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase, createEphemeralSupabaseClient } from '../lib/supabase';

const AuthContext = createContext(null);

const mapAuthUser = (authUser) => ({
  id: authUser.id,
  email: authUser.email,
  full_name: authUser.user_metadata?.full_name || authUser.email,
  role: authUser.user_metadata?.role || 'Admin'
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, check for an existing Supabase session
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        setUser(mapAuthUser(session.user));
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    supabase.auth.getSession()
      .then(({ data: { session }, error }) => {
        if (!active) return;
        if (error) {
          console.error('Failed to restore authentication session:', error);
        }
        setUser(session?.user ? mapAuthUser(session.user) : null);
        setLoading(false);
      })
      .catch((error) => {
        if (!active) return;
        console.error('Failed to restore authentication session:', error);
        setLoading(false);
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    if (!supabase) {
      return { success: false, error: 'Authentication service is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.' };
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setLoading(false);
        return { success: false, error: error.message };
      }
      if (data?.user) {
        setLoading(false);
        return { success: true };
      }
      setLoading(false);
      return { success: false, error: 'Login failed. Please try again.' };
    } catch (err) {
      setLoading(false);
      return { success: false, error: err.message || 'An unexpected error occurred.' };
    }
  };

  const logout = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (e) {
        console.warn('Logout error:', e);
      }
    }
    setUser(null);
  };

  /**
   * Creates a new staff account in Supabase Auth using an isolated client
   * so the currently signed-in admin's session is preserved.
   */
  const createStaffAccount = async ({ full_name, email, password, role }) => {
    const ephemeral = createEphemeralSupabaseClient();
    if (!ephemeral) {
      return { success: false, error: 'Authentication service is not configured.' };
    }

    try {
      const { data, error } = await ephemeral.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: full_name.trim(),
            role
          }
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { success: false, error: 'An account with this email already exists.' };
      }

      if (!data?.user) {
        return { success: false, error: 'Failed to create staff account.' };
      }

      return {
        success: true,
        needsConfirmation: !data.session,
        user: {
          id: data.user.id,
          email: data.user.email || email.trim(),
          full_name: full_name.trim(),
          role,
          status: data.session ? 'Active' : 'Pending Confirmation'
        }
      };
    } catch (err) {
      return { success: false, error: err.message || 'An unexpected error occurred.' };
    }
  };

  /**
   * Verifies the current password and updates the authenticated user's password.
   */
  const changePassword = async (currentPassword, newPassword) => {
    if (!supabase || !user?.email) {
      return { success: false, error: 'You must be signed in to change your password.' };
    }
    if (!currentPassword) {
      return { success: false, error: 'Please enter your current password.' };
    }
    if (!newPassword || newPassword.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }

    const ephemeral = createEphemeralSupabaseClient();
    if (!ephemeral) {
      return { success: false, error: 'Authentication service is not configured.' };
    }

    try {
      const { error: verifyError } = await ephemeral.auth.signInWithPassword({
        email: user.email,
        password: currentPassword
      });

      if (verifyError) {
        return { success: false, error: 'Current password is incorrect.' };
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) {
        return { success: false, error: updateError.message };
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: err.message || 'Failed to update password.' };
    }
  };

  const isAdmin = user?.role === 'Admin';
  const isCashier = user?.role === 'Cashier';

  return (
    <AuthContext.Provider value={{ user, login, logout, createStaffAccount, changePassword, isAdmin, isCashier, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
