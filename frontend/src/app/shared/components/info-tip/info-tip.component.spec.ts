import { TestBed } from '@angular/core/testing';
import { InfoTipComponent } from './info-tip.component';

describe('InfoTipComponent', () => {
  async function render() {
    const fixture = TestBed.createComponent(InfoTipComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const isOpen = () => {
      fixture.detectChanges();
      return host.querySelector('.panel')!.classList.contains('open');
    };
    return { host, button: host.querySelector('button')!, isOpen };
  }

  it('arranca cerrado y se abre al pasar el mouse', async () => {
    const { host, isOpen } = await render();
    expect(isOpen()).toBe(false);
    host.dispatchEvent(new MouseEvent('mouseenter'));
    expect(isOpen()).toBe(true);
    host.dispatchEvent(new MouseEvent('mouseleave'));
    expect(isOpen()).toBe(false);
  });

  it('con clic queda abierto aunque se vaya el mouse, y Esc lo cierra', async () => {
    const { host, button, isOpen } = await render();
    button.click();
    host.dispatchEvent(new MouseEvent('mouseleave'));
    expect(isOpen()).toBe(true);
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(isOpen()).toBe(false);
  });

  it('el ícono describe la ayuda para lectores de pantalla', async () => {
    const { host, button } = await render();
    const panel = host.querySelector('.panel')!;
    expect(button.getAttribute('aria-describedby')).toBe(panel.id);
    expect(panel.getAttribute('role')).toBe('tooltip');
  });
});
