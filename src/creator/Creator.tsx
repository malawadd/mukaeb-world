import { useRef, useState, type KeyboardEvent } from 'react';
import { appearanceKey, defaultAppearance, resetCharacterFeatures, type MukaebAppearance } from '../character/appearance';
import { ClothesControls, FaceControls } from './AppearanceControls';
import { CreatorPreview } from './CreatorPreview';
import type { PreviewFraming } from './previewRuntime';
import './creator.css';
import './preview.css';

type Editor = 'character' | 'clothes';

export function Creator({ saved, onSave, onBack, connectionError, onRetryConnection }: {
  saved: MukaebAppearance | null;
  onSave: (appearance: MukaebAppearance) => Promise<void>;
  onBack: () => void;
  connectionError?: string | null;
  onRetryConnection?: () => void;
}) {
  const [draft, setDraft] = useState<MukaebAppearance | null>(null);
  const [editor, setEditor] = useState<Editor>('character');
  const [framing, setFraming] = useState<PreviewFraming>('full');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef(false);
  const characterTab = useRef<HTMLButtonElement>(null);
  const clothesTab = useRef<HTMLButtonElement>(null);
  const original = saved ?? defaultAppearance;
  const appearance = draft ?? original;
  const changed = appearanceKey(appearance) !== appearanceKey(original);

  function change(next: MukaebAppearance) {
    setDraft(next);
    setMessage('');
  }

  function selectEditor(next: Editor) {
    if (next === editor) return;
    setEditor(next);
    setFraming(next === 'clothes' ? 'full' : 'face');
  }

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 'character' : event.key === 'End' ? 'clothes' : editor === 'character' ? 'clothes' : 'character';
    selectEditor(next);
    (next === 'character' ? characterTab : clothesTab).current?.focus();
  }

  async function save() {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setMessage('');
    try {
      await onSave(appearance);
    } catch {
      setMessage('Your look couldn’t be saved. Try again when you’re ready.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <main className="creator-page">
    <div className="creator-shell">
      <header className="creator-header">
        <button type="button" className="creator-back" onClick={onBack} disabled={saving}>Back to menu</button>
        <div className="creator-wordmark"><span aria-hidden="true">✧</span> Mukaeb World</div>
      </header>
      <div className="creator-intro">
        <h1>Character Creator</h1>
        <p>Give Mukaeb a look for the journey ahead.</p>
      </div>
      <div className="creator-workspace">
        <CreatorPreview appearance={appearance} framing={framing} onFramingChange={setFraming} />
        <section className="creator-editor" aria-label="Customize Mukaeb" aria-busy={saving}>
          <div className="creator-tabs" role="tablist" aria-label="Appearance options" onKeyDown={moveTab}>
            <button type="button" role="tab" ref={characterTab} id="creator-character-tab" aria-controls="creator-editor-panel"
              aria-selected={editor === 'character'} tabIndex={editor === 'character' ? 0 : -1} onClick={() => selectEditor('character')}>Character</button>
            <button type="button" role="tab" ref={clothesTab} id="creator-clothes-tab" aria-controls="creator-editor-panel"
              aria-selected={editor === 'clothes'} tabIndex={editor === 'clothes' ? 0 : -1} onClick={() => selectEditor('clothes')}>Clothes</button>
          </div>
          <div className="creator-panel" role="tabpanel" id="creator-editor-panel" aria-labelledby={`creator-${editor}-tab`}>
            <fieldset className="creator-panel-fields" disabled={saving}>
              <legend className="sr-only">{editor === 'character' ? 'Character details' : 'Clothes and palettes'}</legend>
              {editor === 'character' ? <FaceControls appearance={appearance} onChange={change} /> : <ClothesControls appearance={appearance} onChange={change} />}
            </fieldset>
          </div>
          <div className="creator-actions">
            {connectionError && <div className="creator-connection-status" role="status">
              <span>{connectionError}</span>
              {onRetryConnection && <button type="button" onClick={onRetryConnection}>Retry connection</button>}
            </div>}
            {message && <p className="creator-error" role="alert">{message}</p>}
            <button type="button" className="creator-save" onClick={() => { void save(); }} disabled={saving}>
              {saving ? 'Saving appearance…' : 'Save appearance'}
            </button>
            <div className="creator-reset-row">
              {editor === 'character' && <button type="button" disabled={saving} onClick={() => change(resetCharacterFeatures(appearance))}>Reset face</button>}
              <button type="button" disabled={saving} onClick={() => change(defaultAppearance)}>Restore defaults</button>
              <button type="button" disabled={saving || !changed} onClick={() => { setDraft(null); setMessage(''); }}>Revert changes</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  </main>;
}
