import { useCallback, useEffect, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from './lib/api';
import { User, WorkspaceSnapshot } from './types';
import { AuthPortal } from './components/AuthPortal';
import { TeacherWorkspace } from './components/TeacherWorkspace';
import { StudentWorkspace } from './components/StudentWorkspace';

export default function App() {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!getAuthToken()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<WorkspaceSnapshot>('/api/workspace');
      setSnapshot(data);
    } catch (err: any) {
      setError(err.message);
      setAuthToken(null);
      setSnapshot(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getAuthToken()) {
      loadWorkspace();
    }
  }, [loadWorkspace]);

  const handleAuthenticated = async (_user: User) => {
    await loadWorkspace();
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setSnapshot(null);
  };

  if (!snapshot) {
    return (
      <>
        {error && (
          <div className="bg-red-50 border-b border-red-200 px-6 py-3 text-xs text-red-700 text-center">
            {error}
          </div>
        )}
        {loading ? (
          <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center text-sm text-slate-600">
            Loading Ms. Hung&apos;s English Class...
          </div>
        ) : (
          <AuthPortal onAuthenticated={handleAuthenticated} />
        )}
      </>
    );
  }

  if (snapshot.user.role === 'teacher') {
    return (
      <TeacherWorkspace
        snapshot={snapshot}
        onRefresh={loadWorkspace}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <StudentWorkspace
      snapshot={snapshot}
      onRefresh={loadWorkspace}
      onSignOut={handleSignOut}
    />
  );
}
