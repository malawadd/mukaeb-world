import { useState } from 'react';
import type { MukaebAppearance } from '../../character/appearance';
import { FreeRoam } from '../FreeRoam';
import { districtDesign } from './designs';
import { districtHash, districtNames, type DistrictMode, type DistrictPreview } from './model';
import styles from './districts.module.css';

export function DistrictScreen({ id, appearance, onBack }: { id: DistrictMode; appearance: MukaebAppearance; onBack: () => void }) {
  const [variant, setVariant] = useState<0 | 1>(0);
  const [changed, setChanged] = useState(false);
  const springHash = districtHash('spring');
  const arrival = id === 'spring' && new URLSearchParams(window.location.hash.split('?')[1]).get('arrival') === 'oasis' ? 'oasis' : undefined;
  const preview: DistrictPreview = { id, variant, changed, arrival };
  const design = id === 'joined' ? null : districtDesign(id);
  return (
    <FreeRoam key={`${id}-${variant}-${changed}`} appearance={appearance} onBack={onBack} preview={preview}
      previewTools={
        <details className={styles.panel}>
          <summary>Playtest setup</summary>
          <div className={styles.body}>
            <label>District <select aria-label="Choose district" value={id} onChange={(event) => {
              window.location.hash = districtHash(event.currentTarget.value as DistrictMode);
            }}>
              {Object.entries(districtNames).map(([key, title]) => <option value={key} key={key}>{title}</option>)}
              <option value="joined">Joined district preview</option>
            </select></label>
            {design && <label>Variant <select aria-label="District variant" value={variant} onChange={(event) => setVariant(event.currentTarget.value === '1' ? 1 : 0)}>
              {design.variants.map((entry, index) => <option value={index} key={entry.label}>{entry.label}</option>)}
            </select></label>}
            {id === 'spring' && <label>Arrival <select value={arrival ?? 'yard'} onChange={(event) => {
              window.location.hash = event.currentTarget.value === 'oasis' ? `${springHash}?arrival=oasis` : springHash;
            }}>
              <option value="yard">Growers’ yard</option><option value="oasis">Lower oasis</option>
            </select></label>}
            <label>Starting conditions <select value={changed ? 'changed' : 'normal'} onChange={(event) => setChanged(event.currentTarget.value === 'changed')}>
              <option value="normal">Normal</option><option value="changed">Changed</option>
            </select></label>
          </div>
        </details>
      } />
  );
}
