import { useAppealForm } from './AppealFormContext.js';

const fieldOrder = ['appellantName', 'contactEmail', 'grounds', 'requestedOutcome', 'evidenceUrls'];

export default function AppealForm({ onValidSubmit, pendingAppeal = null }) {
  const {
    playerID,
    values,
    fieldErrors,
    isValid,
    touched,
    submitAttempted,
    status,
    submissionError,
    submittedAppeal,
    isSubmitting,
    updateField,
    markFieldTouched,
    markSubmitAttempted,
    setFormStatus,
    preparePayload,
    beginSubmission,
    finishSubmission,
    setSubmissionSuccess,
    setSubmissionFailure,
  } = useAppealForm();

  const getFieldError = (fieldName) => fieldErrors[fieldName] ?? submissionError?.fieldErrors?.[fieldName];
  const showError = (fieldName) => Boolean(getFieldError(fieldName)
    && (touched[fieldName] || submitAttempted || status === 'error'));
  const hasPendingAppeal = ['submitted', 'under_review'].includes(pendingAppeal?.status);
  const isFormLocked = isSubmitting || status === 'success' || hasPendingAppeal;
  const describedBy = (fieldName, hintID) => [hintID, showError(fieldName) ? `${fieldName}-error` : null].filter(Boolean).join(' ');

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || status === 'success') return;
    markSubmitAttempted();

    if (!isValid) {
      setFormStatus('invalid');
      const firstInvalidField = fieldOrder.find((fieldName) => fieldErrors[fieldName]);
      if (firstInvalidField) document.getElementById(firstInvalidField)?.focus();
      return;
    }

    const payload = preparePayload();
    if (!onValidSubmit || !beginSubmission()) return;
    try {
      const result = await onValidSubmit(payload);
      setSubmissionSuccess(result?.appeal ?? result ?? null);
    } catch (error) {
      setSubmissionFailure(error);
      const firstServerInvalidField = fieldOrder.find((fieldName) => error?.fieldErrors?.[fieldName]);
      if (firstServerInvalidField) document.getElementById(firstServerInvalidField)?.focus();
    } finally {
      finishSubmission();
    }
  }

  function renderError(fieldName) {
    if (!showError(fieldName)) return null;
    return <span className="appeal-field-error" id={`${fieldName}-error`}>{getFieldError(fieldName)}</span>;
  }

  return (
    <section className="appeal-card" aria-labelledby="appeal-form-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">APPEAL SUBMISSION</p>
          <h2 id="appeal-form-title">Prepare an appeal</h2>
        </div>
        <span className="scale-tag">FOR {playerID.toUpperCase()}</span>
      </div>
      <p className="appeal-intro">Complete the fields below. Your draft stays with this player while you switch between dossiers.</p>

      <form className="appeal-form" noValidate onSubmit={handleSubmit}>
        {status === 'invalid' && (
          <p className="appeal-form-summary" role="alert">Some fields need attention. Focus has moved to the first invalid field.</p>
        )}
        {status === 'submitting' && (
          <p className="appeal-form-pending" role="status">Sending appeal for {playerID}...</p>
        )}
        {status === 'error' && (
          <div className="appeal-form-summary" role="alert">
            <p>{submissionError?.message ?? 'The appeal could not be sent. Check the connection and retry.'}</p>
            {Object.entries(submissionError?.fieldErrors ?? {}).map(([field, message]) => (
              <p key={field}><strong>{field}:</strong> {message}</p>
            ))}
          </div>
        )}
        {status === 'success' && (
          <p className="appeal-form-success" role="status">
            Appeal submitted successfully for {playerID}. Reference: <code>{submittedAppeal?.appealID ?? 'recorded'}</code>
          </p>
        )}
        {status !== 'success' && hasPendingAppeal && (
          <p className="appeal-form-success" role="status">
            An appeal is already pending for {playerID}. Reference: <code>{pendingAppeal.appealID}</code>
          </p>
        )}

        <div className="appeal-field">
          <label htmlFor="appellantName">Appellant name</label>
          <input
            id="appellantName"
            name="appellantName"
            required
            disabled={isFormLocked}
            autoComplete="name"
            value={values.appellantName}
            aria-describedby={describedBy('appellantName', 'appellantName-hint')}
            aria-invalid={showError('appellantName')}
            onChange={(event) => updateField('appellantName', event.target.value)}
            onBlur={() => markFieldTouched('appellantName')}
          />
          <span className="appeal-field-hint" id="appellantName-hint">2-80 characters</span>
          {renderError('appellantName')}
        </div>

        <div className="appeal-field">
          <label htmlFor="contactEmail">Contact email</label>
          <input
            id="contactEmail"
            name="contactEmail"
            type="email"
            required
            disabled={isFormLocked}
            autoComplete="email"
            value={values.contactEmail}
            aria-describedby={describedBy('contactEmail', 'contactEmail-hint')}
            aria-invalid={showError('contactEmail')}
            onChange={(event) => updateField('contactEmail', event.target.value)}
            onBlur={() => markFieldTouched('contactEmail')}
          />
          <span className="appeal-field-hint" id="contactEmail-hint">Used for a response to this appeal</span>
          {renderError('contactEmail')}
        </div>

        <div className="appeal-field">
          <label htmlFor="grounds">Grounds for appeal</label>
          <textarea
            id="grounds"
            name="grounds"
            required
            disabled={isFormLocked}
            rows="4"
            value={values.grounds}
            aria-describedby={describedBy('grounds', 'grounds-hint')}
            aria-invalid={showError('grounds')}
            onChange={(event) => updateField('grounds', event.target.value)}
            onBlur={() => markFieldTouched('grounds')}
          />
          <span className="appeal-field-hint" id="grounds-hint">50-2000 characters</span>
          {renderError('grounds')}
        </div>

        <div className="appeal-field">
          <label htmlFor="requestedOutcome">Requested outcome</label>
          <textarea
            id="requestedOutcome"
            name="requestedOutcome"
            required
            disabled={isFormLocked}
            rows="3"
            value={values.requestedOutcome}
            aria-describedby={describedBy('requestedOutcome', 'requestedOutcome-hint')}
            aria-invalid={showError('requestedOutcome')}
            onChange={(event) => updateField('requestedOutcome', event.target.value)}
            onBlur={() => markFieldTouched('requestedOutcome')}
          />
          <span className="appeal-field-hint" id="requestedOutcome-hint">20-500 characters</span>
          {renderError('requestedOutcome')}
        </div>

        <div className="appeal-field">
          <label htmlFor="evidenceUrls">Evidence links (optional)</label>
          <textarea
            id="evidenceUrls"
            name="evidenceUrls"
            disabled={isFormLocked}
            rows="3"
            value={values.evidenceUrls.join('\n')}
            aria-describedby={describedBy('evidenceUrls', 'evidenceUrls-hint')}
            aria-invalid={showError('evidenceUrls')}
            onChange={(event) => updateField('evidenceUrls', event.target.value.split(/\r?\n/).map((url) => url.trim()).filter(Boolean))}
            onBlur={() => markFieldTouched('evidenceUrls')}
          />
          <span className="appeal-field-hint" id="evidenceUrls-hint">Up to 5 absolute HTTP or HTTPS URLs, one per line</span>
          {renderError('evidenceUrls')}
        </div>

        <button className="appeal-submit-button" type="submit" disabled={isFormLocked}>
          {isSubmitting ? 'Sending appeal...' : (status === 'success' || hasPendingAppeal) ? 'Appeal pending' : 'Submit appeal'}
        </button>
      </form>
    </section>
  );
}
