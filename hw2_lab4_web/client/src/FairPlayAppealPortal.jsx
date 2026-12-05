import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import AppealForm from './AppealForm.jsx';
import { AppealFormProvider } from './AppealFormContext.js';
import { computeMatrix } from './computeMatrix.js';
import { getDossier, postAppeal } from './dossierApi.js';
import { useAppealSlaTimer } from './hooks/useAppealSlaTimer.js';
import './FairPlayAppealPortal.css';

const metricDescriptions = {
  sanctionSeverity: 'Project demo rating for sanction severity (1-5).',
  evidenceStrength: 'Project demo rating for evidence strength (1-5).',
  precedentAlignment: 'Project demo rating for precedent alignment (1-5).',
};

const metricLabels = {
  sanctionSeverity: 'Sanction severity',
  evidenceStrength: 'Evidence strength',
  precedentAlignment: 'Precedent alignment',
};

function formatRemainingTime(remainingMs) {
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
  return days > 0 ? `${days}d ${clock}` : clock;
}

function AppealSlaPanel({ deadline, timer }) {
  return (
    <section className="sla-card" aria-labelledby="sla-title">
      <div className="sla-heading">
        <div>
          <p className="eyebrow">FIRST RESPONSE TARGET</p>
          <h2 id="sla-title">Appeal response SLA</h2>
        </div>
        <span className={`sla-status${timer.isExpired ? ' expired' : ''}`}>
          {timer.isExpired ? 'EXPIRED' : timer.isActive ? 'ACTIVE' : 'NOT STARTED'}
        </span>
      </div>
      {deadline === null || timer.remainingMs === null ? (
        <p className="sla-no-deadline" role="status">No submitted appeal or active SLA deadline is present in this demo dossier.</p>
      ) : timer.isExpired ? (
        <div className="sla-countdown expired" role="status">
          <strong>Expired</strong>
          <span aria-label="Time remaining">00:00:00</span>
        </div>
      ) : (
        <div className="sla-countdown">
          <span>Time remaining</span>
          <strong aria-label="Time remaining">{formatRemainingTime(timer.remainingMs)}</strong>
        </div>
      )}
      {deadline !== null && timer.remainingMs !== null && (
        <p className="sla-clock-note">Countdown uses the absolute UTC deadline and this device's clock. No server clock offset is configured.</p>
      )}
    </section>
  );
}

function DossierNotFound() {
  return (
    <section className="dossier-message" role="alert" aria-labelledby="dossier-not-found-title">
      <p className="eyebrow">DOSSIER NOT FOUND</p>
      <h1 id="dossier-not-found-title">404 - Dossier not found</h1>
      <p>This URL does not match an available player dossier.</p>
      <Link className="text-link" to="/dossier/himass">Open the Himass demo dossier</Link>
    </section>
  );
}

function DossierLoadError({ error, onRetry }) {
  return (
    <section className="dossier-message" role="alert" aria-labelledby="dossier-load-error-title">
      <p className="eyebrow">DOSSIER UNAVAILABLE</p>
      <h1 id="dossier-load-error-title">Could not load this dossier</h1>
      <p>{error.message}</p>
      <button className="retry-button" type="button" onClick={onRetry}>Retry loading dossier</button>
    </section>
  );
}

function MatrixTable({ matrix }) {
  if (matrix.unavailable) {
    return <p className="matrix-unavailable" role="status">Matrix unavailable: {matrix.reason}</p>;
  }

  return (
    <>
      <div className="matrix-result" aria-live="polite">
        <div>
          <span className="result-label">Demo score</span>
          <strong>{matrix.score.toFixed(1)} <span>/ 5</span></strong>
        </div>
        <div>
          <span className="result-label">Example band from the project formula</span>
          <strong className="result-band">{matrix.label}</strong>
        </div>
      </div>
      <div className="table-scroll">
        <table className="matrix-table" aria-label="Demo inputs for the Disproportionality Matrix">
          <caption>Demo inputs used to calculate this matrix</caption>
          <thead>
            <tr>
              <th scope="col">Criterion</th>
              <th scope="col">Rating</th>
              <th scope="col">Meaning</th>
            </tr>
          </thead>
          <tbody>
            {matrix.metrics.map(({ key, value }) => (
              <tr key={key}>
                <th scope="row">{metricLabels[key]}</th>
                <td>{value} / 5</td>
                <td>{metricDescriptions[key]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function FairPlayAppealPortal() {
  const { playerID = '' } = useParams();
  const canonicalPlayerID = playerID.toLowerCase();
  const [loadRecord, setLoadRecord] = useState(null);
  const [retryNumber, setRetryNumber] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoadRecord({ playerID: canonicalPlayerID, status: 'loading' });
    getDossier(canonicalPlayerID, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setLoadRecord({ playerID: canonicalPlayerID, status: 'loaded', data });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadRecord({ playerID: canonicalPlayerID, status: 'error', error });
      });
    return () => controller.abort();
  }, [canonicalPlayerID, retryNumber]);

  const currentLoad = loadRecord?.playerID === canonicalPlayerID
    ? loadRecord
    : { status: 'loading' };
  const dossierData = currentLoad.status === 'loaded' ? currentLoad.data.dossier : null;
  const latestAppeal = currentLoad.status === 'loaded' ? currentLoad.data.latestAppeal : null;
  const matrix = useMemo(() => computeMatrix(dossierData), [dossierData]);
  const slaDeadline = latestAppeal?.slaExpiresAt ?? dossierData?.slaExpiresAt ?? null;
  const slaTimer = useAppealSlaTimer(slaDeadline);

  async function handleAppealSubmit(payload) {
    const result = await postAppeal(payload);
    setLoadRecord((current) => {
      if (current?.playerID !== payload.playerID || current.status !== 'loaded') return current;
      return {
        ...current,
        data: {
          ...current.data,
          dossier: { ...current.data.dossier, slaExpiresAt: result.appeal.slaExpiresAt },
          latestAppeal: result.appeal,
        },
      };
    });
    return result;
  }

  function retryDossierLoad() {
    setRetryNumber((current) => current + 1);
  }

  const isNotFound = currentLoad.status === 'error'
    && ['DOSSIER_NOT_FOUND', 'INVALID_PLAYER_ID'].includes(currentLoad.error.code);

  return (
    <AppealFormProvider playerID={canonicalPlayerID}>
    <div className="portal-shell">
      <aside className="portal-sidebar">
        <Link className="portal-brand" to="/dossier/himass" aria-label="Fair-Play Tribunal home">
          <span className="brand-mark" aria-hidden="true">FP</span>
          <span>Fair-Play<br />Tribunal</span>
        </Link>
        <div className="sidebar-caption">PLAYER DOSSIERS <span>DEMO</span></div>
        <nav className="dossier-nav" aria-label="Player dossiers">
          <NavLink to="/dossier/himass" className={({ isActive }) => `dossier-nav-link${isActive ? ' active' : ''}`}>
            <span className="nav-initials" aria-hidden="true">H</span>
            <span><strong>Himass</strong><small>Demo profile</small></span>
            <span className="active-marker" aria-hidden="true" />
          </NavLink>
          <NavLink to="/dossier/tanvuu" className={({ isActive }) => `dossier-nav-link${isActive ? ' active' : ''}`}>
            <span className="nav-initials" aria-hidden="true">T</span>
            <span><strong>TanVuu</strong><small>Demo profile</small></span>
            <span className="active-marker" aria-hidden="true" />
          </NavLink>
        </nav>
        <div className="sidebar-note">
          <span className="note-dot" />
          <p>Demo interface<br /><strong>No real case data</strong></p>
        </div>
      </aside>

      <main className="portal-main">
        <header className="portal-topbar">
          <span>APPEAL REVIEW WORKSPACE</span>
          <span className="demo-pill"><span className="note-dot" /> DEMO DATA</span>
        </header>
        {currentLoad.status === 'loading' && (
          <section className="dossier-message" role="status" aria-label="Loading dossier">
            <p className="eyebrow">PLAYER DOSSIER</p>
            <h1>Loading dossier...</h1>
            <p>Retrieving the saved dossier and appeal deadline.</p>
          </section>
        )}
        {currentLoad.status === 'error' && (isNotFound
          ? <DossierNotFound />
          : <DossierLoadError error={currentLoad.error} onRetry={retryDossierLoad} />)}
        {currentLoad.status === 'loaded' && dossierData && (
          <article className="dossier-content" key={dossierData.playerID}>
            <div className="dossier-heading">
              <div>
                <p className="eyebrow">PLAYER DOSSIER <span>·</span> {dossierData.playerID.toUpperCase()}</p>
                <h1>{dossierData.displayName}</h1>
                <p className="heading-subtitle">Appeal review overview</p>
              </div>
              <span className="demo-badge">DEMO PROFILE</span>
            </div>

            <section className="demo-disclosure" aria-label="Demo data notice">
              <span className="disclosure-icon" aria-hidden="true">i</span>
              <p><strong>Demo data only.</strong> No allegation, sanction, event, team, or real evidence has been supplied for this player. The matrix ratings below are synthetic interface examples and are not a finding or conclusion about Himass or TanVuu.</p>
            </section>

            <AppealSlaPanel deadline={slaDeadline} timer={slaTimer} />

            <section className="matrix-card" aria-labelledby="matrix-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">PROJECT-DEFINED HEURISTIC</p>
                  <h2 id="matrix-title">Disproportionality Matrix</h2>
                </div>
                <span className="scale-tag">SCALE 1-5</span>
              </div>
              <p className="matrix-intro">This demonstration formula uses only the selected dossier's three ratings. It is a project choice, not an official esports standard.</p>
              <div className="formula-box">
                <span>DEMO FORMULA</span>
                <code>(severity + (6 - evidence) + (6 - precedent)) / 3</code>
              </div>
              <MatrixTable matrix={matrix} />
              <p className="threshold-note"><strong>Example bands:</strong> 4.0+ High disparity | 3.0-3.9 Review | below 3.0 Lower disparity. Bands describe the demo formula output only.</p>
            </section>
            <AppealForm onValidSubmit={handleAppealSubmit} pendingAppeal={latestAppeal} />
          </article>
        )}
        <footer className="portal-footer">Fair-Play Appeal Tribunal <span>·</span> Demonstration interface</footer>
      </main>
    </div>
    </AppealFormProvider>
  );
}
