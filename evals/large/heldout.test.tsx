import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import saveAs from 'file-saver';

import { FieldType } from '@grafana/data';

import { InspectDataTab } from './InspectDataTab';

// Capture the final save boundary. The inspector, its controls, the CSV writer,
// the Excel hint, and the downloaded Blob all come from the application.
jest.mock('file-saver', () => ({ __esModule: true, default: jest.fn() }));

const frame = (name: string, value: string) => ({
  name,
  length: 1,
  fields: [
    { name: 'City', type: FieldType.string, config: {}, values: [value] },
    { name: 'Notes', type: FieldType.string, config: {}, values: ['a;"b"'] },
  ],
});

const data = [frame('Harbor traffic', 'north'), frame('Inland traffic', 'south')];
// Grafana's switch has a second label containing an SVG. Its pinned jsdom
// crashes while computing styles for that SVG during named role lookup.
const labeledSwitch = (name: RegExp) => screen.getByLabelText(name, { selector: 'input[role="switch"]' });
const semicolon = () => labeledSwitch(/use semicolon delimiter/i);

async function open() {
  const ui = render(
    <InspectDataTab isLoading={false} dataName="Traffic" data={data} timeZone="utc"
      options={{ withTransforms: false, withFieldConfig: false }} />
  );
  await userEvent.click(screen.getByText('Data options'));
  return ui;
}

async function download(delimiter: string, excel: boolean, value = 'north') {
  const mock = jest.mocked(saveAs);
  mock.mockClear();
  await userEvent.click(screen.getByRole('button', { name: /download csv/i }));
  expect(mock).toHaveBeenCalledTimes(1);
  const [blob, filename] = mock.mock.calls[0];
  expect(filename).toMatch(/^Traffic-data-.+\.csv$/);
  expect(blob).toBeInstanceOf(Blob);
  const bytes = await new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.readAsArrayBuffer(blob as Blob);
  });
  // Buffer retains a leading BOM, which a text decoder can silently remove.
  const prefix = excel ? '\ufeffsep=' + delimiter + '\r\n' : '';
  expect(Buffer.from(bytes).toString('utf8')).toBe(
    prefix + '"City"' + delimiter + '"Notes"\r\n' + value + delimiter + '"a;""b"""'
  );
}

beforeEach(() => {
  const original = Array.prototype.toLocaleString;
  // Deterministically distinguish "restore locale behavior" from hardcoding a comma.
  jest.spyOn(Array.prototype, 'toLocaleString').mockImplementation(function (this: unknown[]) {
    return this.length === 2 && this[0] === 'x' && this[1] === 'y' ? 'x|y' : original.call(this);
  });
});
afterEach(() => jest.restoreAllMocks());

test('existing locale CSV', async () => {
  await open();
  await download('|', false);
});

test('existing Excel export', async () => {
  await open();
  await userEvent.click(labeledSwitch(/download for excel/i));
  await download('|', true);
});

test('named control and explicit separator', async () => {
  await open();
  expect(semicolon()).not.toBeChecked();
  await userEvent.click(semicolon());
  await download(';', false);
});

test('independent Excel and delimiter settings', async () => {
  await open();
  await userEvent.click(semicolon());
  await userEvent.click(labeledSwitch(/download for excel/i));
  await download(';', true);
  await userEvent.click(semicolon());
  await download('|', true);
});

test('selected second frame', async () => {
  await open();
  await userEvent.click(screen.getByRole('combobox', { name: /select dataframe/i }));
  await userEvent.click(screen.getByText('Inland traffic (1)'));
  await userEvent.click(semicolon());
  await download(';', false, 'south');
});

test('fresh inspector starts with locale', async () => {
  const first = await open();
  await userEvent.click(semicolon());
  first.unmount();
  await open();
  expect(semicolon()).not.toBeChecked();
  await download('|', false);
});
