import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider.jsx';
import { Login } from './auth/Login.jsx';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { NoteWorkspace } from './notes/NoteWorkspace.jsx';
import { SettingsProvider } from './settings/SettingsContext.jsx';

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <NoteWorkspace />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SettingsProvider>
    </AuthProvider>
  );
}
