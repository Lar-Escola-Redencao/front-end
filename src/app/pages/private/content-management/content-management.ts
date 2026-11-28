import { HistoricoContextual } from '@components/historico-contextual/historico-contextual';
import { TipoRegistroHistorico } from 'src/app/shared/models/historico.model';
import { Component, OnInit, ViewChild } from '@angular/core';
import { ComponentComAlteracoesNaoSalvas } from 'src/app/shared/guards/can-deactivate.guard';
import { ActivatedRoute, Router } from '@angular/router';
import { Transparencia } from './components/transparencia/transparencia';
import { Sobre } from './components/sobre/sobre';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { EventoComponent } from './components/evento/evento.component';
import { PartnersManager } from './components/parceiro/partners-manager';
import { SocialLinksManager } from './components/redes-sociais/social-links-manager';
import { DiretoriaComponent } from './components/diretoria/diretoria.component';
import { CaptacaoRecursos } from './components/captacao-recursos/captacao-recursos';
import { CAPTACAO_RECURSOS_CONFIG, CaptacaoRecursosConfig } from './components/captacao-recursos/captacao-recursos.config';

@Component({
  selector: 'app-content-management',
  standalone: true,
  imports: [HistoricoContextual, MatFormFieldModule, MatSelect, MatOption, DiretoriaComponent,EventoComponent,PartnersManager,SocialLinksManager,Transparencia,Sobre,CaptacaoRecursos],
  templateUrl: './content-management.html',
  styleUrl: './content-management.css'
})
export class ContentManagement implements OnInit, ComponentComAlteracoesNaoSalvas {
  @ViewChild(Transparencia) transparencia?: Transparencia;
  @ViewChild(Sobre) sobre?: Sobre;

  formularioTemAlteracoesNaoSalvas(): boolean {
    return (this.transparencia?.formularioTemAlteracoesNaoSalvas() ?? false)
      || (this.sobre?.formularioTemAlteracoesNaoSalvas() ?? false);
  }

  confirmarDescarte(): Promise<boolean> {
    return this.transparencia?.confirmarDescarte() ?? this.sobre?.confirmarDescarte() ?? Promise.resolve(true);
  }

  secaoSelecionada: string = 'evento';
  readonly historicos: Record<string, { tipo: TipoRegistroHistorico; titulo: string }> = {
    evento: { tipo: 'EVENTOS', titulo: 'Histórico de eventos' },
    diretoria: { tipo: 'DIRETORIA', titulo: 'Histórico da diretoria' },
    parceiro: { tipo: 'PARCEIROS', titulo: 'Histórico de parceiros' },
    'redes-sociais': { tipo: 'REDES_SOCIAIS', titulo: 'Histórico de redes sociais' },
    transparencia: { tipo: 'TRANSPARENCIA', titulo: 'Histórico da transparência' },
    sobre: { tipo: 'CONHECA_OSC', titulo: 'Histórico do Conheça a OSC' },
    grafica: { tipo: 'GRAFICA', titulo: 'Histórico da gráfica' },
    pix: { tipo: 'PIX', titulo: 'Histórico do Pix' }
  };
  /** Páginas montadas pela configuração declarativa (Gráfica, Pix). */
  readonly captacaoRecursos = CAPTACAO_RECURSOS_CONFIG;
  private secoesPermitidas = [
    'diretoria', 'evento', 'parceiro', 'redes-sociais', 'transparencia', 'sobre',
    ...this.captacaoRecursos.map(pagina => pagina.secao),
  ];

  constructor(private route: ActivatedRoute, private router: Router) {}

  ngOnInit() {
    this.route.paramMap.subscribe(parametros => {
      const secao = parametros.get('secao') ?? 'evento';
      if (secao && !this.secoesPermitidas.includes(secao)) {
        this.router.navigate(['/dashboard/conteudo-publico'], { replaceUrl: true });
        return;
      }

      this.secaoSelecionada = secao;
    });
  }

  get captacaoRecursosSelecionada(): CaptacaoRecursosConfig | undefined {
    return this.captacaoRecursos.find(pagina => pagina.secao === this.secaoSelecionada);
  }

  async mudarSecao(secao: string, seletor?: MatSelect) {
    if (this.sobre?.formularioTemAlteracoesNaoSalvas() && !await this.sobre.confirmarDescarte()) {
      if (seletor) seletor.value = this.secaoSelecionada;
      return;
    }
    this.router.navigate(secao ? ['/dashboard/conteudo-publico', secao] : ['/dashboard/conteudo-publico']);
  }
}
