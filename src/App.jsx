import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthProvider.jsx';
import { Login } from './auth/Login.jsx';
import { ProtectedRoute } from './auth/ProtectedRoute.jsx';
import { useAuth } from './auth/useAuth.js';

function WorkspacePlaceholder() {
  const { user, signOut } = useAuth();
  return (
    <div style={{ padding: 32 }}>
      <h1>Notes</h1>
      <p>Signed in as {user?.email}</p>
      <button type="button" className="btn" onClick={signOut}>
        Sign out
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <WorkspacePlaceholder />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
