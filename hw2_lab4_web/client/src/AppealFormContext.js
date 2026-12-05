import { createContext, createElement, useContext, useRef, useState } from 'react';
import { buildAppealPayload, validateAppeal } from './appealValidation.js';

const AppealFormContext = createContext(null);
const editableFields = new Set([
  'appellantName',
  'contactEmail',
  'grounds',
  'requestedOutcome',
  'evidenceUrls',
]);

function makeEmptyDraft() {
  return {
    appellantName: '',
    contactEmail: '',
    grounds: '',
    requestedOutcome: '',
    evidenceUrls: [],
  };
}

export function AppealFormProvider({ playerID, children }) {
  const canonicalPlayerID = typeof playerID === 'string' ? playerID.toLowerCase() : '';
  const [draftsByPlayer, setDraftsByPlayer] = useState({});
  const [touchedByPlayer, setTouchedByPlayer] = useState({});
  const [submitAttemptedByPlayer, setSubmitAttemptedByPlayer] = useState({});
  const [submissionByPlayer, setSubmissionByPlayer] = useState({});
  const [submittingByPlayer, setSubmittingByPlayer] = useState({});
  const activeSubmissions = useRef(new Set());

  const values = {
    playerID: canonicalPlayerID,
    ...makeEmptyDraft(),
    ...(draftsByPlayer[canonicalPlayerID] ?? {}),
    playerID: canonicalPlayerID,
  };
  // Errors are derived synchronously from the current route's values on render.
  const validation = validateAppeal(values);
  const touched = touchedByPlayer[canonicalPlayerID] ?? {};
  const submitAttempted = Boolean(submitAttemptedByPlayer[canonicalPlayerID]);
  const submission = submissionByPlayer[canonicalPlayerID] ?? { status: 'editing' };
  const isSubmitting = Boolean(submittingByPlayer[canonicalPlayerID]);

  function updateField(fieldName, value) {
    if (!editableFields.has(fieldName)) return;
    setDraftsByPlayer((current) => ({
      ...current,
      [canonicalPlayerID]: { ...current[canonicalPlayerID], [fieldName]: value },
    }));
    setTouchedByPlayer((current) => ({
      ...current,
      [canonicalPlayerID]: { ...current[canonicalPlayerID], [fieldName]: true },
    }));
    setSubmissionByPlayer((current) => ({ ...current, [canonicalPlayerID]: { status: 'editing' } }));
  }

  function markFieldTouched(fieldName) {
    if (!editableFields.has(fieldName)) return;
    setTouchedByPlayer((current) => ({
      ...current,
      [canonicalPlayerID]: { ...current[canonicalPlayerID], [fieldName]: true },
    }));
  }

  function markSubmitAttempted() {
    setSubmitAttemptedByPlayer((current) => ({ ...current, [canonicalPlayerID]: true }));
  }

  function setFormStatus(nextStatus) {
    setSubmissionByPlayer((current) => ({ ...current, [canonicalPlayerID]: { status: nextStatus } }));
  }

  function beginSubmission() {
    if (activeSubmissions.current.has(canonicalPlayerID)) return false;
    activeSubmissions.current.add(canonicalPlayerID);
    setSubmittingByPlayer((current) => ({ ...current, [canonicalPlayerID]: true }));
    setSubmissionByPlayer((current) => ({ ...current, [canonicalPlayerID]: { status: 'submitting' } }));
    return true;
  }

  function finishSubmission() {
    activeSubmissions.current.delete(canonicalPlayerID);
    setSubmittingByPlayer((current) => ({ ...current, [canonicalPlayerID]: false }));
  }

  function setSubmissionSuccess(appeal) {
    setSubmissionByPlayer((current) => ({ ...current, [canonicalPlayerID]: { status: 'success', appeal } }));
  }

  function setSubmissionFailure(error) {
    setSubmissionByPlayer((current) => ({
      ...current,
      [canonicalPlayerID]: {
        status: 'error',
        error: {
          message: error?.message || 'The appeal could not be sent. Check the connection and retry.',
          fieldErrors: error?.fieldErrors ?? {},
        },
      },
    }));
  }

  function preparePayload() {
    return buildAppealPayload(canonicalPlayerID, values);
  }

  const contextValue = {
    playerID: canonicalPlayerID,
    values,
    fieldErrors: validation.errors,
    isValid: validation.isValid,
    touched,
    submitAttempted,
    status: submission.status,
    submissionError: submission.error ?? null,
    submittedAppeal: submission.appeal ?? null,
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
  };

  return createElement(AppealFormContext.Provider, { value: contextValue }, children);
}

export function useAppealForm() {
  const context = useContext(AppealFormContext);
  if (!context) throw new Error('useAppealForm must be used inside AppealFormProvider.');
  return context;
}
