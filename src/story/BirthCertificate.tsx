import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CertificateCeremonyHeader, CertificateHandwriting, CertificateSignedSeal } from './CertificateCeremony';
import { normalizeCertificateLabel, normalizeCertificateName, type StoryCertificate, type StoryCertificateInput, type StoryCertificatePolicy } from './model';
import { newRegistryNumber, suggestRegistryHandle } from './registryHandle';
import styles from './BirthCertificate.module.css';

type Props = {
  config: StoryCertificatePolicy | null;
  certificate?: StoryCertificate | null;
  onSign: (input: StoryCertificateInput) => Promise<void>;
  onBack: () => void;
  onRetryConnection?: () => void;
  modal?: boolean;
  signed?: boolean;
  onContinue?: () => void;
  presentation?: {
    registry: string;
    title: string;
    submitLabel: string;
    backLabel: string;
    unavailableMessage: string;
    appearance?: ReactNode;
    nameReadOnly?: boolean;
  };
};

const statusLabels: Record<StoryCertificate['status'], string> = {
  pending: 'ENS publication pending',
  submitted: 'ENS transaction submitted',
  confirmed: 'ENS record confirmed',
  conflict: 'ENS name already taken',
  failed: 'ENS publication needs attention',
  simulated: 'Local test seal',
};

export function BirthCertificateReceipt({ certificate }: { certificate: StoryCertificate }) {
  return <aside className={styles.receipt} aria-label="Signed birth certificate" role="status">
    <span className={styles.stamp} aria-hidden="true">✦</span>
    <div><strong>Certificate signed</strong><span>{certificate.fullName}</span><small>{statusLabels[certificate.status]}</small></div>
  </aside>;
}

export function BirthCertificate({ config, certificate, onSign, onBack, onRetryConnection, modal = false, signed = false, onContinue, presentation }: Props) {
  const [name, setName] = useState(certificate?.displayName ?? '');
  const [editedLabel, setEditedLabel] = useState<string | null>(certificate?.label ?? null);
  const [registryNumber, setRegistryNumber] = useState(newRegistryNumber);
  const [editRegistry, setEditRegistry] = useState(certificate?.status === 'conflict');
  const [acceptedTerms, setAcceptedTerms] = useState<Pick<StoryCertificatePolicy, 'termsVersion' | 'termsDigest'> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const hintId = useId();
  const registryId = useId();
  const registryFieldsId = useId();
  const ceremony = !presentation;
  const signedPaper = signed ? certificate : null;
  const editing = !signedPaper && (!certificate || certificate.status === 'conflict');
  const label = editedLabel ?? suggestRegistryHandle(name, registryNumber);
  const confirmedTerms = !!config && acceptedTerms?.termsVersion === config.termsVersion && acceptedTerms?.termsDigest === config.termsDigest;
  const backLabel = presentation?.backLabel ?? 'Back to save slots';
  const submitLabel = presentation?.submitLabel ?? (certificate ? 'Sign replacement name' : 'Sign birth certificate');

  useEffect(() => {
    const element = dialog.current;
    if (!element) { heading.current?.focus(); return; }
    element.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => element.close();
  }, []);

  useEffect(() => {
    if (!signed) return;
    heading.current?.focus({ preventScroll: true });
    if (!onContinue) return;
    const continueStory = onContinue;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!document.hidden) timer = window.setTimeout(continueStory, 2800);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', schedule); };
  }, [signed, onContinue]);

  async function sign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config || submitting.current) return;
    const displayName = normalizeCertificateName(name);
    const normalizedLabel = normalizeCertificateLabel(label);
    if (!displayName) { setError('Enter a valid character name.'); return; }
    if (!normalizedLabel) { setError('Choose a handle with 3 to 24 letters, numbers, or single hyphens between words.'); return; }
    if (!confirmedTerms) { setError('Read and accept the current terms before signing.'); return; }
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      await onSign({ displayName, label: normalizedLabel, termsVersion: config.termsVersion, termsDigest: config.termsDigest });
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Could not sign the certificate. Please try again.';
      setError(message);
      if (/ENS (?:handle|name)/i.test(message)) setEditRegistry(true);
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  function nextRegistryNumber() {
    setRegistryNumber((previous) => newRegistryNumber(previous));
    setEditedLabel(null);
    setError('');
  }

  const handleField = <label className={styles.field}>
    ENS handle
    <input value={label} onChange={(event) => { setEditedLabel(event.target.value); setError(''); }} autoComplete="off" autoCapitalize="off"
      spellCheck={false} required maxLength={24} aria-describedby={hintId} />
  </label>;
  const address = <p className={styles.handle} id={hintId}>{normalizeCertificateLabel(label) ?? 'your-handle'}.{config?.parent}</p>;

  const body = <>
    {ceremony ? <CertificateCeremonyHeader titleId={titleId} headingRef={heading} signed={!!signedPaper} /> :
      <header className={styles.header}>
        <span className={styles.registry}>{presentation.registry}</span>
        <h1 id={titleId} ref={heading} tabIndex={-1}>{presentation.title}</h1>
      </header>}
    {signedPaper && <div data-certificate-signed className={styles.signedPaper}>
      <CertificateHandwriting name={signedPaper.displayName} signed />
      <CertificateSignedSeal />
      <div className={styles.signedRegistry}>
        <strong>Entered in the World Registry</strong>
        <p className={styles.handle}>{signedPaper.fullName}</p>
        <small role="status">{statusLabels[signedPaper.status]}</small>
      </div>
      <footer className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onContinue ?? onBack}>{modal ? 'Continue' : 'Return to story'}</button>
      </footer>
    </div>}
    {certificate && !signedPaper && <dl className={styles.record}>
      <div><dt>Character</dt><dd>{certificate.displayName}</dd></div>
      <div><dt>Registered name</dt><dd>{certificate.fullName}</dd></div>
      <div><dt>Seal</dt><dd>{certificate.sealId}</dd></div>
      <div><dt>Status</dt><dd role="status">{statusLabels[certificate.status]}</dd></div>
    </dl>}
    {editing && (config ? <form className={styles.form} onSubmit={(event) => void sign(event)}>
      <fieldset disabled={busy}>
        {presentation?.appearance}
        <label className={styles.field}>
          {ceremony ? 'Baby’s name' : 'Character name'}
          <input aria-label={ceremony ? 'Baby’s name (Character name)' : undefined} value={name} onChange={(event) => { setName(event.target.value); setError(''); }}
            placeholder={ceremony ? 'Enter your baby’s name' : undefined} autoComplete="off" required maxLength={128}
            readOnly={presentation?.nameReadOnly} />
        </label>
        {ceremony ? <>
          <CertificateHandwriting name={name} />
          <section className={styles.worldRegistry} aria-labelledby={registryId}>
            <div className={styles.registryHeading}>
              <h2 id={registryId}>World Registry</h2>
              <button type="button" className={styles.registryEdit} aria-expanded={editRegistry} aria-controls={registryFieldsId}
                onClick={() => setEditRegistry((current) => !current)}>Edit registry handle</button>
            </div>
            {address}
            <div id={registryFieldsId} hidden={!editRegistry}>
              {editRegistry && <div className={styles.registryFields}>
                {handleField}
                <button type="button" className={styles.registryEdit} onClick={nextRegistryNumber}>Use a new number</button>
              </div>}
            </div>
            <p className={styles.note}>{config.network === 'fixture' ? 'Local test record.' : 'This address and seal will be public on ENS.'}</p>
          </section>
        </> : <>
          {handleField}
          {address}
          <p className={styles.note}>{config.network === 'fixture'
            ? 'This local test uses a simulated ENS record.'
            : 'The handle and seal will be public on ENS. Use an in-game name.'}</p>
        </>}
      </fieldset>
      <details className={styles.terms}>
        <summary>Terms of Service · Version {config.termsVersion}</summary>
        <p>{config.termsText}</p>
      </details>
      <label className={styles.consent}>
        <input type="checkbox" checked={confirmedTerms} disabled={busy} onChange={(event) => {
          setAcceptedTerms(event.target.checked ? { termsVersion: config.termsVersion, termsDigest: config.termsDigest } : null);
          setError('');
        }} />
        I accept the Terms of Service, version {config.termsVersion}.
      </label>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {onRetryConnection && <button type="button" className={styles.back} onClick={onRetryConnection} disabled={busy}>Reconnect to save</button>}
      <footer className={styles.actions}>
        <button type="button" className={styles.back} onClick={onBack} disabled={busy}>{backLabel}</button>
        <button type="submit" className={styles.primary} disabled={busy}>{busy ? 'Signing…' : submitLabel}</button>
      </footer>
    </form> : <>
      <p className={styles.error} role="status">{presentation?.unavailableMessage ?? 'The registration service is unavailable. Your place in the story is saved.'}</p>
      <footer className={styles.actions}>
        {onRetryConnection && presentation && <button type="button" className={styles.back} onClick={onRetryConnection}>Reconnect to save</button>}
        <button type="button" className={styles.back} onClick={onBack}>{backLabel}</button>
      </footer>
    </>)}
    {!editing && !signedPaper && <button type="button" className={styles.back} onClick={onBack}>{backLabel}</button>}
  </>;

  const paper = ceremony ? `${styles.paper} ${styles.ceremony}` : styles.paper;
  return modal ? <dialog ref={dialog} className={paper} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); if (!submitting.current) (signedPaper && onContinue ? onContinue : onBack)(); }}>{body}</dialog>
    : <main className={styles.registryPage}><article className={paper} aria-labelledby={titleId}>{body}</article></main>;
}
