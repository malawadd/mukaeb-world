export const environmentStyles = ['classic', 'sunlit', 'saltglass', 'honey'];
export const environmentTimes = ['live', 'dawn', 'noon', 'sunset', 'night'];

const components = [['lighting', 'Lighting'], ['textures', 'Textures'], ['sky', 'Sky & haze']];

export async function applyEnvironment(page, { preset = 'classic', time = 'live', ...overrides }) {
  if (![...environmentStyles, 'custom'].includes(preset) || !environmentTimes.includes(time)) {
    throw new Error('Unknown environment preset or time.');
  }
  if (components.some(([key]) => overrides[key] !== undefined && !environmentStyles.includes(overrides[key]))) {
    throw new Error('Use classic, sunlit, saltglass or honey for each environment component.');
  }

  const settings = page.getByText('View & sound', { exact: true });
  const panel = page.getByText('Environment', { exact: true });
  const control = (name) => page.getByRole('combobox', { name, exact: true });
  const select = control('Preset');
  if (!await panel.isVisible()) await settings.click();
  if (!await select.isVisible()) await panel.click();
  const initial = preset === 'custom' ? 'classic' : preset;
  await select.selectOption(initial);
  for (const [key, label] of components) {
    if (overrides[key] !== undefined) await control(label).selectOption(overrides[key]);
  }
  await control('Time of day').selectOption(time);
  await settings.click();

  const expected = [...components.map(([key]) => overrides[key] ?? initial), time].join(':');
  await page.waitForFunction((requested) => document.querySelector('[data-environment]')?.getAttribute('data-environment') === requested,
    expected, { timeout: 18_000 });
  return expected;
}
