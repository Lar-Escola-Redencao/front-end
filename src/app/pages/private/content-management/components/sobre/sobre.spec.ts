import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { of, Subject, throwError } from 'rxjs';
import { vi } from 'vitest';

import { Sobre, TITULO_CARROSSEL } from './sobre';
import { Secao, SobreService } from './sobre.service';
import { validarAno } from 'src/app/shared/utils/form-validations';
import { Alertas } from 'src/app/shared/utils/alerts';

describe('Sobre', () => {
  let component: Sobre;
  let fixture: ComponentFixture<Sobre>;

  it.each(['texto', 'historia'] as const)('conta os últimos cem caracteres em %s e bloqueia acima do limite', tipo => {
    if (tipo === 'texto') {
      component.abaAtiva = 'texto';
      component.editarTexto();
    } else {
      component.abrirModalHistoria();
    }
    const controle = (tipo === 'texto' ? component.formTexto : component.formHistoria).get('conteudo')!;
    for (const restantes of [101, 100, 1, 0, 101]) {
      controle.setValue('a'.repeat(10000 - restantes));
      fixture.changeDetectorRef.markForCheck(); fixture.detectChanges();
      const seletor = tipo === 'texto' ? '.form-texto .contador-descricao' : 'app-modal-layout .contador-descricao';
      const contador = fixture.nativeElement.querySelector(seletor);
      if (restantes > 100) expect(contador).toBeNull();
      else expect(contador?.textContent).toContain(`${restantes} ${restantes === 1 ? 'caractere restante' : 'caracteres restantes'}`);
    }
    controle.setValue('a'.repeat(10001));
    expect(controle.hasError('maxlength')).toBe(true);
  });

  let sobreService: {
    obterIndicadores: ReturnType<typeof vi.fn>;
    listarSecoesAdmin: ReturnType<typeof vi.fn>;
    criarSecao: ReturnType<typeof vi.fn>;
    atualizarSecao: ReturnType<typeof vi.fn>;
    deletarSecao: ReturnType<typeof vi.fn>;
  };

  let toastr: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };

  it('valida o ano completo durante a digitação e ignora respostas de anos anteriores', () => {
    const antiga = new Subject<any>();
    sobreService.listarSecoesAdmin.mockReturnValueOnce(antiga);
    const input = document.createElement('input'); input.value = '2026';
    component.limitarAnoHistoria({ target: input } as unknown as Event);
    expect(component.validandoAnoHistoria).toBe(true);
    sobreService.listarSecoesAdmin.mockReturnValue(of({ content: [{ id: 99, titulo: '2027' }], page: { number: 0, totalPages: 1 } }));
    input.value = '2027'; component.limitarAnoHistoria({ target: input } as unknown as Event);
    expect(component.errosHistoria['titulo']).toContain('Já existe');
    expect(component.formHistoria.get('titulo')?.invalid).toBe(true);
    antiga.next({ content: [], page: { number: 0, totalPages: 1 } }); antiga.complete();
    expect(component.errosHistoria['titulo']).toContain('Já existe');
    expect(sobreService.criarSecao).not.toHaveBeenCalled();
  });

  it('permite manter o próprio ano na edição', () => {
    component.blocoSelecionadoId = 99;
    sobreService.listarSecoesAdmin.mockReturnValue(of({ content: [{ id: 99, titulo: '2026' }], page: { number: 0, totalPages: 1 } }));
    const input = document.createElement('input'); input.value = '2026';
    component.limitarAnoHistoria({ target: input } as unknown as Event);
    expect(component.errosHistoria['titulo']).toBeUndefined();
  });

  it('mostra ano duplicado no campo, preserva no blur e limpa ao corrigir', () => {
    component.formHistoria.patchValue({ titulo: '2026', conteudo: 'Acontecimento',
      imagem: new File(['imagem'], 'foto.png', { type: 'image/png' }) });
    const mensagem = 'Já existe um registro para 2026.';
    sobreService.criarSecao.mockReturnValue(throwError(() => ({ status: 409, error: { message: mensagem } })));
    component.salvarHistoria();
    expect(component.errosHistoria['titulo']).toBe(mensagem);
    expect(component.formHistoria.get('titulo')?.invalid).toBe(true);
    expect(toastr.error).not.toHaveBeenCalled();
    component.verificarErrosHistoria(); expect(component.errosHistoria['titulo']).toBe(mensagem);
    const input = document.createElement('input'); input.value = '2027';
    component.limitarAnoHistoria({ target: input } as unknown as Event);
    expect(component.errosHistoria['titulo']).toBeUndefined();
    expect(component.formHistoria.get('titulo')?.hasError('custom')).toBe(false);
  });

  beforeEach(async () => {
    sobreService = {
      obterIndicadores: vi.fn().mockReturnValue(of({ totalMeninos: 140, totalMatriculasAtivas: 149, dataFundacao: '1978-08-29' })),
      listarSecoesAdmin: vi.fn().mockReturnValue(
        of({ content: [], page: { size: 50, number: 0, totalElements: 0, totalPages: 0 } }),
      ),
      criarSecao: vi.fn(),
      atualizarSecao: vi.fn(),
      deletarSecao: vi.fn(),
    };

    toastr = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [Sobre],
      providers: [
        provideAnimations(),
        provideRouter([]),
        { provide: SobreService, useValue: sobreService },
        { provide: ToastrService, useValue: toastr },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Sobre);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it.each(['texto', 'carrossel'] as const)('mostra o erro padrão e permite nova tentativa na aba %s', aba => {
    component.abaAtiva = aba;
    component.erroPagina = true;
    component.carregandoPagina = false;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    const tentarNovamente = vi.spyOn(component, 'tentarNovamentePagina');
    const painel = fixture.nativeElement.querySelector('.estado-pagina-erro') as HTMLElement;
    expect(painel.textContent).toContain('Não foi possível carregar os dados. Tente novamente.');
    painel.querySelector('button')!.click();
    expect(tentarNovamente).toHaveBeenCalledOnce();
    expect(component.erroPagina).toBe(false);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('fecha a ajuda ao clicar fora ou pressionar Escape, preservando cliques dentro', () => {
    component.abaAtiva = 'numeros';
    component.carregarIndicadoresNumeros();
    fixture.detectChanges();
    const ajuda = fixture.nativeElement.querySelector('.aba-com-ajuda app-ajuda-aba button') as HTMLButtonElement;
    ajuda.click(); fixture.detectChanges();
    document.querySelector<HTMLElement>('.painel-ajuda')!.click(); fixture.detectChanges();
    expect(ajuda.getAttribute('aria-expanded')).toBe('true');
    document.body.click();
    fixture.detectChanges();
    expect(ajuda.getAttribute('aria-expanded')).toBe('false');
    ajuda.click(); fixture.detectChanges();
    ajuda.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(ajuda.getAttribute('aria-expanded')).toBe('false');
  });

  it('mostra a prévia automática e salva quantidade manual sem arredondamento', () => {
    component.abaAtiva = 'numeros';
    component.carregarIndicadoresNumeros();
    fixture.detectChanges();
    expect(component.previaNumeros).toBe('+140');
    expect(sobreService.listarSecoesAdmin).toHaveBeenCalledWith(0, 1, undefined, 'osc-em-numeros');
    component.formNumeros.patchValue({ modo: 'PERSONALIZADO', quantidade: 7 });
    expect(component.previaNumeros).toBe('+7');
    const resposta = new Subject<Secao>();
    sobreService.criarSecao.mockReturnValue(resposta);
    component.salvarNumeros(); component.salvarNumeros();
    expect(sobreService.criarSecao).toHaveBeenCalledOnce();
    const dto = sobreService.criarSecao.mock.calls[0][0];
    expect(JSON.parse(dto.conteudo)).toEqual({ modo: 'PERSONALIZADO', quantidade: 7 });
    expect(dto.grupo).toBe('osc-em-numeros');
    resposta.next({ id: 90, ...dto }); resposta.complete();
    expect(component.temAlteracoesNumeros).toBe(false);
    expect(component.previaNumeros).toBe('+7');
    component.formNumeros.get('modo')!.setValue('MATRICULAS_ATIVAS');
    sobreService.atualizarSecao.mockImplementation((id, dados) => of({ id, ...dados }));
    component.salvarNumeros();
    expect(sobreService.atualizarSecao).toHaveBeenCalledWith(90, expect.objectContaining({ conteudo: JSON.stringify({ modo: 'MATRICULAS_ATIVAS', quantidade: null }) }));
    expect(component.previaNumeros).toBe('+140');
  });

  it('valida o valor manual, conserva os dados em falha e restaura ao cancelar', () => {
    component.carregarIndicadoresNumeros();
    component.formNumeros.get('modo')!.setValue('PERSONALIZADO');
    for (const quantidade of [null, 0, -1, 1.5, 2147483648]) {
      component.formNumeros.get('quantidade')!.setValue(quantidade);
      component.salvarNumeros();
      expect(component.formNumeros.invalid).toBe(true);
      expect(component.previaNumeros).toBe('—');
    }
    expect(sobreService.criarSecao).not.toHaveBeenCalled();
    component.formNumeros.get('quantidade')!.setValue(151);
    sobreService.criarSecao.mockReturnValue(throwError(() => new Error('Falha')));
    component.salvarNumeros();
    expect(component.formNumeros.enabled).toBe(true);
    expect(component.previaNumeros).toBe('+151');
    expect(component.formularioTemAlteracoesNaoSalvas()).toBe(true);
    expect(component.erroNumeros).toContain('Não foi possível salvar');
    component.cancelarNumeros();
    expect(component.temAlteracoesNumeros).toBe(false);
    expect(component.previaNumeros).toBe('+140');
  });

  it('reabre a quantidade salva e só descarta a edição ao confirmar a troca de aba', async () => {
    sobreService.listarSecoesAdmin.mockReturnValue(of({ content: [{ id: 90, grupo: 'osc-em-numeros', ativo: true,
      conteudo: JSON.stringify({ modo: 'PERSONALIZADO', quantidade: 151 }) }], page: { totalPages: 1 } }));
    component.carregarIndicadoresNumeros();
    expect(component.previaNumeros).toBe('+151');
    expect(component.temAlteracoesNumeros).toBe(false);
    component.abaAtiva = 'numeros';
    component.formNumeros.get('quantidade')!.setValue(160);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    const confirmar = vi.spyOn(Alertas, 'confirmarDescarte').mockResolvedValue(false);
    await component.mudarAba('historia');
    expect(navegar).not.toHaveBeenCalled();
    expect(component.previaNumeros).toBe('+160');
    confirmar.mockResolvedValue(true);
    await component.mudarAba('historia');
    expect(navegar).toHaveBeenCalled();
    expect(component.previaNumeros).toBe('+151');
    confirmar.mockRestore();
  });

  it('não considera uma seleção de imagem desfeita como alteração no marco histórico', () => {
    component.abrirModalHistoria({ id: 1, titulo: '2000', conteudo: 'Fundação', ativo: true } as Secao);
    const imagem = component.formHistoria.get('imagem')!;
    imagem.setValue(new File(['imagem'], 'foto.png', { type: 'image/png' }));
    imagem.markAsDirty();
    expect(component.temAlteracoesHistoria).toBe(true);
    imagem.setValue(null);
    expect(component.temAlteracoesHistoria).toBe(false);
  });

  it('permite tentar salvar o texto sobre vazio quando ainda não existe registro', () => {
    component.abaAtiva = 'texto';
    component.editarTexto();
    fixture.detectChanges();
    const salvar = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
    expect(salvar.disabled).toBe(false);
    salvar.click();
    fixture.detectChanges();
    expect(component.formTexto.get('conteudo')!.touched).toBe(true);
    expect(fixture.nativeElement.querySelector('.error-text')).toBeTruthy();
    expect(sobreService.criarSecao).not.toHaveBeenCalled();
  });

  // -----------------------------------------------------------------
  // validarAno()
  // -----------------------------------------------------------------

  describe('validarAno()', () => {
    const executar = (valor: string) => validarAno()({ value: valor } as any);

    it('rejeita texto que não é um ano', () => {
      expect(executar('Nossa fundação')).toEqual({ anoInvalido: { valor: 'Nossa fundação' } });
    });

    it('rejeita um número com menos de 4 dígitos', () => {
      expect(executar('20')).toEqual({ anoInvalido: { valor: '20' } });
    });

    it('rejeita um número com mais de 4 dígitos', () => {
      expect(executar('20155')).toEqual({ anoInvalido: { valor: '20155' } });
    });

    it('aceita um ano válido no passado', () => {
      expect(executar('1999')).toBeNull();
    });

    it('aceita um ano válido recente', () => {
      expect(executar('2024')).toBeNull();
    });

    it('aceita qualquer ano com exatamente 4 dígitos', () => {
      expect(executar('1111')).toBeNull();
      expect(executar('2424')).toBeNull();
    });
  });

  // -----------------------------------------------------------------
  // Classificação de seções da página Sobre
  // -----------------------------------------------------------------

  describe('classificarSecoes()', () => {
    const secao = (id: number, titulo: string): Secao => ({
      id, titulo, ativo: true,
      grupo: titulo === TITULO_CARROSSEL ? 'carrossel' : /^\d{4}$/.test(titulo) ? 'historia' : 'texto-sobre',
    });

    it('separa corretamente texto, carrossel e história', () => {
      const secoes: Secao[] = [
        secao(1, 'Quem somos'),
        secao(2, TITULO_CARROSSEL),
        secao(3, TITULO_CARROSSEL),
        secao(4, TITULO_CARROSSEL),
        secao(5, '1999'),
        secao(6, '2010'),
      ];

      const resultado = component.classificarSecoes(secoes);

      expect(resultado.texto?.id).toBe(1);
      expect(resultado.carrossel.map((s) => s.id)).toEqual([2, 3, 4]);
      expect(resultado.historia.map((s) => s.id)).toEqual([5, 6]);
    });

    it('não classifica nenhuma seção como texto quando só existem carrossel/história', () => {
      const secoes: Secao[] = [secao(1, TITULO_CARROSSEL), secao(2, '2020')];

      const resultado = component.classificarSecoes(secoes);

      expect(resultado.texto).toBeNull();
    });
  });

  // -----------------------------------------------------------------
  // Grade fixa de 8 slots do carrossel
  // -----------------------------------------------------------------

  describe('montarSlotsCarrossel()', () => {
    const secao = (id: number): Secao => ({ id, titulo: TITULO_CARROSSEL, ativo: true, ordem: id });

    it('sempre produz 8 slots, mesmo recebendo menos seções da API', () => {
      const slots = component.montarSlotsCarrossel([secao(3), secao(1), secao(2)]);

      expect(slots.length).toBe(8);
      expect(slots[0]?.id).toBe(1);
      expect(slots[1]?.id).toBe(2);
      expect(slots[2]?.id).toBe(3);
      expect(slots.slice(3).every((slot) => slot === null)).toBe(true);
    });

    it('sempre produz 8 slots mesmo sem nenhuma seção de carrossel', () => {
      const slots = component.montarSlotsCarrossel([]);

      expect(slots.length).toBe(8);
      expect(slots.every((slot) => slot === null)).toBe(true);
    });

    it('nunca excede 8 slots, mesmo recebendo mais de 8 seções', () => {
      const secoes = Array.from({ length: 12 }, (_, indice) => secao(indice + 1));

      const slots = component.montarSlotsCarrossel(secoes);

      expect(slots.length).toBe(8);
    });
  });

  // -----------------------------------------------------------------
  // Arquivo escolhido pra um slot do carrossel
  // -----------------------------------------------------------------

  describe('onArquivoSlotSelecionado()', () => {
    const selecionar = (arquivo: File, indice: number) => {
      const input = { files: [arquivo], value: arquivo.name };
      component.onArquivoSlotSelecionado({ target: input } as unknown as Event, indice);
      return input;
    };

    it('nenhum slot mostra erro antes de alguém tentar enviar um arquivo', () => {
      expect(component.erroSlot.every((erro) => erro === null)).toBe(true);
    });

    it('mostra os formatos aceitos só no slot que recebeu um formato inválido, sem enviar nada', () => {
      const input = selecionar(new File(['x'], 'animacao.gif', { type: 'image/gif' }), 2);

      expect(component.erroSlot[2]).toBe('Formato de arquivo inválido. Use PNG, JPEG, JPG ou WEBP.');
      expect(component.erroSlot.filter((erro) => erro !== null).length).toBe(1);
      expect(input.value).toBe('');
      expect(sobreService.criarSecao).not.toHaveBeenCalled();
      expect(sobreService.atualizarSecao).not.toHaveBeenCalled();
    });

    it('mostra o limite de tamanho quando a imagem passa de 10MB', () => {
      const arquivo = new File(['x'], 'grande.png', { type: 'image/png' });
      Object.defineProperty(arquivo, 'size', { value: 11 * 1024 * 1024 });

      selecionar(arquivo, 0);

      expect(component.erroSlot[0]).toBe('O arquivo deve ter no máximo 10MB.');
      expect(sobreService.criarSecao).not.toHaveBeenCalled();
    });

    it('limpa o erro do slot quando depois é escolhida uma imagem válida', () => {
      sobreService.criarSecao.mockReturnValue(of({ id: 1, titulo: TITULO_CARROSSEL, ativo: true }));
      selecionar(new File(['x'], 'animacao.gif', { type: 'image/gif' }), 2);

      selecionar(new File(['x'], 'foto.png', { type: 'image/png' }), 2);

      expect(component.erroSlot[2]).toBeNull();
      expect(sobreService.criarSecao).toHaveBeenCalledTimes(1);
    });
  });
});
