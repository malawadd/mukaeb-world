import type { Ref } from 'react';
import styles from './CertificateCeremony.module.css';

function CourtCrest() {
  return <div className={styles.crestLine} aria-hidden="true">
    <span className={styles.crestFlourish} />
    <span className={styles.crest}>
      <span className={styles.crestSun} />
      <span className={styles.crestGate} />
      <span className={styles.crestStone} />
    </span>
    <span className={styles.crestFlourish} />
  </div>;
}

export function CertificateCeremonyHeader({ titleId, headingRef, signed = false }: {
  titleId: string; headingRef: Ref<HTMLHeadingElement>; signed?: boolean;
}) {
  return <header className={styles.header}>
    <CourtCrest />
    <span className={styles.registry}>Caravan Court Registry</span>
    <h1 className={styles.title} id={titleId} ref={headingRef} tabIndex={-1}>Birth certificate</h1>
    <p className={styles.welcome}>{signed ? 'Welcome to the world, little Mukaeb.' : 'Congratulations on your new little Mukaeb.'}</p>
    {!signed && <p className={styles.invitation}>What name shall we write in the Court’s book of births?</p>}
  </header>;
}

export function CertificateHandwriting({ name, signed = false }: { name: string; signed?: boolean }) {
  return <div className={styles.nameLine} data-filled={Boolean(name.trim())} aria-hidden={!signed || undefined}>
    <bdi className={styles.handwritten} data-certificate-name data-signed={signed}>{name}</bdi>
  </div>;
}

export function CertificateSignedSeal() {
  return <div className={styles.signed} data-certificate-seal>
    <span className={styles.signature}>
      <span className={styles.signedInk}>Mom &amp; Dad</span>
      <span className={styles.witnessed}>Signed and witnessed in Caravan Court</span>
    </span>
    <span className={styles.wax} aria-hidden="true"><span className={styles.waxMark} /></span>
  </div>;
}
