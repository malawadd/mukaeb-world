import type { ReactNode } from 'react';
import type { IntegrationMode, Operation } from '../integrations/contracts';
import type { useLabOperations } from './useLabOperations';
import styles from './lab.module.css';

export type ScenarioProps = {
  mode: IntegrationMode;
  history: Operation[];
  start: ReturnType<typeof useLabOperations>['start'];
  busy: boolean;
  available: boolean;
};

export function Choices<T extends string | number>({ name, value, options, onChange, disabled }: {
  name: string;
  value: T;
  options: readonly { label: string; value: T }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  return <fieldset className={styles.field} disabled={disabled}>
    <legend>{name}</legend>
    <div className={styles.options}>
      {options.map((item) => <button key={item.value} type="button" aria-pressed={value === item.value} onClick={() => onChange(item.value)}>{item.label}</button>)}
    </div>
  </fieldset>;
}

export function Facts({ values }: { values: Array<[string, ReactNode]> }) {
  return <dl className={styles.facts}>{values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
