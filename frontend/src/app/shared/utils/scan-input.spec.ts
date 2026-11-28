import { parseScanInput } from './scan-input';

describe('parseScanInput', () => {
  it('código solo', () => {
    expect(parseScanInput('7790895000997')).toEqual({ qty: 1, text: '7790895000997', isCode: true });
  });

  it('cantidad con asterisco', () => {
    expect(parseScanInput('2*7790895000997')).toEqual({ qty: 2, text: '7790895000997', isCode: true });
    expect(parseScanInput(' 12 * 7790895000997 ')).toEqual({ qty: 12, text: '7790895000997', isCode: true });
  });

  it('cantidad con x', () => {
    expect(parseScanInput('3x alfajor')).toEqual({ qty: 3, text: 'alfajor', isCode: false });
    expect(parseScanInput('3X7790895000997').qty).toBe(3);
  });

  it('texto sin cantidad', () => {
    expect(parseScanInput('coca 500')).toEqual({ qty: 1, text: 'coca 500', isCode: false });
  });

  it('no confunde palabras que empiezan con x', () => {
    expect(parseScanInput('xilofon')).toEqual({ qty: 1, text: 'xilofon', isCode: false });
  });

  it('cantidad mínima 1', () => {
    expect(parseScanInput('0*7790895000997').qty).toBe(1);
  });

  it('solo la cantidad todavía sin código', () => {
    expect(parseScanInput('2*')).toEqual({ qty: 2, text: '', isCode: false });
  });
});
