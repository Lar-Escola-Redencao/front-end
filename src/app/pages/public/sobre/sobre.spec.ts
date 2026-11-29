import { Component, EventEmitter, Output } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { Subject, of } from 'rxjs';
import { vi } from 'vitest';
import { Sobre } from './sobre';
import { CarrosselGestos } from 'src/app/shared/directives/carrossel-gestos';
import { ErroCarregamento } from '@components/erro-carregamento/erro-carregamento';
import { EstadoVazio } from 'src/app/components/estado-vazio/estado-vazio';
import {
  ConteudoSobre,
  SobrePublicoService,
} from 'src/app/shared/services/sobre/sobre-publico.service';

@Component({ selector: 'app-public-navbar', template: '' })
class NavbarTeste {}
@Component({ selector: 'app-public-footer', template: '' })
class FooterTeste {}
@Component({ selector: 'app-public-diretoria', template: '' })
class DiretoriaTeste { @Output() carregado = new EventEmitter<boolean>(); }
@Component({ selector: 'app-public-unidades', template: '' })
class UnidadesTeste { @Output() carregado = new EventEmitter<boolean>(); }

describe('Sobre', () => {
  let fixture: ComponentFixture<Sobre>;
  let resposta: Subject<ConteudoSobre>;
  let service: {
    obterConteudo: ReturnType<typeof vi.fn>;
    obterTotalUnidades: ReturnType<typeof vi.fn>;
    obterIndicadores: ReturnType<typeof vi.fn>;
  };
  const dados: ConteudoSobre = {
    texto: [
      {
        id: 1,
        titulo: 'Sobre o Lar Escola Redenção',
        conteudo: '<p>Missão cadastrada no CMS</p>',
        grupo: 'texto-sobre',
        ativo: true,
      },
    ],
    historia: [
      {
        id: 2,
        titulo: '1978',
        conteudo: 'Fundação da instituição',
        imagem: '/fundacao.jpg',
        ativo: true,
      },
      {
        id: 3,
        titulo: '1995',
        conteudo: 'Ampliação das atividades',
        imagem: '/ampliacao.jpg',
        ativo: true,
      },
    ],
    carrossel: [{ id: 4, titulo: 'Imagem Carrossel', imagem: '/atividades.jpg', ativo: true }],
  };

  beforeEach(async () => {
    resposta = new Subject<ConteudoSobre>();
    service = {
      obterConteudo: vi.fn(() => resposta.asObservable()),
      obterTotalUnidades: vi.fn(() => of(3)),
      obterIndicadores: vi.fn(() => of({ totalMeninos: 97, dataFundacao: '1978-08-29' })),
    };
    await TestBed.configureTestingModule({
      imports: [Sobre],
      providers: [
        { provide: SobrePublicoService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { fragment: null } } },
      ],
    })
      .overrideComponent(Sobre, {
        set: { imports: [CarrosselGestos, NavbarTeste, FooterTeste, DiretoriaTeste, UnidadesTeste, EstadoVazio, ErroCarregamento] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(Sobre);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  function carregar(conteudo: ConteudoSobre = dados): HTMLElement {
    resposta.next(conteudo);
    resposta.complete();
    fixture.detectChanges();
    fixture.debugElement.query(By.directive(DiretoriaTeste)).componentInstance.carregado.emit(true);
    fixture.debugElement.query(By.directive(UnidadesTeste)).componentInstance.carregado.emit(true);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('exibe sete desenvolvedores após as unidades e oculta a cópia dos leitores de tela', () => {
    const pagina = carregar();
    const secao = pagina.querySelector('#desenvolvedores')!;
    expect(pagina.querySelector('#unidades')!.nextElementSibling).toBe(secao);
    expect(secao.querySelector('h2')!.textContent).toBe('Desenvolvedores');
    const grupos = secao.querySelectorAll('.desenvolvedores-grupo');
    expect(grupos[0].querySelectorAll('.desenvolvedor-card')).toHaveLength(7);
    expect(grupos[0].querySelectorAll('img')).toHaveLength(7);
    expect(grupos[0].querySelector('.desenvolvedor-card h3')!.textContent).toBe('Ana Beatriz Rocha Duarte');
    expect(grupos[0].querySelector('img')!.getAttribute('src')).toBe('/images/desenvolvedores/ana.jpeg');
    expect(grupos[1].getAttribute('aria-hidden')).toBe('true');
    expect(grupos[1].querySelectorAll('[tabindex="-1"]')).toHaveLength(7);
  });

  it('permite pausar e retomar o carrossel de desenvolvedores pelo botão', () => {
    const pagina = carregar();
    const botao = pagina.querySelector<HTMLButtonElement>('.desenvolvedores-controle')!;
    const trilho = pagina.querySelector('.desenvolvedores-trilho')!;
    botao.click(); fixture.detectChanges();
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    expect(trilho.classList.contains('pausado')).toBe(true);
    expect(botao.getAttribute('aria-label')).toContain('Retomar');
    botao.click(); fixture.detectChanges();
    expect(botao.getAttribute('aria-pressed')).toBe('false');
    expect(trilho.classList.contains('pausado')).toBe(false);
  });

  it('usa o avatar de fallback se a foto de um desenvolvedor falhar', () => {
    const pagina = carregar();
    const desenvolvedores = (fixture.componentInstance as any).desenvolvedores;
    desenvolvedores[0].imagem = '/foto-indisponivel.jpg';
    fixture.changeDetectorRef.markForCheck(); fixture.detectChanges();
    const card = pagina.querySelector('.desenvolvedor-card')!;
    card.querySelector('img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('.desenvolvedor-fallback')).not.toBeNull();
  });

  function prepararAnimacaoDesenvolvedores(pagina: HTMLElement, tempo = 10000) {
    const carrossel = pagina.querySelector<HTMLElement>('.desenvolvedores-carrossel')!;
    const trilho = carrossel.querySelector<HTMLElement>('.desenvolvedores-trilho')!;
    const grupo = trilho.firstElementChild as HTMLElement;
    const animacao = { currentTime: tempo, effect: { getComputedTiming: () => ({ duration: 42000 }) } };
    Object.defineProperty(trilho, 'getAnimations', { configurable: true, value: () => [animacao] });
    vi.spyOn(grupo, 'getBoundingClientRect').mockReturnValue({ width: 1736 } as DOMRect);
    return { carrossel, animacao };
  }

  it('navega o mosaico de fotos nos dois sentidos pelo teclado e pela roda horizontal', () => {
    const pagina = carregar();
    const mosaico = pagina.querySelector<HTMLElement>('.mosaico')!;
    const trilho = mosaico.querySelector<HTMLElement>('.mosaico-trilho')!;
    const animacao = { currentTime: 5000, effect: { getComputedTiming: () => ({ duration: 12000 }) } };
    Object.defineProperty(trilho, 'getAnimations', { value: () => [animacao] });
    vi.spyOn(trilho.firstElementChild!, 'getBoundingClientRect').mockReturnValue({ width: 400 } as DOMRect);
    mosaico.dispatchEvent(new WheelEvent('wheel', { deltaX: 100, cancelable: true }));
    expect(animacao.currentTime).toBe(8000);
    mosaico.dispatchEvent(new WheelEvent('wheel', { deltaX: -100, cancelable: true }));
    expect(animacao.currentTime).toBe(5000);
    mosaico.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
    expect(animacao.currentTime).not.toBe(5000);
    mosaico.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true }));
    expect(animacao.currentTime).toBe(5000);
  });

  it('permite avançar e voltar pelo teclado sem setas visuais e sem reiniciar a animação', () => {
    const pagina = carregar();
    const { carrossel, animacao } = prepararAnimacaoDesenvolvedores(pagina);
    expect(pagina.querySelector('.desenvolvedores-navegar')).toBeNull();
    carrossel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(animacao.currentTime).toBe(16000);
    carrossel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    expect(animacao.currentTime).toBe(10000);
  });

  it('aceita rolagem horizontal e preserva a rolagem vertical da página', () => {
    const { carrossel, animacao } = prepararAnimacaoDesenvolvedores(carregar());
    const horizontal = new WheelEvent('wheel', { deltaX: -248, cancelable: true });
    carrossel.dispatchEvent(horizontal);
    expect(animacao.currentTime).toBe(4000);
    expect(horizontal.defaultPrevented).toBe(true);
    const vertical = new WheelEvent('wheel', { deltaY: 100, cancelable: true });
    carrossel.dispatchEvent(vertical);
    expect(vertical.defaultPrevented).toBe(false);
    expect(animacao.currentTime).toBe(4000);
  });

  it('volta pelo teclado ao fim do ciclo e mantém a pausa manual', () => {
    const pagina = carregar();
    const { carrossel, animacao } = prepararAnimacaoDesenvolvedores(pagina, 1000);
    pagina.querySelector<HTMLButtonElement>('.desenvolvedores-controle')!.click();
    carrossel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(animacao.currentTime).toBe(37000);
    expect(pagina.querySelector('.desenvolvedores-trilho')!.classList.contains('pausado')).toBe(true);
  });

  it('arrasta nos dois sentidos e libera o controle quando o gesto é cancelado', () => {
    const { carrossel, animacao } = prepararAnimacaoDesenvolvedores(carregar());
    const ponteiro = { pointerId: 1, isPrimary: true, button: 0, clientY: 100, bubbles: true, cancelable: true };
    carrossel.dispatchEvent(new PointerEvent('pointerdown', { ...ponteiro, clientX: 300 }));
    carrossel.dispatchEvent(new PointerEvent('pointermove', { ...ponteiro, clientX: 52 }));
    fixture.detectChanges();
    expect(animacao.currentTime).toBe(16000);
    expect(carrossel.classList.contains('arrastando')).toBe(true);
    carrossel.dispatchEvent(new PointerEvent('pointermove', { ...ponteiro, clientX: 300 }));
    expect(animacao.currentTime).toBe(10000);
    carrossel.dispatchEvent(new PointerEvent('pointercancel', ponteiro));
    fixture.detectChanges();
    expect(carrossel.classList.contains('arrastando')).toBe(false);
    carrossel.dispatchEvent(new PointerEvent('pointermove', { ...ponteiro, clientX: 52 }));
    expect(animacao.currentTime).toBe(10000);
  });

  it('continua navegável sem animação, usando a rolagem do contêiner', () => {
    const pagina = carregar();
    const { carrossel } = prepararAnimacaoDesenvolvedores(pagina);
    Object.defineProperty(carrossel.firstElementChild, 'getAnimations', { value: () => [] });
    carrossel.scrollLeft = 100;
    carrossel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(carrossel.scrollLeft).toBe(348);
    carrossel.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    expect(carrossel.scrollLeft).toBe(100);
  });

  it('exibe o carregamento enquanto aguarda o CMS', () => {
    const pagina: HTMLElement = fixture.nativeElement;
    expect(pagina.querySelector('[role="status"] .spinner-carregamento')).not.toBeNull();
    expect(pagina.querySelector('main')?.getAttribute('aria-busy')).toBe('true');
    expect(pagina.querySelector<HTMLElement>('.sobre-conteudo')?.hidden).toBe(true);
    expect(pagina.querySelector('.carregamento-pagina')).not.toBeNull();
  });

  it('aguarda também diretoria e unidades com um único spinner de página', () => {
    resposta.next(dados);
    resposta.complete();
    fixture.detectChanges();
    const pagina: HTMLElement = fixture.nativeElement;
    expect(pagina.querySelector('main')?.getAttribute('aria-busy')).toBe('true');
    fixture.debugElement.query(By.directive(DiretoriaTeste)).componentInstance.carregado.emit(true);
    fixture.detectChanges();
    expect(pagina.querySelector('.carregamento-pagina')).not.toBeNull();
    fixture.debugElement.query(By.directive(UnidadesTeste)).componentInstance.carregado.emit(true);
    fixture.detectChanges();
    expect(pagina.querySelector('.carregamento-pagina')).toBeNull();
    expect(pagina.querySelector<HTMLElement>('.sobre-conteudo')?.hidden).toBe(false);
  });

  it.each([false, true])('aguarda os indicadores e conclui também em caso de falha (%s)', falha => {
    fixture.destroy();
    const indicadores = new Subject<{ totalMeninos: number; dataFundacao: string }>();
    service.obterIndicadores.mockReturnValue(indicadores.asObservable());
    fixture = TestBed.createComponent(Sobre);
    fixture.detectChanges();
    const pagina = carregar();
    expect(pagina.querySelector('.carregamento-pagina')).not.toBeNull();

    if (falha) {
      indicadores.error(new Error('Indicadores indisponíveis'));
    } else {
      indicadores.next({ totalMeninos: 97, dataFundacao: '1978-08-29' });
      indicadores.complete();
    }
    fixture.detectChanges();
    expect(pagina.querySelector('.carregamento-pagina')).toBeNull();
    expect(pagina.querySelector<HTMLElement>('.sobre-conteudo')?.hidden).toBe(false);
  });

  it.each([
    ['2026-08-28T12:00:00', '47'],
    ['2026-08-29T12:00:00', '48'],
    ['2027-01-01T12:00:00', '48'],
  ])('exibe o total atual de 97 meninos e calcula anos completos em %s', (data, idade) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(data));
    fixture.destroy();
    fixture = TestBed.createComponent(Sobre);
    fixture.detectChanges();
    const pagina = carregar();
    expect(pagina.querySelector('.numero-atendidos strong')?.textContent).toBe('+97');
    expect(pagina.querySelector('.numero-anos strong')?.textContent).toBe(idade);
  });

  it('exibe parágrafos comuns como texto e mantém o conteúdo seguro', () => {
    const pagina = carregar({ ...dados, texto: [{ ...dados.texto[0], conteudo: 'Primeiro.\n\nSegundo <script>alert(1)</script>' }] });
    const texto = pagina.querySelector('.texto-institucional')!;
    expect(texto.textContent).toBe('Primeiro.\n\nSegundo <script>alert(1)</script>');
    expect(texto.querySelector('script')).toBeNull();
  });

  it('exibe o marco sem reservar espaço para uma imagem ausente', () => {
    const pagina = carregar({ ...dados, historia: [{ ...dados.historia[0], imagem: undefined }] });
    expect(pagina.querySelector('.historia-imagem')).toBeNull();
    expect(pagina.querySelector('.historia-sem-imagem')).not.toBeNull();
    expect(pagina.querySelector('.historia-ano')?.textContent).toBe('1978');
    expect(pagina.querySelector('.historia-descricao')?.textContent).toBe('Fundação da instituição');
  });

  it('remove a área de imagem quando a foto do marco falha', () => {
    const pagina = carregar();
    pagina.querySelector('.historia-imagem img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(pagina.querySelector('.historia-imagem')).toBeNull();
    expect(pagina.querySelector('.historia-descricao')?.textContent).toBe('Fundação da instituição');
  });

  it('preserva parágrafos do marco e exibe texto comum com segurança', () => {
    const conteudo = 'Primeiro parágrafo.\n\nSegundo parágrafo.\n<script>alert(1)</script>';
    const pagina = carregar({ ...dados, historia: [{ ...dados.historia[0], conteudo }] });
    const descricao = pagina.querySelector('.historia-descricao')!;
    expect(descricao.textContent).toBe(conteudo);
    expect(descricao.querySelector('script')).toBeNull();
  });

  it('renderiza textos, imagens e o total de unidades recebidos', () => {
    const pagina = carregar();
    expect(pagina.querySelector('.texto-institucional')?.textContent).toContain(
      'Missão cadastrada no CMS',
    );
    expect(pagina.querySelector('.mosaico img')?.getAttribute('src')).toBe('/atividades.jpg');
    expect(pagina.querySelector('.numero-unidades strong')?.textContent).toBe('3');
    expect(pagina.querySelector('main')?.getAttribute('aria-busy')).toBe('false');
  });

  it('troca o marco histórico e bloqueia as setas nas extremidades', () => {
    const pagina = carregar();
    const anterior = pagina.querySelector<HTMLButtonElement>('[aria-label="Marco anterior"]')!;
    const proximo = pagina.querySelector<HTMLButtonElement>('[aria-label="Próximo marco"]')!;
    const anos = pagina.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    anos.forEach((ano) => {
      ano.scrollIntoView = vi.fn();
    });
    expect(anterior.disabled).toBe(true);
    proximo.click();
    fixture.detectChanges();
    expect(pagina.querySelector('.historia-descricao')?.textContent).toBe(
      'Ampliação das atividades',
    );
    expect(anos[1].getAttribute('aria-selected')).toBe('true');
    expect(proximo.disabled).toBe(true);
    expect(anterior.disabled).toBe(false);
  });

  it('repete as oito imagens para um ciclo contínuo sem controle de pausa', () => {
    const carrossel = Array.from({ length: 8 }, (_, indice) => ({
      id: indice + 10,
      titulo: 'Foto',
      imagem: `/foto-${indice}.jpg`,
      ativo: true,
    }));
    const pagina = carregar({ ...dados, carrossel });
    const grupos = pagina.querySelectorAll('.mosaico-grupo');
    expect(grupos.length).toBeGreaterThanOrEqual(2);
    expect(grupos[0].querySelectorAll('img').length).toBe(8);
    expect(grupos[1].getAttribute('aria-hidden')).toBe('true');
    expect(pagina.querySelector('.mosaico button')).toBeNull();
    expect(pagina.querySelector('.mosaico')?.classList.contains('mosaico-animado')).toBe(true);
    expect(
      pagina.querySelector('.historia-ano')?.parentElement?.classList.contains('historia-card'),
    ).toBe(true);
  });

  it('adiciona cópias suficientes após ampliar a tela além de um grupo de fotos', () => {
    const carrossel = Array.from({ length: 8 }, (_, indice) => ({
      id: indice + 10, titulo: 'Foto', imagem: `/foto-${indice}.jpg`, ativo: true,
    }));
    const pagina = carregar({ ...dados, carrossel });
    const larguraOriginal = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 3840 });
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
      const grupos = pagina.querySelectorAll('.mosaico-grupo');
      expect(grupos.length).toBeGreaterThanOrEqual(4);
      expect(Array.from(grupos).every((grupo) => grupo.querySelectorAll('img').length === 8)).toBe(true);
    } finally {
      if (larguraOriginal) Object.defineProperty(window, 'innerWidth', larguraOriginal);
      window.dispatchEvent(new Event('resize'));
    }
  });

  it('permite navegar na linha do tempo pelo teclado', () => {
    const pagina = carregar();
    const anos = pagina.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    anos.forEach((ano) => {
      ano.scrollIntoView = vi.fn();
    });
    anos[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    fixture.detectChanges();
    expect(anos[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(anos[1]);
    anos[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    fixture.detectChanges();
    expect(anos[0].getAttribute('aria-selected')).toBe('true');
  });

  it('mostra mensagem amigável e permite tentar novamente após uma falha', () => {
    fixture.debugElement.query(By.directive(DiretoriaTeste)).componentInstance.carregado.emit(true);
    fixture.debugElement.query(By.directive(UnidadesTeste)).componentInstance.carregado.emit(true);
    resposta.error(new Error('Falha HTTP'));
    fixture.detectChanges();
    const pagina: HTMLElement = fixture.nativeElement;
    expect(pagina.querySelector('[role="alert"]')?.textContent).toContain('Não foi possível');
    expect(pagina.querySelector<HTMLElement>('.sobre-conteudo')?.hidden).toBe(true);
    resposta = new Subject<ConteudoSobre>();
    service.obterConteudo.mockReturnValue(resposta.asObservable());
    pagina.querySelector<HTMLButtonElement>('app-erro-carregamento button')!.click();
    fixture.detectChanges();
    expect(service.obterConteudo).toHaveBeenCalledTimes(2);
    expect(pagina.querySelector('[role="status"]')).not.toBeNull();
    carregar();
    expect(pagina.querySelector('[role="alert"]')).toBeNull();
    expect(pagina.querySelector('app-public-unidades')).not.toBeNull();
    expect(pagina.querySelector('app-public-diretoria')).not.toBeNull();
  });

  it('trata uma página sem textos ou marcos cadastrados', () => {
    const pagina = carregar({ texto: [], historia: [], carrossel: [] });
    expect(pagina.textContent).toContain(
      'As informações institucionais estarão disponíveis em breve',
    );
    expect(pagina.textContent).toContain('Nossa história estará disponível em breve');
    expect(pagina.querySelector('.mosaico')).toBeNull();
  });

  it('exibe fallback quando uma foto não pode ser carregada', () => {
    const pagina = carregar();
    pagina.querySelector<HTMLImageElement>('.mosaico img')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(pagina.querySelector('.mosaico img')).toBeNull();
    expect(pagina.querySelector('.mosaico [aria-label="Imagem indisponível"]')).not.toBeNull();
  });
});
