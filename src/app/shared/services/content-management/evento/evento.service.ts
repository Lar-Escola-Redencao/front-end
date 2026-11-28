import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import {
  AtualizarEventoDTO,
  CriarEventoDTO,
  Evento,
  EventoRedeSocial,
  TipoEvento,
  VincularRedeSocialEventoDTO
} from 'src/app/shared/models/evento.model';
import { PaginaResposta } from 'src/app/shared/models/pagina.model';
import { construirHttpParams } from 'src/app/shared/utils/paginacao-url';
import type { FiltrosEventos } from '@components/filtros-eventos/filtros-eventos';

@Injectable({
  providedIn: 'root'
})
export class EventoService {
  private apiUrl = `${environment.apiUrl}/evento`;

  constructor(private http: HttpClient) { }

  listarTodos(pagina: number, tamanho: number, sort?: string, tipo?: TipoEvento | '', search?: string, filtros?: FiltrosEventos): Observable<PaginaResposta<Evento>> {
    const ordenacao = sort ?? 'dataEvento,desc';
    let params = construirHttpParams({ pagina, tamanho, sort: ordenacao, extras: {
      tipo: tipo || undefined, search, dataInicial: filtros?.dataInicial || undefined,
      dataFinal: filtros?.dataFinal || undefined,
      valor: filtros?.valor === 'todos' ? undefined : filtros?.valor
    } });
    if (ordenacao.split(',')[0] !== 'id') {
      params = params.append('sort', 'id,desc');
    }
    return this.http.get<PaginaResposta<Evento>>(`${this.apiUrl}/todos`, { params });
  }

  buscarPorId(id: number): Observable<Evento> {
    return this.http.get<Evento>(`${this.apiUrl}/${id}`);
  }

  private formatarDataJava(dataStr: any): string {
    if (!dataStr) return '';
    const str = String(dataStr);
    return str.length === 16 ? `${str}:00` : str;
  }

  criar(evento: CriarEventoDTO): Observable<Evento> {
    const formData = new FormData();
    formData.append('titulo', evento.titulo);
    formData.append('descricao', evento.descricao);
    formData.append('dataEvento', this.formatarDataJava(evento.dataEvento));
    formData.append('endereco', evento.endereco);
    if (evento.imagem) formData.append('imagem', evento.imagem);
    if (evento.valor !== null && evento.valor !== undefined) formData.append('valor', evento.valor.toString());
    evento.categorias.forEach(categoria => formData.append('categorias', categoria));
    if (evento.parceirosIds && evento.parceirosIds.length > 0) {
      evento.parceirosIds.forEach(id => formData.append('parceirosIds', id.toString()));
    }

    return this.http.post<Evento>(`${this.apiUrl}/criar`, formData);
  }

  atualizar(id: number, evento: AtualizarEventoDTO): Observable<Evento> {
    const formData = new FormData();
    formData.append('removerImagem', String(evento.removerImagem ?? false));
    if (evento.titulo) formData.append('titulo', evento.titulo);
    if (evento.descricao) formData.append('descricao', evento.descricao);
    if (evento.dataEvento) formData.append('dataEvento', this.formatarDataJava(evento.dataEvento));
    if (evento.endereco) formData.append('endereco', evento.endereco);
    if (evento.imagem) formData.append('imagem', evento.imagem);
    if (evento.valor !== null && evento.valor !== undefined) formData.append('valor', evento.valor.toString());
    evento.categorias?.forEach(categoria => formData.append('categorias', categoria));
    if (evento.parceirosIds !== undefined && evento.parceirosIds !== null) {
      evento.parceirosIds.forEach(id => formData.append('parceirosIds', id.toString()));
    }

    return this.http.put<Evento>(`${this.apiUrl}/${id}`, formData);
  }

  deletar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  listarRedesSociais(idEvento: number): Observable<EventoRedeSocial[]> {
    return this.http.get<EventoRedeSocial[]>(`${this.apiUrl}/${idEvento}/redes-sociais`);
  }

  /** Cria o vínculo ou, se já existir, atualiza o link. */
  vincularRedeSocial(idEvento: number, dto: VincularRedeSocialEventoDTO): Observable<EventoRedeSocial> {
    return this.http.post<EventoRedeSocial>(`${this.apiUrl}/${idEvento}/redes-sociais`, dto);
  }

  desvincularRedeSocial(idEvento: number, idRedeSocial: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${idEvento}/redes-sociais/${idRedeSocial}`);
  }
}
