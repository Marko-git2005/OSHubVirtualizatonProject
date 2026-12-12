import { Route, Routes } from 'react-router-dom';
import TerminalApp from './TerminalApp.js';
import { AuthPage } from './auth/AuthPage.js';
import { ProtectedRoute } from './auth/ProtectedRoute.js';
import { ProfilePage } from './auth/ProfilePage.js';

export function App() {
  return <Routes>
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route element={<ProtectedRoute />}>
      <Route path="/" element={<TerminalApp />} />
      <Route path="/profile" element={<ProfilePage />} />
    </Route>
  </Routes>;
}
