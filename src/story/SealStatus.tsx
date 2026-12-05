import type { StoryCertificate } from './model';
import styles from './story.module.css';

const labels: Record<StoryCertificate['status'], string> = {
  pending: 'Pending', submitted: 'Pending', confirmed: 'Verified', conflict: 'Needs attention', failed: 'Needs attention', simulated: 'Simulated',
};

const explanations: Record<StoryCertificate['status'], string> = {
  pending: 'Waiting to publish', submitted: 'Waiting for ENS confirmation', confirmed: 'Resolved through ENS',
  conflict: 'Choose another ENS handle', failed: 'Publication needs attention', simulated: 'Local fixture',
};

export function SealStatus({ certificate }: { certificate: StoryCertificate }) {
  return <div className={styles.sealStatus} data-seal-state={certificate.status}>
    <span className={styles.sealMark} aria-hidden="true" />
    <div className={styles.sealText}>
      <strong>{labels[certificate.status]}</strong>
      <span className={styles.ensName}>{certificate.fullName}</span>
      <small>{explanations[certificate.status]}</small>
    </div>
  </div>;
}
