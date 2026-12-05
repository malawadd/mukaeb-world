import { useState } from 'react';
import { createPortal } from 'react-dom';
import { defaultAppearance, outfits, palettes, parseAppearance, type MukaebAppearance } from '../character/appearance';
import { eyeStyles, faceStyles, markings, skinTones } from '../character/characterFeatures';
import { MukaebPortrait } from '../character/MukaebPortrait';
import { BirthCertificate } from './BirthCertificate';
import type { StoryCertificate, StoryCertificateInput, StoryCertificatePolicy } from './model';
import styles from './SealPreviewCreator.module.css';

const appearanceFields = [
  { field: 'outfitId', title: 'Outfit', options: outfits },
  { field: 'paletteId', title: 'Palette', options: palettes },
  { field: 'skinToneId', title: 'Skin tone', options: skinTones },
  { field: 'faceStyleId', title: 'Face', options: faceStyles },
  { field: 'eyeStyleId', title: 'Eyes', options: eyeStyles },
  { field: 'markingId', title: 'Markings', options: markings },
] as const;

type Props = {
  policy: StoryCertificatePolicy | null;
  onCreate: (appearance: MukaebAppearance, input: StoryCertificateInput) => Promise<void>;
  onCancel: () => void;
  onRetryConnection?: () => void;
  existing?: { id: string; appearance: MukaebAppearance; certificate: StoryCertificate };
};

export function SealPreviewCreator({ policy, onCreate, onCancel, onRetryConnection, existing }: Props) {
  const [appearance, setAppearance] = useState(existing?.appearance ?? defaultAppearance);
  const appearancePanel = <details className={styles.appearance}>
    <summary>
      <MukaebPortrait label="Character portrait" appearance={appearance} size={56} expression="neutral" />
      <span>Customize appearance</span>
    </summary>
    <div className={styles.fields}>
      {appearanceFields.map(({ field, title, options }) => <label key={field}>
        {title}
        <select aria-label={title} value={appearance[field]} onChange={(event) => {
          const value = event.currentTarget.value;
          setAppearance((current) => parseAppearance({ ...current, [field]: value }));
        }}>
          {options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>)}
    </div>
  </details>;

  return createPortal(<BirthCertificate modal config={policy?.network === 'sepolia' ? policy : null} certificate={existing?.certificate}
    onBack={onCancel} onRetryConnection={onRetryConnection} onSign={(input) => onCreate(appearance, input)}
    presentation={{
      registry: 'Caravan Court Registry · Sepolia',
      title: existing ? 'Replace preview seal handle' : 'Create a preview character',
      submitLabel: existing ? 'Sign replacement handle' : 'Sign and create character',
      backLabel: 'Cancel',
      unavailableMessage: 'The Sepolia issuer is unavailable. Reconnect to sign a preview certificate.',
      appearance: existing ? undefined : appearancePanel,
      nameReadOnly: !!existing,
    }} />, document.body);
}
