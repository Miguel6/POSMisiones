import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DialogHostComponent } from './dialog-host.component';
import { DialogRef } from './dialog.models';
import { HotkeyService } from '../../../core/services/hotkey.service';
import { DialogService } from './dialog.service';

describe('DialogService', () => {
  let dialogs: DialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    dialogs = TestBed.inject(DialogService);
  });

  it('el builder arma la configuración encadenando', () => {
    dialogs
      .create<string>()
      .addTitle('Título')
      .addDescription('Descripción')
      .setTone('warning')
      .addDetail('Total', '$ 100,00', { strong: true })
      .addHighlight('Vuelto', '$ 50,00')
      .addCancel('Volver')
      .addAction({ label: 'Ok', value: 'ok', variant: 'primary', autofocus: true })
      .open();

    const { config } = dialogs.open()[0];
    expect(config.title).toBe('Título');
    expect(config.description).toBe('Descripción');
    expect(config.tone).toBe('warning');
    expect(config.details).toEqual([{ label: 'Total', value: '$ 100,00', strong: true }]);
    expect(config.highlight).toEqual({ label: 'Vuelto', value: '$ 50,00', tone: 'warning' });
    expect(config.actions.map((a) => a.label)).toEqual(['Volver', 'Ok']);
  });

  it('open() devuelve el valor del botón elegido y cierra', async () => {
    const result = dialogs.create<string>().addAction({ label: 'Sí', value: 'si' }).open();
    dialogs.open()[0].close('si');
    expect(await result).toBe('si');
    expect(dialogs.open()).toHaveLength(0);
  });

  it('sin botones agrega "Aceptar"', () => {
    dialogs.create().addTitle('Aviso').open();
    expect(dialogs.open()[0].config.actions[0]).toMatchObject({ label: 'Aceptar', value: true });
  });

  it('setDismissible define lo que devuelven Esc y "Cancelar"', () => {
    dialogs.create<boolean>().addCancel().setDismissible(true, false).open();
    const { config } = dialogs.open()[0];
    expect(config.dismissValue).toBe(false);
    expect(config.actions[0].value).toBe(false);
  });

  it('un componente de adentro cierra el modal con DialogRef y devuelve su valor', async () => {
    @Component({ selector: 'app-test-content', template: '' })
    class TestContent {
      readonly ref = inject<DialogRef<string>>(DialogRef);
    }
    const fixture = TestBed.createComponent(DialogHostComponent);
    const result = dialogs.create<string>().addComponent(TestContent).open();
    fixture.detectChanges();
    await fixture.whenStable();

    const content = fixture.debugElement.query((d) => d.componentInstance instanceof TestContent);
    (content.componentInstance as TestContent).ref.close('elegido');
    expect(await result).toBe('elegido');
  });

  it('pausa los atajos mientras está abierto', async () => {
    const hotkeys = TestBed.inject(HotkeyService);
    let fired = 0;
    hotkeys.register('F1', () => fired++);
    const press = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'F1' }));

    const result = dialogs.create().open();
    press();
    expect(fired).toBe(0);

    dialogs.open()[0].close(true);
    await result;
    press();
    expect(fired).toBe(1);
  });
});
