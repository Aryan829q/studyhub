'use client';

import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';

export default function Auth({ onLoginSuccess }: { onLoginSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    if (isSignUp) {
      // 1. Register User in Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) {
        setErrorMsg(error.message);
        setLoading(false);
        return;
      }

      // 2. Add profile entry to 'profiles' table
      if (data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .insert([{ id: data.user.id, username: username || email.split('@')[0], role: 'Student' }]);

        if (profileError) setErrorMsg(profileError.message);
        else onLoginSuccess();
      }
    } else {
      // Login User
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) setErrorMsg(error.message);
      else onLoginSuccess();
    }
    setLoading(false);
  };

  return (
    <div className="max-w-md mx-auto mt-20 p-8 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl text-white">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-indigo-400">StudyHub</h1>
        <p className="text-slate-400 text-sm mt-1">
          {isSignUp ? 'Create your engineering student account' : 'Welcome back! Log in to continue'}
        </p>
      </div>

      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg mb-4 text-xs">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleAuth} className="space-y-4">
        {isSignUp && (
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Username</label>
            <input
              type="text"
              required
              placeholder="e.g. aryan"
              className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500 transition text-sm"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Email</label>
          <input
            type="email"
            required
            placeholder="student@college.edu"
            className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500 transition text-sm"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-slate-400 mb-1">Password</label>
          <input
            type="password"
            required
            placeholder="••••••••"
            className="w-full p-3 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-indigo-500 transition text-sm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 mt-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 transition font-semibold text-sm shadow-lg shadow-indigo-600/30"
        >
          {loading ? 'Connecting...' : isSignUp ? 'Sign Up' : 'Log In'}
        </button>
      </form>

      <div className="mt-6 text-center border-t border-slate-800 pt-4">
        <button
          onClick={() => setIsSignUp(!isSignUp)}
          className="text-xs text-indigo-400 hover:text-indigo-300 transition"
        >
          {isSignUp ? 'Already have an account? Log in' : "Don't have an account? Sign up"}
        </button>
      </div>
    </div>
  );
}