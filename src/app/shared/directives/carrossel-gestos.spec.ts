import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CarrosselGestos } from './carrossel-gestos';

@Component({
  imports: [CarrosselGestos],
  template: `<div [appCarrosselGestos]="trilho" [passoCarrossel]="100"
    [desabilitadoCarrossel]="desabilitado" (proximoCarrossel)="proximos = proximos + 1" (anteriorCarrossel)="anteriores = anteriores + 1"
    (inicioInteracaoCarrossel)="inicios = inicios + 1" (fimInteracaoCarrossel)="fins = fins + 1">
    <button type="button" (click)="cliques = cliques + 1">Ampliar imagem</button><div class="trilho"><div></div></div>
  </div>`,
})
class TesteGestos {
  trilho = '';
  desabilitado = false;
  proximos = 0; anteriores = 0; inicios = 0; fins = 0; cliques = 0;
}

describe('Gestos dos carrosséis', () => {
  function montar(trilho = '') {
    TestBed.configureTestingModule({ imports: [TesteGestos] });
    const fixture = TestBed.createComponent(TesteGestos);
    fixture.componentInstance.trilho = trilho;
    fixture.detectChanges();
    return { fixture, c: fixture.componentInstance, host: fixture.nativeElement.firstElementChild as HTMLElement };
  }

  function ponteiro(host: HTMLElement, tipo: string, x: number, y = 100, tipoPonteiro = 'touch') {
    const evento = new PointerEvent(tipo, { pointerId: 1, pointerType: tipoPonteiro, isPrimary: true,
      button: 0, clientX: x, clientY: y, bubbles: true, cancelable: true });
    host.dispatchEvent(evento);
    return evento;
  }

  it('desliza nos dois sentidos e sinaliza o início e o fim da interação', () => {
    const { host, c } = montar();
    ponteiro(host, 'pointerdown', 300); ponteiro(host, 'pointermove', 100); ponteiro(host, 'pointerup', 100);
    expect(c.proximos).toBe(1); expect(c.anteriores).toBe(0);
    ponteiro(host, 'pointerdown', 100); ponteiro(host, 'pointermove', 300); ponteiro(host, 'pointerup', 300);
    expect(c.anteriores).toBe(1); expect(c.inicios).toBe(2); expect(c.fins).toBe(2);
  });

  it('preserva o gesto vertical e ignora cancelamentos e movimentos curtos', () => {
    const { host, c } = montar();
    ponteiro(host, 'pointerdown', 200);
    expect(ponteiro(host, 'pointermove', 195, 250).defaultPrevented).toBe(false);
    ponteiro(host, 'pointerup', 195, 250);
    ponteiro(host, 'pointerdown', 200); ponteiro(host, 'pointermove', 100); ponteiro(host, 'pointercancel', 100);
    ponteiro(host, 'pointerup', 100);
    ponteiro(host, 'pointerdown', 200); ponteiro(host, 'pointermove', 180); ponteiro(host, 'pointerup', 180);
    expect(c.proximos).toBe(0); expect(c.anteriores).toBe(0); expect(c.fins).toBe(3);
  });

  it('mantém o toque quando a captura implícita passa de uma imagem filha para o carrossel', () => {
    const { host, c, fixture } = montar();
    const filho = host.querySelector('button')!;
    ponteiro(filho, 'pointerdown', 300);
    ponteiro(filho, 'pointermove', 250);
    // O toque começa capturado no elemento atingido. Transferir para o host gera este evento no filho.
    ponteiro(filho, 'lostpointercapture', 250);
    fixture.detectChanges();
    expect(host.classList.contains('arrastando')).toBe(true);
    ponteiro(host, 'pointermove', 100); ponteiro(host, 'pointerup', 100);
    expect(c.proximos).toBe(1); expect(c.fins).toBe(1);
  });

  it('cancela se o próprio carrossel perde a captura ou se o navegador interrompe o toque', () => {
    const { host, c } = montar();
    ponteiro(host, 'pointerdown', 300); ponteiro(host, 'pointermove', 200);
    ponteiro(host, 'lostpointercapture', 200); ponteiro(host, 'pointerup', 100);
    expect(c.proximos).toBe(0); expect(c.fins).toBe(1);
    const filho = host.querySelector('button')!;
    ponteiro(filho, 'pointerdown', 300); ponteiro(filho, 'pointermove', 200);
    ponteiro(filho, 'pointercancel', 200); ponteiro(host, 'pointerup', 100);
    expect(c.proximos).toBe(0); expect(c.fins).toBe(2);
  });

  it('não abre uma imagem após arrastar e preserva o próximo toque e a ativação pelo teclado', () => {
    const { host, c } = montar();
    const botao = host.querySelector('button')!;
    ponteiro(host, 'pointerdown', 300); ponteiro(host, 'pointermove', 100); ponteiro(host, 'pointerup', 100);
    const clique = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
    botao.dispatchEvent(clique);
    expect(c.cliques).toBe(0); expect(clique.defaultPrevented).toBe(true);
    ponteiro(host, 'pointerdown', 100); ponteiro(host, 'pointerup', 100); botao.click();
    expect(c.cliques).toBe(1);
    botao.click(); expect(c.cliques).toBe(2);
  });

  it('permite arrastar os cards com mouse, inclusive ao testar o layout mobile pelo PC', () => {
    const { host, c } = montar();
    ponteiro(host, 'pointerdown', 300, 100, 'mouse'); ponteiro(host, 'pointermove', 100, 100, 'mouse'); ponteiro(host, 'pointerup', 100, 100, 'mouse');
    expect(c.proximos).toBe(1); expect(c.inicios).toBe(1);
    ponteiro(host, 'pointerdown', 100, 100, 'mouse'); ponteiro(host, 'pointermove', 300, 100, 'mouse'); ponteiro(host, 'pointerup', 300, 100, 'mouse');
    expect(c.anteriores).toBe(1); expect(c.fins).toBe(2);
    const arrasteImagem = new Event('dragstart', { bubbles: true, cancelable: true });
    host.querySelector('button')!.dispatchEvent(arrasteImagem);
    expect(arrasteImagem.defaultPrevented).toBe(true);
  });

  it('não navega quando o carrossel está desabilitado', () => {
    const { host, c, fixture } = montar();
    c.desabilitado = true; fixture.changeDetectorRef.markForCheck(); fixture.detectChanges();
    ponteiro(host, 'pointerdown', 300); ponteiro(host, 'pointermove', 100); ponteiro(host, 'pointerup', 100);
    expect(c.proximos).toBe(0); expect(c.inicios).toBe(0);
  });

  it('move a animação contínua nos dois sentidos sem interromper a rolagem vertical', () => {
    const { host, fixture } = montar('.trilho');
    const trilho = host.querySelector<HTMLElement>('.trilho')!;
    const animacao = { currentTime: 5000, effect: { getComputedTiming: () => ({ duration: 12000 }) } };
    Object.defineProperty(trilho, 'getAnimations', { value: () => [animacao] });
    vi.spyOn(trilho.firstElementChild!, 'getBoundingClientRect').mockReturnValue({ width: 400 } as DOMRect);
    host.dispatchEvent(new WheelEvent('wheel', { deltaX: -100, cancelable: true }));
    expect(animacao.currentTime).toBe(2000);
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    expect(animacao.currentTime).toBe(5000);
    const vertical = new WheelEvent('wheel', { deltaY: 100, cancelable: true }); host.dispatchEvent(vertical);
    expect(vertical.defaultPrevented).toBe(false); expect(animacao.currentTime).toBe(5000);
    ponteiro(host, 'pointerdown', 300, 100, 'mouse'); ponteiro(host, 'pointermove', 100, 100, 'mouse'); fixture.detectChanges();
    expect(animacao.currentTime).toBe(11000); expect(host.classList.contains('arrastando')).toBe(true);
    ponteiro(host, 'pointermove', 300, 100, 'mouse'); ponteiro(host, 'pointercancel', 300); fixture.detectChanges();
    expect(animacao.currentTime).toBe(5000); expect(host.classList.contains('arrastando')).toBe(false);
  });

  it('permite rolar sem animação, inclusive com movimento reduzido', () => {
    const { host } = montar('.trilho');
    host.scrollLeft = 100;
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    expect(host.scrollLeft).toBe(200);
    host.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true }));
    expect(host.scrollLeft).toBe(100);
  });
});
