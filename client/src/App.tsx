import { Route, Routes } from 'react-router-dom';
import TerminalApp from './TerminalApp.js';
import { AuthCallback } from './auth/AuthCallback.js';
import { AuthPage } from './auth/AuthPage.js';
import { ProtectedRoute } from './auth/ProtectedRoute.js';
import { ResetPasswordPage } from './auth/ResetPasswordPage.js';
import { ProfilePage } from './auth/ProfilePage.js';

export function App() {
  return <Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/forgot-password" element={<AuthPage mode="forgot" />} />
    <Route path="/auth/callback" element={<AuthCallback />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/" element={<TerminalApp />} />
      <Route path="/profile" element={<ProfilePage />} />
    </Route>
  </Routes>;
}
