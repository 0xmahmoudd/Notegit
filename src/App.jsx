import { Navigate, Route, Routes } from 'react-router-dom';
import { isSupabaseConfigured } from './lib/supabase.js';

export default function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <div style={{ padding: 32 }}>
            <h1>Notes</h1>
            <p>Supabase configured: {String(isSupabaseConfigured)}</p>
          </div>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
