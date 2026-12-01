const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

describe('Sheet template', () => {
  const headers = fs.readFileSync(path.join(root, 'template', 'image-attribution-log.csv'), 'utf8')
    .trim().split(',');

  test('has one column per field Code.gs appends', () => {
    const code = fs.readFileSync(path.join(root, 'Code.gs'), 'utf8');
    const rowBlock = code.slice(code.indexOf('const rowData = ['), code.indexOf('sheet.appendRow(rowData)'));
    const letters = rowBlock.match(/\/\/ ([A-L]):/g).map(m => m.slice(3, 4));
    expect(letters.join('')).toBe('ABCDEFGHIJKL');
    expect(headers).toHaveLength(letters.length);
  });

  test('headers match the README sheet structure', () => {
    expect(headers.slice(0, 7)).toEqual(
      ['Timestamp', 'Name', 'Source URL', 'Photographer', 'License', 'Post title', 'Attribution']);
    expect(headers.slice(7)).toEqual(['status', 'placed_in', 'placed_date', 'target', 'image_src']);
  });

  test('ships the importable workbook', () => {
    expect(fs.statSync(path.join(root, 'template', 'image-attribution-log.xlsx')).size).toBeGreaterThan(1000);
  });
});
