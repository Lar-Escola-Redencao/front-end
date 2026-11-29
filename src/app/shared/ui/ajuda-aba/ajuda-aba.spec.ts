import { ComponentFixture, TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { AjudaAba } from './ajuda-aba';

describe('Ajuda nas abas', () => {
  let fixture: ComponentFixture<AjudaAba>;
  let overlay: HTMLElement;
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AjudaAba] }).compileComponents();
    fixture = TestBed.createComponent(AjudaAba);
    fixture.componentRef.setInput('rotulo', 'Sobre os registros arquivados');
    fixture.componentRef.setInput('texto', 'As alterações continuam disponíveis para consulta.');
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.detectChanges();
  });

  it('abre com um clique e fecha com outro no ícone', () => {
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    botao.click(); fixture.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('true');
    expect(overlay.textContent).toContain('continuam disponíveis');
    botao.click(); fixture.detectChanges();
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    expect(overlay.querySelector('.painel-ajuda')).toBeNull();
  });

  it('mantém cliques dentro e fecha ao clicar fora ou pressionar Escape', () => {
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    botao.click(); fixture.detectChanges();
    overlay.querySelector<HTMLElement>('.painel-ajuda')!.click(); fixture.detectChanges();
    expect(fixture.componentInstance.aberta()).toBe(true);
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    document.body.click(); fixture.detectChanges();
    expect(fixture.componentInstance.aberta()).toBe(false);
    botao.click(); fixture.detectChanges();
    botao.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); fixture.detectChanges();
    expect(fixture.componentInstance.aberta()).toBe(false);
  });
});
