import { AnexoDrop } from 'src/app/shared/directives/anexo-drop';
import { HistoricoContextual } from '@components/historico-contextual/historico-contextual';
import { Component, OnInit, OnDestroy, HostListener, ChangeDetectorRef, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { ToastrService } from 'ngx-toastr';
import { ModalLayout } from '@components/modal-layout/modal-layout';
import { Paginacao } from '@components/paginacao/paginacao';
import { BarraBusca } from '@components/barra-busca/barra-busca';
import { FiltrosEventosComponent, FiltrosEventos } from '@components/filtros-eventos/filtros-eventos';
import { TabelaAcao, TabelaColuna, TabelaLayout } from '@components/tabela-layout/tabela-layout';
import { ComponentComAlteracoesNaoSalvas } from 'src/app/shared/guards/can-deactivate.guard';
import { AtualizarEventoDTO, CriarEventoDTO, Evento, TipoEvento } from 'src/app/shared/models/evento.model';
import { Alertas } from 'src/app/shared/utils/alerts';
import { mapearErrosFormulario, validarImagem } from 'src/app/shared/utils/form-validations';
import {
  CampoOrdenacao,
  alternarOrdenacao,
  analisarOrdenacao,
  lerParametrosPagina
} from 'src/app/shared/utils/paginacao-url';
import { EventoService } from 'src/app/shared/services/content-management/evento/evento.service';
import { ParceiroService } from 'src/app/shared/services/content-management/evento/parceiro.service';
import { environment } from 'src/environments/environment';
import { EventoRedesSociaisComponent } from './evento-redes-sociais/evento-redes-sociais.component';
import { EventoDetalhe } from 'src/app/pages/public/evento-detalhe/evento-detalhe';

@Component({
  selector: 'app-evento',
  standalone: true,
  imports: [
    AnexoDrop,
    HistoricoContextual,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ModalLayout,
    TabelaLayout,
    Paginacao,
    BarraBusca,
    FiltrosEventosComponent,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatSelectModule,
    EventoRedesSociaisComponent,
    EventoDetalhe
  ],
  templateUrl: './evento.component.html',
  styleUrls: ['./evento.component.css']
})
export class EventoComponent implements OnInit, OnDestroy, ComponentComAlteracoesNaoSalvas {
  private readonly nomesTipoEvento: Record<string, string> = {
    BENEFICENTE: 'Beneficente',
    CULTURAL: 'Cultural',
    COMEMORATIVO: 'Comemorativo',
    ESPORTIVO: 'Esportivo',
    OUTRO: 'Outro'
  };

  eventos: Evento[] = [];
  filtroTipo: TipoEvento | null = null;
  filtroDataInicial = '';
  filtroDataFinal = '';
  filtroValor: FiltrosEventos['valor'] = 'todos';
  tiposDisponiveis = Object.values(TipoEvento);
  parceiros: { id: number; nome: string; logo?: string }[] = [];

  pagina = 0;
  tamanho = 10;
  sort: string | undefined;
  ordenacao: CampoOrdenacao | null = null;
  totalElementos = 0;
  totalPaginas = 0;
  carregandoLista = false;
  erroLista = false;

  private routeSub?: Subscription;
  private listaSub?: Subscription;

  /** Termo da barra de busca, espelhado em ?search= na URL. */
  busca = '';

  modalAberto = false;
  modoEdicao = false;
  modalTremendo = false;
  eventoSelecionadoId: number | null = null;
  formEvento: FormGroup;
  erros: { [key: string]: string } = {};
  isLoading = false;
  imagemPreview: string | null = null;
  nomeArquivoSelecionado = '';
  imagemSelecionada: File | null = null;
  valorNumerico: number | null = null;
  valoresOriginaisDoFormulario: any = null;

  modalVisualizacaoAberto = false;
  eventoVisualizacao: Evento | null = null;

  eventoVinculoRedes: Evento | null = null;

  colunas: TabelaColuna<Evento>[] = [
    {
      chave: 'titulo',
      titulo: 'Titulo',
      principalMobile: true,
      ordenavel: true,
      etiqueta: (evento) => evento.encerrado ? 'Encerrado' : null
    },
    {
      chave: 'dataEvento',
      titulo: 'Data',
      formatar: (valor) => this.formatarDataTabela(valor),
      ordenavel: true
    },
    {
      chave: 'categorias',
      titulo: 'Categorias',
      formatar: (valor: TipoEvento[]) => this.formatarTextoExibicao(valor)
    },
    {
      chave: 'valor',
      titulo: 'Valor',
      formatar: (valor) => valor ? this.formatarMoeda(valor) : 'Gratuito',
      ordenavel: true
    }
  ];

  acoesTabela: TabelaAcao<Evento>[] = [
    { icone: 'visibility', tooltip: 'Visualizar', acao: 'visualizar' },
    // Evento encerrado não é mais editado: no lugar, gerencia os links do pós-evento.
    { icone: 'edit', tooltip: 'Editar', acao: 'editar', visivel: (evento) => !evento.encerrado },
    { icone: 'link', tooltip: 'Vincular redes sociais', acao: 'vincular', visivel: (evento) => !!evento.encerrado },
    { icone: 'delete', tooltip: 'Excluir', acao: 'excluir' }
  ];

  readonly limiteDescricao = 10000;

  get caracteresRestantesDescricao(): number {
    return Math.max(0, this.limiteDescricao - String(this.formEvento.get('descricao')?.value ?? '').length);
  }

  constructor(
    private eventoService: EventoService,
    private parceiroService: ParceiroService,
    private fb: FormBuilder,
    private toastr: ToastrService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private route: ActivatedRoute,
    private router: Router
  ) {
    this.formEvento = this.fb.group({
      titulo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(150)]],
      descricao: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(this.limiteDescricao)]],
      dataEvento: ['', Validators.required],
      endereco: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(150)]],
      categorias: [[], Validators.required],
      valor: ['', [Validators.min(0)]],
      parceirosIds: [[]],
      imagem: [null, [validarImagem()]]
    });
  }

  ngOnInit(): void {
    this.carregarParceiros();

    this.routeSub = this.route.queryParamMap.subscribe(params => {
      const { pagina, tamanho, sort } = lerParametrosPagina(params);
      this.pagina = pagina;
      this.tamanho = tamanho;
      this.sort = sort ?? 'dataEvento,desc';
      this.ordenacao = analisarOrdenacao(this.sort);
      this.filtroTipo = (params.get('tipo') as TipoEvento | null) ?? null;
      this.filtroDataInicial = params.get('dataInicial') ?? '';
      this.filtroDataFinal = params.get('dataFinal') ?? '';
      const valor = params.get('valor');
      this.filtroValor = valor === 'gratuito' || valor === 'pago' ? valor : 'todos';
      this.busca = params.get('search') ?? '';
      this.carregarEventos();
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.listaSub?.unsubscribe();
  }

  get mensagemVazia(): string {
    if (this.busca) {
      return `Nenhum evento encontrado para "${this.busca}".`;
    }
    if (this.filtroDataInicial || this.filtroDataFinal || this.filtroValor !== 'todos') {
      return 'Nenhum evento encontrado com os filtros selecionados.';
    }
    return this.filtroTipo
      ? `Nenhum evento do tipo ${this.formatarTextoExibicao(this.filtroTipo)} cadastrado.`
      : 'Nenhum evento cadastrado.';
  }

  formatarTextoExibicao(valor: string | string[] | null | undefined): string {
    if (Array.isArray(valor)) {
      return valor.map(categoria => this.formatarTextoExibicao(categoria)).join(', ');
    }
    if (!valor) {
      return '';
    }

    const textoMapeado = this.nomesTipoEvento[valor];

    if (textoMapeado) {
      return textoMapeado;
    }

    return valor
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (letra) => letra.toUpperCase());
  }

  carregarParceiros(): void {
    this.parceiroService.listarTodos().subscribe({
      next: (dados) => {
        this.parceiros = dados;
        this.cdr.detectChanges();
      },
      error: () => {
        this.toastr.error('Erro ao carregar lista de parceiros.', 'Erro');
      }
    });
  }

  carregarEventos(): void {
    // Uma nova busca cancela a requisição anterior em andamento: vale sempre a mais recente.
    this.listaSub?.unsubscribe();

    this.carregandoLista = true;
    this.erroLista = false;

    const tipo = this.filtroTipo ? (this.filtroTipo as TipoEvento) : undefined;

    this.listaSub = this.eventoService.listarTodos(this.pagina, this.tamanho, this.sort, tipo, this.busca || undefined, this.filtrosAplicados).subscribe({
      next: (resposta) => {
        this.ngZone.run(() => {
          this.eventos = [...resposta.content];
          this.totalElementos = resposta.page.totalElements;
          this.totalPaginas = resposta.page.totalPages;
          this.carregandoLista = false;

          if (this.eventos.length === 0 && this.pagina > 0) {
            this.irParaPagina(Math.max(0, resposta.page.totalPages - 1));
            return;
          }

          this.cdr.detectChanges();
        });
      },

      error: () => {
        this.ngZone.run(() => {
          this.carregandoLista = false;
          this.erroLista = true;

          this.toastr.error(
            'Não foi possivel carregar a lista de eventos.',
            'Erro'
          );

          this.cdr.detectChanges();
        });
      }
    });
  }

  aplicarFiltro(): void {
    this.navegar({ page: 0, tipo: this.filtroTipo || null });
  }

  get filtrosAplicados(): FiltrosEventos {
    return { dataInicial: this.filtroDataInicial, dataFinal: this.filtroDataFinal, valor: this.filtroValor, tipo: this.filtroTipo };
  }

  filtrar(filtros: FiltrosEventos): void {
    this.navegar({ page: 0, tipo: filtros.tipo, dataInicial: filtros.dataInicial || null,
      dataFinal: filtros.dataFinal || null, valor: filtros.valor === 'todos' ? null : filtros.valor });
  }

  /** Atualiza a URL (?search=termo); o queryParamMap.subscribe refaz o GET sem recarregar a página. */
  buscar(termo: string): void {
    this.navegar({ page: 0, search: termo || null });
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

  private navegar(queryParams: Record<string, any>): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge'
    });
  }

  tratarImagem(caminho: string | null | undefined): string {
    if (!caminho) return '';
    if (
      caminho.startsWith('http://') ||
      caminho.startsWith('https://') ||
      caminho.startsWith('data:')
    ) {
      return caminho;
    }

    return `${environment.apiUrl}${caminho.startsWith('/') ? '' : '/'}${caminho}`;
  }

  abrirCadastro(): void {
    this.modoEdicao = false;
    this.eventoSelecionadoId = null;
    this.prepararEstadoFormulario();
    this.formEvento.get('imagem')?.setValidators([validarImagem()]);
    this.formEvento.get('imagem')?.updateValueAndValidity();
    this.formEvento.reset({ categorias: [], valor: '', parceirosIds: [], imagem: null });
    this.formEvento.markAsPristine();
    this.formEvento.markAsUntouched();
    this.valoresOriginaisDoFormulario = this.obterValorComparavelFormulario();
    this.modalAberto = true;
  }

  abrirEdicao(evento: Evento): void {
    this.modoEdicao = true;
    this.eventoSelecionadoId = evento.id;
    this.prepararEstadoFormulario();
    this.imagemOriginal = evento.imagem || null;
    this.imagemPreview = this.tratarImagem(evento.imagem);
    this.valorNumerico = evento.valor ?? null;
    this.formEvento.get('imagem')?.setValidators([validarImagem()]);
    this.formEvento.get('imagem')?.updateValueAndValidity();

    this.formEvento.reset({
      titulo: evento.titulo,
      descricao: evento.descricao,
      dataEvento: this.formatarDataParaInput(evento.dataEvento),
      endereco: evento.endereco,
      categorias: evento.categorias,
      valor: evento.valor ? this.formatarMoeda(evento.valor) : '',
      parceirosIds: evento.parceiros ? evento.parceiros.map(p => p.id) : [],
      imagem: null
    });

    this.formEvento.markAsPristine();
    this.formEvento.markAsUntouched();
    this.valoresOriginaisDoFormulario = this.obterValorComparavelFormulario();
    this.modalAberto = true;
  }

  abrirVisualizacao(evento: Evento): void {
    this.eventoVisualizacao = evento;
    this.modalVisualizacaoAberto = true;
  }

  fecharVisualizacao(): void {
    this.modalVisualizacaoAberto = false;
    this.eventoVisualizacao = null;
  }

  abrirVinculoRedes(evento: Evento): void {
    this.eventoVinculoRedes = evento;
  }

  fecharVinculoRedes(): void {
    this.eventoVinculoRedes = null;
  }

  removerImagemPendente = false;
  imagemOriginal: string | null = null;

  removerImagem(input?: HTMLInputElement): void {
    if (this.isLoading) return;

    this.imagemSelecionada = null;
    this.imagemPreview = null;
    this.nomeArquivoSelecionado = '';
    this.formEvento.get('imagem')?.setValue(null);
    this.removerImagemPendente = !!this.imagemOriginal;
    if (input) input.value = '';
    this.verificarErros();
  }

  get temAlteracoes(): boolean {
    if (this.removerImagemPendente) return true;
    if (!this.modoEdicao) {
      return this.formEvento.dirty || this.imagemSelecionada !== null;
    }

    if (this.imagemSelecionada !== null) {
      return true;
    }

    return JSON.stringify(this.obterValorComparavelFormulario()) !==
      JSON.stringify(this.valoresOriginaisDoFormulario);
  }

  formularioTemAlteracoesNaoSalvas(): boolean {
    return this.modalAberto && this.temAlteracoes;
  }

  fecharModal(): void {
    if (!this.formularioTemAlteracoesNaoSalvas()) {
      this.fecharModalSemConfirmacao();
      return;
    }

    Alertas.confirmarDescarte().then((confirmado) => {
      this.ngZone.run(() => {
        if (confirmado) {
          this.fecharModalSemConfirmacao();
        } else {
          this.dispararTremorModal();
        }

        this.cdr.detectChanges();
      });
    });
  }

  private fecharModalSemConfirmacao(): void {
    this.modalAberto = false;
    this.modalTremendo = false;
    this.isLoading = false;
    this.eventoSelecionadoId = null;
    this.prepararEstadoFormulario();
    this.formEvento.get('imagem')?.setValidators([validarImagem()]);
    this.formEvento.get('imagem')?.updateValueAndValidity();
    this.formEvento.reset({ categorias: [], valor: '', parceirosIds: [], imagem: null });
    this.formEvento.markAsPristine();
  }

  private prepararEstadoFormulario(): void {
    this.removerImagemPendente = false;
    this.imagemOriginal = null;
    this.erros = {};
    this.isLoading = false;
    this.imagemPreview = null;
    this.nomeArquivoSelecionado = '';
    this.imagemSelecionada = null;
    this.valorNumerico = null;
  }

  private dispararTremorModal(): void {
    this.modalTremendo = true;
    setTimeout(() => {
      this.modalTremendo = false;
      this.cdr.detectChanges();
    }, 400);
  }

  @HostListener('window:beforeunload', ['$event'])
  avisarAntesDeFechar(event: BeforeUnloadEvent): void {
    if (this.formularioTemAlteracoesNaoSalvas()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  verificarErros(): void {
    this.erros = mapearErrosFormulario(this.formEvento, {
      categorias: { required: 'Selecione pelo menos uma categoria.' }
    });
  }

  onImagemSelecionada(event: Event): void {
    const input = event.target as HTMLInputElement;
    const arquivo = input.files?.[0];

    if (!arquivo) {
      return;
    }

    const imagemControl = this.formEvento.get('imagem');
    imagemControl?.setValue(arquivo);
    imagemControl?.markAsDirty();
    imagemControl?.markAsTouched();
    imagemControl?.updateValueAndValidity();
    this.formEvento.markAsDirty();
    this.verificarErros();

    if (imagemControl?.invalid) {
      this.imagemSelecionada = null;
      this.nomeArquivoSelecionado = '';
      this.imagemPreview = null;
      input.value = '';
      this.verificarErros();
      this.cdr.detectChanges();
      return;
    }

    this.removerImagemPendente = false;
    this.imagemSelecionada = arquivo;
    this.nomeArquivoSelecionado = arquivo.name;

    const reader = new FileReader();
    reader.onload = () => {
      if (this.imagemSelecionada !== arquivo) return;
      this.imagemPreview = reader.result as string;
      this.cdr.detectChanges();
    };
    reader.readAsDataURL(arquivo);
  }


  aplicarMascaraValor(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digitos = String(input.value).replace(/\D/g, '');

    if (!digitos) {
      this.valorNumerico = null;
      this.formEvento.get('valor')?.setValue('', { emitEvent: false });
      this.formEvento.get('valor')?.markAsDirty();
      return;
    }

    const numero = Number(digitos) / 100;
    this.valorNumerico = numero;
    this.formEvento.get('valor')?.setValue(this.formatarMoeda(numero), { emitEvent: false });
    this.formEvento.get('valor')?.markAsDirty();
  }

  private formatarMoeda(valor: number): string {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(valor);
  }

  formatarDataTabela(data: Date | string): string {
    if (!data) return '-';

    const dataFormatada = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(new Date(data));

    const horaFormatada = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit'
    })
      .format(new Date(data))
      .replace(':', 'h');

    return `${dataFormatada} às ${horaFormatada}`;
  }

  formatarDataParaInput(data: Date | string): string {
    if (!data) return '';
    const d = new Date(data);
    const pad = (n: number) => n < 10 ? '0' + n : n;
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  abrirCalendario(campo: HTMLInputElement): void {
    campo.focus();
    if (typeof campo.showPicker === 'function') campo.showPicker();
  }

  salvar(): void {
    this.formEvento.markAllAsTouched();
    this.verificarErros();
    if (this.formEvento.invalid) return;

    if (this.modoEdicao && !this.temAlteracoes) {
      this.toastr.info('Nenhum dado foi alterado.', 'Aviso');
      return;
    }

    this.isLoading = true;
    const formValues = this.formEvento.value;

    if (this.modoEdicao) {
      const dto: AtualizarEventoDTO = {
        titulo: formValues.titulo,
        descricao: formValues.descricao,
        dataEvento: formValues.dataEvento,
        endereco: formValues.endereco,
        categorias: formValues.categorias,
        parceirosIds: formValues.parceirosIds,
        valor: this.valorNumerico ?? undefined,
        imagem: this.imagemSelecionada ?? undefined,
        removerImagem: this.removerImagemPendente
      };

      this.eventoService.atualizar(this.eventoSelecionadoId!, dto).subscribe({
        next: () => {
          this.fecharModalSemConfirmacao();
          this.carregarEventos();
          this.toastr.success('Evento atualizado com sucesso!', 'Sucesso');
        },
        error: (err) => {
          this.isLoading = false;
          this.toastr.error(err.error?.message || 'Erro ao atualizar evento.', 'Erro');
          this.cdr.detectChanges();
        }
      });

      return;
    }

    const dto: CriarEventoDTO = {
      titulo: formValues.titulo,
      descricao: formValues.descricao,
      dataEvento: formValues.dataEvento,
      endereco: formValues.endereco,
      categorias: formValues.categorias,
      parceirosIds: formValues.parceirosIds,
      valor: this.valorNumerico ?? undefined,
      imagem: this.imagemSelecionada ?? formValues.imagem
    };

    this.eventoService.criar(dto).subscribe({
      next: () => {
        this.fecharModalSemConfirmacao();
        this.carregarEventos();
        this.toastr.success('Evento criado com sucesso!', 'Sucesso');
      },
      error: (err) => {
        this.isLoading = false;
        this.toastr.error(err.error?.message || 'Erro ao criar evento.', 'Erro');
        this.cdr.detectChanges();
      }
    });
  }

  executarAcao(evento: { tipo: string; linha: Evento }): void {
    if (evento.tipo === 'visualizar') {
      this.abrirVisualizacao(evento.linha);
      return;
    }

    if (evento.tipo === 'editar') {
      this.abrirEdicao(evento.linha);
      return;
    }

    if (evento.tipo === 'vincular') {
      this.abrirVinculoRedes(evento.linha);
      return;
    }

    if (evento.tipo === 'excluir') {
      this.deletarEvento(evento.linha);
    }
  }

  deletarEvento(evento: Evento): void {
    Alertas.confirmarExclusao().then((confirmado) => {
      if (!confirmado) return;

      this.eventoService.deletar(evento.id).subscribe({
        next: () => {
          this.carregarEventos();
          this.toastr.success('Evento excluido com sucesso!', 'Sucesso');
        },
        error: () => {
          this.toastr.error('Erro ao excluir evento.', 'Erro');
        }
      });
    });
  }

  isCategoriaSelecionada(categoria: TipoEvento): boolean {
    return (this.formEvento.get('categorias')?.value || []).includes(categoria);
  }

  onCategoriaToggle(categoria: TipoEvento, event: Event): void {
    const control = this.formEvento.get('categorias')!;
    const selecionadas = new Set<TipoEvento>(control.value || []);
    if ((event.target as HTMLInputElement).checked) {
      selecionadas.add(categoria);
    } else {
      selecionadas.delete(categoria);
    }
    control.setValue([...selecionadas]);
    control.markAsDirty();
    control.markAsTouched();
    this.verificarErros();
  }

  private obterValorComparavelFormulario(): any {
    const valor = this.formEvento.getRawValue();
    return {
      titulo: valor.titulo,
      descricao: valor.descricao,
      dataEvento: valor.dataEvento,
      endereco: valor.endereco,
      categorias: [...(valor.categorias || [])].sort(),
      valor: this.valorNumerico,
      parceirosIds: [...(valor.parceirosIds || [])].sort((a, b) => a - b)
    };
  }
}
