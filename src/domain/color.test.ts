import { kelvinToRgb } from './color';

test('warm to cool', () => {
  expect(kelvinToRgb(2200)).toEqual([255, 167, 90]);
  expect(kelvinToRgb(6500)).toEqual([230, 238, 255]);
  expect(kelvinToRgb(9000)).toEqual([230, 238, 255]);
});
