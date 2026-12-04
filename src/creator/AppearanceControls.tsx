import { costumeColors, outfits, palettes, type MukaebAppearance } from '../character/appearance';
import { eyeStyles, faceStyles, markings, skinTones, type CharacterFeatures } from '../character/characterFeatures';
import { FaceArtwork } from '../character/FaceArtwork';
import { MukaebPortrait } from '../character/MukaebPortrait';

type ControlsProps = { appearance: MukaebAppearance; onChange: (next: MukaebAppearance) => void };
type Crop = 'face' | 'eyes' | 'markings';
const crops: Record<Crop, string> = { face: '77 229 363 205', eyes: '75 238 368 150', markings: '30 352 452 113' };

function FeatureChoices<Field extends keyof CharacterFeatures>({ appearance, onChange, field, title, options, crop }: ControlsProps & {
  field: Field;
  title: string;
  options: readonly { id: MukaebAppearance[Field]; name: string }[];
  crop: Crop;
}) {
  return <fieldset className="creator-field creator-field--features">
    <legend>{title}</legend>
    <div className="creator-feature-options" data-crop={crop}>
      {options.map(({ id, name }) => <button className="creator-choice creator-feature" key={id} type="button"
        aria-pressed={appearance[field] === id} onClick={() => onChange({ ...appearance, [field]: id })}>
        <svg viewBox={crops[crop]} preserveAspectRatio={crop === 'markings' ? 'xMidYMid slice' : 'xMidYMid meet'} aria-hidden="true" focusable="false">
          <FaceArtwork appearance={{ ...appearance, [field]: id }} reaction={crop === 'markings' ? { blink: 1 } : undefined} />
        </svg>
        <span>{name}</span>
      </button>)}
    </div>
  </fieldset>;
}

export function FaceControls({ appearance, onChange }: ControlsProps) {
  const controls = { appearance, onChange };
  const selected = skinTones.find(({ id }) => id === appearance.skinToneId);
  return <div className="creator-controls">
    <fieldset className="creator-field">
      <legend>Skin tone</legend>
      <div className="creator-tones">
        {skinTones.map(({ id, name, color, dark }) => <button className="creator-tone" key={id} type="button" title={name}
          aria-label={name} aria-pressed={appearance.skinToneId === id} onClick={() => onChange({ ...appearance, skinToneId: id })}>
          <span style={{ backgroundColor: color, color: dark ? '#fff2d7' : '#172c29' }} aria-hidden="true">
            {appearance.skinToneId === id ? '✓' : ''}
          </span>
        </button>)}
      </div>
      <p className="creator-tone-name">{selected?.name}</p>
    </fieldset>
    <FeatureChoices {...controls} crop="face" field="faceStyleId" title="Face style" options={faceStyles} />
    <FeatureChoices {...controls} crop="eyes" field="eyeStyleId" title="Eyes" options={eyeStyles} />
    <FeatureChoices {...controls} crop="markings" field="markingId" title="Markings" options={markings} />
  </div>;
}

export function ClothesControls({ appearance, onChange }: ControlsProps) {
  return <div className="creator-controls">
    <fieldset className="creator-field">
      <legend>Outfit</legend>
      <div className="creator-outfits">
        {outfits.map(({ id, name, description }) => <button className="creator-choice creator-outfit" key={id} type="button"
          aria-label={name} aria-pressed={appearance.outfitId === id} onClick={() => onChange({ ...appearance, outfitId: id })}>
          <MukaebPortrait size={100} appearance={{ ...appearance, outfitId: id }} expression="neutral" />
          <strong>{name}</strong>
          <small>{description}</small>
        </button>)}
      </div>
    </fieldset>
    <fieldset className="creator-field">
      <legend>Palette</legend>
      <div className="creator-palette-options">
        {palettes.map(({ id, name }) => {
          const colors = costumeColors({ ...appearance, paletteId: id });
          return <button className="creator-choice creator-palette" key={id} type="button" aria-pressed={appearance.paletteId === id}
            onClick={() => onChange({ ...appearance, paletteId: id })}>
            <span className="creator-palette-chip" aria-hidden="true" style={{ background: colors.blue }}>
              <i style={{ background: colors.cream }} />
              <i style={{ background: colors.red }} />
            </span>
            <span>{name}</span>
          </button>;
        })}
      </div>
    </fieldset>
  </div>;
}
