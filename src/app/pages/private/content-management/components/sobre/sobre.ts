import { ContadorCaracteres } from 'src/app/shared/ui/contador-caracteres/contador-caracteres';
import { LIMITE_TEXTO_LONGO } from 'src/app/shared/utils/limites-texto';
import { AnexoDrop } from 'src/app/shared/directives/anexo-drop';
import { AbasResponsivas } from 'src/app/shared/directives/abas-responsivas';
import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, of, Subscription, switchMap, expand, reduce, forkJoin } from 'rxjs';
import { ToastrService } from 'ngx-toastr';

import {
  mapearErrosFormulario,
  obterMensagemErro,
  validarAno,
  validarArquivo,
  validarImagem,
} from 'src/app/shared/utils/form-validations';
import { Alertas } from 'src/app/shared/utils/alerts';

import { ComponentComAlteracoesNaoSalvas } from 'src/app/shared/guards/can-deactivate.guard';
import { ModalLayout } from '@components/modal-layout/modal-layout';
import { TabelaLayout, TabelaColuna, TabelaAcao } from '@components/tabela-layout/tabela-layout';
import { Paginacao } from '@components/paginacao/paginacao';
import { BarraBusca } from '@components/barra-busca/barra-busca';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { AjudaAba } from 'src/app/shared/ui/ajuda-aba/ajuda-aba';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { Secao, SobreService } from './sobre.service';
import {
  CampoOrdenacao,
  TAMANHO_PAGINA_MAXIMO,
  alternarOrdenacao,
  analisarOrdenacao,
  lerParametrosPagina,
} from 'src/app/shared/utils/paginacao-url';
import { environment } from 'src/environments/environment';

/** Título fixo que identifica as seções do carrossel — nunca aparece na UI. */
export const TITULO_CARROSSEL = 'Imagem Carrossel';

import { textoParaEdicao } from 'src/app/shared/utils/texto-paragrafos';

const GRUPO_TEXTO_SOBRE = 'texto-sobre';
const GRUPO_HISTORIA = 'historia';
const GRUPO_CARROSSEL = 'carrossel';
const GRUPO_NUMEROS = 'osc-em-numeros';

type AbaSobre = 'texto' | 'carrossel' | 'historia' | 'numeros';

interface ClassificacaoSecoes {
  texto: Secao | null;
  carrossel: Secao[];
  historia: Secao[];
}

@Component({
  selector: 'app-sobre',
  standalone: true,
  imports: [ContadorCaracteres,
    AnexoDrop,
    AbasResponsivas,
    CommonModule,
    ReactiveFormsModule,
    ModalLayout,
    TabelaLayout,
    Paginacao,
    BarraBusca,
    MatFormFieldModule,
    MatInputModule,
    AjudaAba,
    MatSlideToggleModule,
  ],
  templateUrl: './sobre.html',
  styleUrl: './sobre.css',
})
export class Sobre implements OnInit, OnDestroy, ComponentComAlteracoesNaoSalvas {
  readonly ajudaMeninos = [
    { rotulo: 'Quantidade de matrículas ativas', texto: 'Usa como base as matrículas ativas dos meninos cadastrados no sistema. A quantidade é atualizada automaticamente e arredondada para baixo de 10 em 10. Por exemplo, 155 matrículas ativas exibem +150.' },
    { rotulo: 'Personalizar', texto: 'Permite informar uma quantidade inteira maior que zero. O valor aparece com o sinal de “+”, sem arredondamento. Por exemplo, 100 exibe +100.' },
  ];

  readonly TOTAL_SLOTS_CARROSSEL = 8;

  abaAtiva: AbaSobre = 'historia';

  secaoNumeros: Secao | null = null;
  formNumeros: FormGroup;
  salvandoNumeros = false;
  carregandoIndicadores = false;
  erroIndicadores = false;
  erroNumeros = '';
  totalAutomatico: number | null = null;
  private inicialNumeros = JSON.stringify({ modo: 'MATRICULAS_ATIVAS', quantidade: null });
  private numerosSub?: Subscription;
  private indicadoresSub?: Subscription;
  private modoNumerosSub?: Subscription;

  /** Carregamento/erro do fetch único usado pelas Abas 1 e 2 (texto + carrossel). */
  carregandoPagina = false;
  erroPagina = false;

  private routeSub?: Subscription;
  private listaSub?: Subscription;
  private consultaAnoSub?: Subscription;
  validandoAnoHistoria = false;

  /** Termo da barra de busca da aba Nossa História, espelhado em ?search= na URL. */
  busca = '';

  // ---------------------------------------------------------------
  // ABA 1 — TEXTO SOBRE (só edição, sem adicionar/excluir)
  // ---------------------------------------------------------------

  secaoTexto: Secao | null = null;
  formTexto: FormGroup;
  errosTexto: { [key: string]: string } = {};
  isLoadingTexto = false;
  editandoTexto = false;
  private valoresOriginaisTexto: any = null;

  // ---------------------------------------------------------------
  // ABA 2 — IMAGENS CARROSSEL (10 slots fixos, só substituição)
  // ---------------------------------------------------------------

  slotsCarrossel: (Secao | null)[] = new Array(this.TOTAL_SLOTS_CARROSSEL).fill(null);
  previewSlot: (string | null)[] = new Array(this.TOTAL_SLOTS_CARROSSEL).fill(null);
  carregandoSlot: boolean[] = new Array(this.TOTAL_SLOTS_CARROSSEL).fill(false);
  erroSlot: (string | null)[] = new Array(this.TOTAL_SLOTS_CARROSSEL).fill(null);

  // ---------------------------------------------------------------
  // ABA 3 — NOSSA HISTÓRIA (CRUD completo)
  // ---------------------------------------------------------------

  blocosHistoria: Secao[] = [];

  pagina = 0;
  tamanho = 10;
  sort: string | undefined;
  ordenacao: CampoOrdenacao | null = null;
  totalElementos = 0;
  totalPaginas = 0;
  carregandoLista = false;
  erroLista = false;

  modalHistoriaAberto = false;
  modoEdicaoHistoria = false;
  blocoSelecionadoId: number | null = null;
  formHistoria: FormGroup;
  errosHistoria: { [key: string]: string } = {};
  isLoadingHistoria = false;
  modalHistoriaTremendo = false;
  private valoresOriginaisHistoria: any = null;

  imagemPreviewHistoria: string | null = null;
  nomeArquivoHistoria = '';
  private imagemSelecionadaHistoria: File | null = null;

  colunasHistoria: TabelaColuna<Secao>[] = [
    { chave: 'titulo', titulo: 'Ano', principalMobile: true, ordenavel: true },
    { chave: 'conteudo', titulo: 'Descrição', formatar: (valor: string) => valor || '-' },
    { chave: 'imagem', titulo: 'Imagem', tipo: 'imagem' },
    { chave: 'ativo', titulo: 'Exibição', tipo: 'status', ordenavel: true },
  ];

  acoesTabela: TabelaAcao<Secao>[] = [
    { icone: 'edit', tooltip: 'Editar', acao: 'editar' },
    { icone: 'delete', tooltip: 'Excluir', acao: 'excluir' },
  ];

  readonly limiteDescricao = LIMITE_TEXTO_LONGO;

  constructor(
    private fb: FormBuilder,
    private sobreService: SobreService,
    private toastr: ToastrService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private route: ActivatedRoute,
    private router: Router,
  ) {
    this.formNumeros = this.fb.group({ modo: ['MATRICULAS_ATIVAS', Validators.required], quantidade: [null] });
    this.modoNumerosSub = this.formNumeros.get('modo')!.valueChanges.subscribe(() => this.validarQuantidadeNumeros());
    this.formTexto = this.fb.group({
      conteudo: ['', [Validators.required, Validators.maxLength(this.limiteDescricao)]],
    });

    this.formHistoria = this.fb.group({
      titulo: ['', [Validators.required, validarAno()]],
      conteudo: ['', [Validators.required, Validators.maxLength(this.limiteDescricao)]],
      imagem: [null, [validarImagem()]],
      ativo: [true],
    });
  }

  ngOnInit(): void {
    // Texto e Carrossel não dependem de página/ordenação — carregam juntos,
    // uma vez, independente de qual aba está ativa.
    this.carregarSecoesBasicas();

    this.routeSub = this.route.queryParamMap.subscribe((params) => {
      const { pagina, tamanho, sort } = lerParametrosPagina(params);
      this.pagina = pagina;
      this.tamanho = tamanho;
      this.sort = sort;
      this.ordenacao = analisarOrdenacao(sort);
      this.abaAtiva = this.lerAbaValida(params.get('aba'));
      if (this.abaAtiva === 'numeros') this.carregarIndicadoresNumeros();
      this.busca = params.get('search') ?? '';

      if (this.abaAtiva === 'historia') {
        this.carregarHistoria();
      }
    });
  }

  ngOnDestroy(): void {
    this.numerosSub?.unsubscribe();
    this.indicadoresSub?.unsubscribe();
    this.modoNumerosSub?.unsubscribe();
    this.consultaAnoSub?.unsubscribe();
    this.routeSub?.unsubscribe();
    this.listaSub?.unsubscribe();
  }

  private lerAbaValida(valor: string | null): AbaSobre {
    return valor === 'texto' || valor === 'carrossel' || valor === 'numeros' ? valor : 'historia';
  }

  async mudarAba(aba: AbaSobre): Promise<void> {
    if (aba === this.abaAtiva) {
      return;
    }

    if (this.salvandoNumeros) return;
    if (this.temAlteracoesNumeros) {
      if (!await Alertas.confirmarDescarte()) return;
      this.cancelarNumeros();
    }
    this.navegar({ aba, page: 0, sort: null, search: null });
  }

  /** Atualiza a URL (?search=termo); o queryParamMap.subscribe refaz o GET sem recarregar a página. */
  buscar(termo: string): void {
    this.navegar({ page: 0, search: termo || null });
  }

  private navegar(queryParams: Record<string, any>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  // ---------------------------------------------------------------
  // CLASSIFICAÇÃO DE SEÇÕES (regra de negócio pura, testável isolada)
  // ---------------------------------------------------------------

  /**
   * A Secao do back não tem campo de tipo, então a página Sobre decide a
   * que aba cada seção pertence pelo título: Carrossel usa sempre o mesmo
   * título fixo (TITULO_CARROSSEL); Nossa História é qualquer seção cujo
   * título é um ano de 4 dígitos; Texto Sobre é a primeira seção que sobra.
   */
  classificarSecoes(secoes: Secao[]): ClassificacaoSecoes {
    const carrossel = secoes.filter((secao) => secao.grupo === GRUPO_CARROSSEL);
    const historia = secoes.filter((secao) => secao.grupo === GRUPO_HISTORIA);
    const texto = secoes.find((secao) => secao.grupo === GRUPO_TEXTO_SOBRE) ?? null;

    return { texto, carrossel, historia };
  }

  /** A grade do carrossel tem tamanho fixo: sempre 8 slots, nunca derivado da API. */
  montarSlotsCarrossel(secoesCarrossel: Secao[]): (Secao | null)[] {
    const slots: (Secao | null)[] = new Array(this.TOTAL_SLOTS_CARROSSEL).fill(null);

    secoesCarrossel.forEach((secao) => {
      const indice = (secao.ordem ?? 0) - 1;
      if (indice >= 0 && indice < this.TOTAL_SLOTS_CARROSSEL) {
        slots[indice] = secao;
      }
    });

    return slots;
  }

  carregarSecoesBasicas(): void {
    this.carregandoPagina = true;
    this.erroPagina = false;

    this.sobreService.listarSecoesAdmin(0, TAMANHO_PAGINA_MAXIMO).subscribe({
      next: (resposta) => {
        this.ngZone.run(() => {
          const { texto, carrossel } = this.classificarSecoes(resposta.content);
          this.secaoTexto = texto;
          this.slotsCarrossel = this.montarSlotsCarrossel(carrossel);
          this.preencherFormTexto();
          this.carregandoPagina = false;
          this.cdr.detectChanges();
        });
      },
      error: () => {
        this.ngZone.run(() => {
          this.carregandoPagina = false;
          this.erroPagina = true;
          this.cdr.detectChanges();
        });
      },
    });
  }

  tentarNovamentePagina(): void {
    this.carregarSecoesBasicas();
  }

  private preencherNumeros(): void {
    const config = this.secaoNumeros?.conteudo ? JSON.parse(this.secaoNumeros.conteudo) : null;
    this.formNumeros.reset({ modo: config?.modo ?? 'MATRICULAS_ATIVAS', quantidade: config?.quantidade ?? null });
    this.validarQuantidadeNumeros();
    this.inicialNumeros = JSON.stringify(this.formNumeros.getRawValue());
    this.erroNumeros = '';
  }

  private validarQuantidadeNumeros(): void {
    const controle = this.formNumeros.get('quantidade')!;
    controle.setValidators(this.formNumeros.get('modo')!.value === 'PERSONALIZADO'
      ? [Validators.required, Validators.min(1), Validators.max(2147483647),
          c => c.value != null && !Number.isInteger(c.value) ? { inteiro: true } : null] : []);
    controle.updateValueAndValidity({ emitEvent: false });
  }

  get temAlteracoesNumeros(): boolean {
    return JSON.stringify(this.formNumeros.getRawValue()) !== this.inicialNumeros;
  }

  get previaNumeros(): string {
    if (this.formNumeros.get('modo')!.value === 'MATRICULAS_ATIVAS') {
      return this.totalAutomatico == null ? '—' : `+${this.totalAutomatico}`;
    }
    const controle = this.formNumeros.get('quantidade')!;
    return (controle.valid || controle.disabled) && controle.value != null ? `+${controle.value}` : '—';
  }

  carregarIndicadoresNumeros(): void {
    this.indicadoresSub?.unsubscribe();
    this.carregandoIndicadores = true;
    this.erroIndicadores = false;
    this.indicadoresSub = forkJoin({
      indicadores: this.sobreService.obterIndicadores(),
      secoes: this.sobreService.listarSecoesAdmin(0, 1, undefined, GRUPO_NUMEROS),
    }).subscribe({
      next: ({ indicadores, secoes }) => {
        this.secaoNumeros = secoes.content[0] ?? null;
        this.preencherNumeros();
        this.totalAutomatico = Math.floor((indicadores.totalMatriculasAtivas ?? indicadores.totalMeninos) / 10) * 10;
        this.carregandoIndicadores = false;
        this.cdr.markForCheck();
      },
      error: () => { this.carregandoIndicadores = false; this.erroIndicadores = true; this.cdr.markForCheck(); },
    });
  }

  cancelarNumeros(): void {
    if (this.salvandoNumeros) return;
    this.preencherNumeros();
  }

  salvarNumeros(): void {
    if (this.salvandoNumeros || this.carregandoPagina || this.erroPagina || !this.temAlteracoesNumeros) return;
    this.formNumeros.markAllAsTouched();
    if (this.formNumeros.invalid) return;
    const valor = this.formNumeros.getRawValue();
    const conteudo = JSON.stringify({ modo: valor.modo,
      quantidade: valor.modo === 'PERSONALIZADO' ? valor.quantidade : null });
    this.salvandoNumeros = true;
    this.erroNumeros = '';
    this.formNumeros.disable();
    const dto = { titulo: 'OSC em números', grupo: GRUPO_NUMEROS, conteudo, ativo: true };
    const requisicao = this.secaoNumeros ? this.sobreService.atualizarSecao(this.secaoNumeros.id, dto)
      : this.sobreService.criarSecao(dto);
    this.numerosSub = requisicao.subscribe({
      next: secao => {
        this.secaoNumeros = secao;
        this.salvandoNumeros = false;
        this.formNumeros.enable();
        this.preencherNumeros();
        this.toastr.success('OSC em números salvo.');
        this.cdr.markForCheck();
      },
      error: erro => {
        this.salvandoNumeros = false;
        this.formNumeros.enable();
        this.erroNumeros = erro.error?.message ?? 'Não foi possível salvar as alterações. Tente novamente.';
        this.cdr.markForCheck();
      },
    });
  }

  // ---------------------------------------------------------------
  // ABA 1 — TEXTO SOBRE
  // ---------------------------------------------------------------

  private preencherFormTexto(): void {
    this.formTexto.reset({
      conteudo: textoParaEdicao(this.secaoTexto?.conteudo ?? ''),
    });
    this.formTexto.markAsPristine();
    this.valoresOriginaisTexto = this.formTexto.getRawValue();
    this.formTexto.disable();
    this.editandoTexto = false;
  }

  get temAlteracoesTexto(): boolean {
    return JSON.stringify(this.formTexto.getRawValue()) !== JSON.stringify(this.valoresOriginaisTexto);
  }

  verificarErrosTexto(): void {
    this.errosTexto = mapearErrosFormulario(this.formTexto);
  }

  editarTexto(): void {
    this.editandoTexto = true;
    this.formTexto.enable();
    this.cdr.detectChanges();
  }

  cancelarEdicaoTexto(): void {
    this.preencherFormTexto();
    this.errosTexto = {};
    this.cdr.detectChanges();
  }

  salvarTexto(): void {
    this.formTexto.markAllAsTouched();
    this.verificarErrosTexto();

    if (this.formTexto.invalid) {
      return;
    }

    if (this.secaoTexto && !this.temAlteracoesTexto) {
      this.toastr.info('Nenhum dado foi alterado.', 'Aviso');
      return;
    }

    this.isLoadingTexto = true;
    const { conteudo } = this.formTexto.value;

    // Enquanto a seção de texto ainda não existe, Salvar cria o registro;
    // depois disso, sempre atualiza o mesmo id. Não é um botão de
    // "adicionar" — é a mesma ação Salvar em dois estados possíveis.
    const request = this.secaoTexto
      ? this.sobreService.atualizarSecao(this.secaoTexto.id, {
          conteudo,
          ativo: true,
          grupo: GRUPO_TEXTO_SOBRE,
        })
      : this.sobreService.criarSecao({
          conteudo,
          ativo: true,
          grupo: GRUPO_TEXTO_SOBRE,
        });

    request.subscribe({
      next: (secao) => {
        this.ngZone.run(() => {
          this.isLoadingTexto = false;
          this.secaoTexto = secao;
          this.preencherFormTexto();
          this.toastr.success('Texto da página Sobre salvo!', 'Sucesso');
          this.cdr.detectChanges();
        });
      },
      error: (err: any) => {
        this.ngZone.run(() => {
          this.isLoadingTexto = false;
          this.toastr.error(err.error?.message || 'Erro ao salvar o texto.', 'Erro');
          this.cdr.detectChanges();
        });
      },
    });
  }

  // ---------------------------------------------------------------
  // ABA 2 — IMAGENS CARROSSEL
  // ---------------------------------------------------------------

  imagemSlot(indice: number): string | null {
    if (this.previewSlot[indice]) {
      return this.previewSlot[indice];
    }

    const secao = this.slotsCarrossel[indice];
    return secao ? this.tratarImagem(secao.imagem) : null;
  }

  onArquivoSlotSelecionado(event: Event, indice: number): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];

    if (!arquivo) {
      return;
    }

    const erro = validarArquivo(arquivo, validarImagem());

    if (erro) {
      // Os formatos aceitos só aparecem no card depois de uma tentativa
      // com arquivo fora do padrão, junto do motivo da recusa.
      const mensagem = obterMensagemErro(erro);
      this.erroSlot[indice] = erro['formatoArquivoInvalido'] ? `${mensagem} Use PNG, JPEG, JPG ou WEBP.` : mensagem;
      input.value = '';
      return;
    }

    this.erroSlot[indice] = null;

    const reader = new FileReader();
    reader.onload = () => {
      this.ngZone.run(() => {
        this.previewSlot[indice] = reader.result as string;
        this.cdr.detectChanges();
      });
    };
    reader.readAsDataURL(arquivo);

    this.enviarImagemSlot(indice, arquivo);
    input.value = '';
  }

  private enviarImagemSlot(indice: number, arquivo: File): void {
    this.carregandoSlot[indice] = true;
    const secaoExistente = this.slotsCarrossel[indice];
    const ordem = indice + 1;

    // O título "Imagem Carrossel" nunca aparece na tela: é injetado aqui,
    // igual em todo slot, pra manter as seções do carrossel identificáveis
    // sem precisar de um campo de tipo que a Secao não tem.
    const request: Observable<Secao> = secaoExistente
      ? this.sobreService.atualizarSecao(secaoExistente.id, {
          titulo: TITULO_CARROSSEL,
          conteudo: secaoExistente.conteudo ?? '',
          ativo: true,
          grupo: GRUPO_CARROSSEL,
          ordem,
          imagem: arquivo,
        })
      : this.sobreService.criarSecao({
          titulo: TITULO_CARROSSEL,
          ativo: true,
          grupo: GRUPO_CARROSSEL,
          ordem,
          imagem: arquivo,
        }).pipe(
          switchMap((secao) => {
            if (secao.ordem === ordem) {
              return of(secao);
            }

            return this.sobreService.atualizarSecao(secao.id, {
              titulo: TITULO_CARROSSEL,
              conteudo: secao.conteudo ?? '',
              ativo: true,
              grupo: GRUPO_CARROSSEL,
              ordem,
            });
          }),
        );

    request.subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.carregandoSlot[indice] = false;
          this.previewSlot[indice] = null;
          this.toastr.success('Imagem do carrossel atualizada!', 'Sucesso');
          // Recarrega pra esse slot passar a exibir a imagem persistida
          // em vez do preview local.
          this.carregarSecoesBasicas();
        });
      },
      error: (err: any) => {
        this.ngZone.run(() => {
          this.carregandoSlot[indice] = false;
          this.previewSlot[indice] = null;
          this.toastr.error(err.error?.message || 'Erro ao enviar a imagem.', 'Erro');
          this.cdr.detectChanges();
        });
      },
    });
  }

  tratarImagem(caminho: string | null | undefined): string | null {
    if (!caminho) {
      return null;
    }

    if (caminho.startsWith('http://') || caminho.startsWith('https://') || caminho.startsWith('data:')) {
      return caminho;
    }

    return `${environment.apiUrl}${caminho.startsWith('/') ? '' : '/'}${caminho}`;
  }

  // ---------------------------------------------------------------
  // ABA 3 — NOSSA HISTÓRIA (única com CRUD completo)
  // ---------------------------------------------------------------

  get mensagemVaziaHistoria(): string {
    return this.busca
      ? `Nenhum marco histórico encontrado para "${this.busca}".`
      : 'Nenhum marco histórico cadastrado.';
  }

  carregarHistoria(): void {
    // Uma nova busca cancela a requisição anterior em andamento: vale sempre a mais recente.
    this.listaSub?.unsubscribe();
    this.carregandoLista = true;
    this.erroLista = false;

    // tipo HISTORIA faz o back recortar a consulta nos blocos de ano antes de
    // paginar, então content, totalElements e totalPages já vêm só desta aba.
    this.listaSub = this.sobreService.listarSecoesAdmin(this.pagina, this.tamanho, this.sort, GRUPO_HISTORIA, this.busca || undefined).subscribe({
      next: (resposta) => {
        this.ngZone.run(() => {
          this.blocosHistoria = resposta.content;
          this.totalElementos = resposta.page.totalElements;
          this.totalPaginas = resposta.page.totalPages;
          this.carregandoLista = false;
          this.cdr.detectChanges();
        });
      },
      error: () => {
        this.ngZone.run(() => {
          this.carregandoLista = false;
          this.erroLista = true;
          this.toastr.error('Não foi possível carregar Nossa História.', 'Erro');
          this.cdr.detectChanges();
        });
      },
    });
  }

  tentarNovamente(): void {
    this.carregarHistoria();
  }

  irParaPagina(pagina: number): void {
    this.navegar({ page: pagina });
  }

  mudarTamanhoPagina(tamanho: number): void {
    this.navegar({ page: 0, size: tamanho });
  }

  ordenarPor(campo: string): void {
    this.navegar({ page: 0, sort: alternarOrdenacao(this.ordenacao, campo) });
  }

  abrirModalHistoria(bloco?: Secao): void {
    this.consultaAnoSub?.unsubscribe();
    this.validandoAnoHistoria = false;
    this.modalHistoriaAberto = true;
    this.isLoadingHistoria = false;
    this.errosHistoria = {};
    this.imagemPreviewHistoria = null;
    this.nomeArquivoHistoria = '';
    this.imagemSelecionadaHistoria = null;

    if (bloco) {
      this.modoEdicaoHistoria = true;
      this.blocoSelecionadoId = bloco.id;
      this.formHistoria.reset({
        titulo: bloco.titulo,
        conteudo: textoParaEdicao(bloco.conteudo ?? ''),
        imagem: null,
        ativo: bloco.ativo,
      });
      this.imagemPreviewHistoria = this.tratarImagem(bloco.imagem);
    } else {
      this.modoEdicaoHistoria = false;
      this.blocoSelecionadoId = null;
      this.formHistoria.reset({
        titulo: '',
        conteudo: '',
        imagem: null,
        ativo: true,
      });
    }

    this.formHistoria.markAsPristine();
    this.valoresOriginaisHistoria = { ...this.formHistoria.getRawValue(), imagem: null };
  }

  get temAlteracoesHistoria(): boolean {
    if (this.formHistoria.get('imagem')?.value) {
      return true;
    }

    const valorAtual = { ...this.formHistoria.getRawValue(), imagem: null };
    return JSON.stringify(valorAtual) !== JSON.stringify(this.valoresOriginaisHistoria);
  }

  formularioTemAlteracoesNaoSalvas(): boolean {
    return this.temAlteracoesNumeros || this.salvandoNumeros || this.temAlteracoesTexto || (this.modalHistoriaAberto && this.temAlteracoesHistoria);
  }

  async confirmarDescarte(): Promise<boolean> {
    if (this.salvandoNumeros) return false;
    const confirmado = await Alertas.confirmarDescarte();
    if (confirmado) {
      this.cancelarNumeros();
      this.cancelarEdicaoTexto();
      this.fecharModalHistoriaSemConfirmacao();
    }
    return confirmado;
  }

  @HostListener('window:beforeunload', ['$event'])
  avisarAntesDeFechar(event: BeforeUnloadEvent): void {
    if (this.formularioTemAlteracoesNaoSalvas()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  fecharModalHistoria(): void {
    if (!this.temAlteracoesHistoria) {
      this.fecharModalHistoriaSemConfirmacao();
      return;
    }

    Alertas.confirmarDescarte().then((confirmado) => {
      this.ngZone.run(() => {
        if (confirmado) {
          this.fecharModalHistoriaSemConfirmacao();
        } else {
          this.dispararTremorModalHistoria();
        }

        this.cdr.detectChanges();
      });
    });
  }

  private fecharModalHistoriaSemConfirmacao(): void {
    this.modalHistoriaAberto = false;
    this.modalHistoriaTremendo = false;
    this.isLoadingHistoria = false;
  }

  private dispararTremorModalHistoria(): void {
    this.modalHistoriaTremendo = true;
    setTimeout(() => {
      this.modalHistoriaTremendo = false;
      this.cdr.detectChanges();
    }, 400);
  }

  verificarErrosHistoria(): void {
    this.errosHistoria = mapearErrosFormulario(this.formHistoria);
    const erroAno = this.formHistoria.get('titulo')?.getError('custom');
    if (erroAno) this.errosHistoria['titulo'] = erroAno;
  }

  limitarAnoHistoria(event: Event): void {
    this.consultaAnoSub?.unsubscribe();
    this.validandoAnoHistoria = false;
    const input = event.target as HTMLInputElement;
    const valorLimitado = input.value.replace(/\D/g, '').slice(0, 4);
    input.value = valorLimitado;
    this.formHistoria.get('titulo')?.setValue(valorLimitado);
    delete this.errosHistoria['titulo'];
    if (valorLimitado.length !== 4 || this.formHistoria.get('titulo')?.invalid) return;
    this.validandoAnoHistoria = true;
    this.consultaAnoSub = this.sobreService.listarSecoesAdmin(0, TAMANHO_PAGINA_MAXIMO, undefined, GRUPO_HISTORIA, valorLimitado).pipe(
      expand(resposta => resposta.page.number + 1 < resposta.page.totalPages
        ? this.sobreService.listarSecoesAdmin(resposta.page.number + 1, TAMANHO_PAGINA_MAXIMO, undefined, GRUPO_HISTORIA, valorLimitado)
        : EMPTY),
      reduce((duplicado, resposta) => duplicado || resposta.content.some(secao =>
        secao.titulo?.trim() === valorLimitado && secao.id !== this.blocoSelecionadoId), false)
    ).subscribe({
      next: duplicado => {
        this.validandoAnoHistoria = false;
        if (duplicado) {
          const mensagem = 'Já existe um marco histórico para este ano. Edite o registro existente.';
          const controle = this.formHistoria.get('titulo');
          controle?.setErrors({ ...controle.errors, custom: mensagem });
          controle?.markAsTouched();
          this.errosHistoria['titulo'] = mensagem;
        }
        this.cdr.detectChanges();
      },
      error: () => { this.validandoAnoHistoria = false; this.cdr.detectChanges(); }
    });
  }

  onImagemHistoriaSelecionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];

    if (!arquivo) {
      return;
    }

    const controle = this.formHistoria.get('imagem');
    controle?.setValue(arquivo);
    controle?.markAsDirty();
    controle?.markAsTouched();
    controle?.updateValueAndValidity();
    this.verificarErrosHistoria();

    if (controle?.invalid) {
      this.imagemSelecionadaHistoria = null;
      this.nomeArquivoHistoria = '';
      input.value = '';
      this.cdr.detectChanges();
      return;
    }

    this.imagemSelecionadaHistoria = arquivo;
    this.nomeArquivoHistoria = arquivo.name;

    const reader = new FileReader();
    reader.onload = () => {
      this.ngZone.run(() => {
        this.imagemPreviewHistoria = reader.result as string;
        this.cdr.detectChanges();
      });
    };
    reader.readAsDataURL(arquivo);
  }

  salvarHistoria(): void {
    if (this.validandoAnoHistoria) return;
    this.formHistoria.markAllAsTouched();
    this.verificarErrosHistoria();

    if (this.formHistoria.invalid) {
      return;
    }

    if (this.modoEdicaoHistoria && !this.temAlteracoesHistoria) {
      this.toastr.info('Nenhum dado foi alterado.', 'Aviso');
      return;
    }

    this.isLoadingHistoria = true;
    const { titulo, conteudo, ativo } = this.formHistoria.value;
    const imagem = this.imagemSelecionadaHistoria ?? undefined;

    const request = this.modoEdicaoHistoria
      ? this.sobreService.atualizarSecao(this.blocoSelecionadoId!, {
          titulo,
          conteudo,
          ativo,
          imagem,
          grupo: GRUPO_HISTORIA,
        })
      : this.sobreService.criarSecao({
          titulo,
          conteudo,
          ativo,
          imagem,
          grupo: GRUPO_HISTORIA,
        });

    request.subscribe({
      next: () => {
        this.ngZone.run(() => {
          this.toastr.success(
            this.modoEdicaoHistoria ? 'Marco histórico atualizado!' : 'Marco histórico criado!',
            'Sucesso',
          );
          this.fecharModalHistoriaSemConfirmacao();
          this.carregarHistoria();
          this.cdr.detectChanges();
        });
      },
      error: (err: any) => {
        this.ngZone.run(() => {
          this.isLoadingHistoria = false;
          if (err.status === 409) {
            const ano = this.formHistoria.get('titulo');
            const mensagem = err.error?.message || 'Já existe um marco histórico para este ano.';
            ano?.setErrors({ ...ano.errors, custom: mensagem });
            ano?.markAsTouched();
            this.errosHistoria['titulo'] = mensagem;
          } else {
            this.toastr.error(err.error?.message || 'Erro ao salvar o marco histórico.', 'Erro');
          }
          this.cdr.detectChanges();
        });
      },
    });
  }

  executarAcaoHistoria(evento: { tipo: string; linha: Secao }): void {
    if (evento.tipo === 'editar') {
      this.abrirModalHistoria(evento.linha);
      return;
    }

    if (evento.tipo === 'excluir') {
      this.excluirBlocoHistoria(evento.linha);
    }
  }

  private excluirBlocoHistoria(bloco: Secao): void {
    Alertas.confirmarExclusao().then((confirmado) => {
      if (!confirmado) {
        return;
      }

      this.sobreService.deletarSecao(bloco.id).subscribe({
        next: () => {
          this.ngZone.run(() => {
            this.toastr.success('Marco histórico excluído com sucesso!', 'Sucesso');
            this.carregarHistoria();
          });
        },
        error: () => {
          this.ngZone.run(() => {
            this.toastr.error('Erro ao excluir marco histórico.', 'Erro');
            this.cdr.detectChanges();
          });
        },
      });
    });
  }
}
