import { Navigate, Route, Routes } from 'react-router-dom';
import FairPlayAppealPortal from './FairPlayAppealPortal.jsx';

function NotFoundPage() {
  return (
    <main className="not-found-page">
      <p className="eyebrow">FAIR-PLAY APPEAL TRIBUNAL</p>
      <h1>404 · Page not found</h1>
      <p>This address does not match a tribunal page.</p>
      <a href="/dossier/himass">Open the Himass demo dossier</a>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dossier/himass" replace />} />
      <Route path="/dossier/:playerID" element={<FairPlayAppealPortal />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
