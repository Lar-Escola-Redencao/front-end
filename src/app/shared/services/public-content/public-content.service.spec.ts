import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Observable } from 'rxjs';
import { PublicContentService } from './public-content.service';

describe('Falhas nas consultas públicas', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('pede a diretoria pública em ordem alfabética pelo nome', () => {
    TestBed.inject(PublicContentService).getDiretoriaAtiva().subscribe();
    const requisicao = TestBed.inject(HttpTestingController).expectOne(() => true);
    const url = new URL(requisicao.request.urlWithParams, 'http://localhost');
    expect(url.searchParams.get('sort')).toBe('nome,asc');
    requisicao.flush({ content: [] });
  });

  it('pede parceiros públicos em ordem alfabética pelo nome', () => {
    TestBed.inject(PublicContentService).getParceirosAtivos().subscribe();
    const requisicao = TestBed.inject(HttpTestingController).expectOne(() => true);
    const url = new URL(requisicao.request.urlWithParams, 'http://localhost');
    expect(url.searchParams.get('sort')).toBe('nome,asc');
    requisicao.flush({ content: [] });
  });

  it('pede unidades por ID crescente para preservar a sequência pública', () => {
    const resultado = vi.fn();
    TestBed.inject(PublicContentService).getUnidades().subscribe(resultado);
    const requisicao = TestBed.inject(HttpTestingController).expectOne(() => true);
    const url = new URL(requisicao.request.urlWithParams, 'http://localhost');
    expect(url.searchParams.get('sort')).toBe('id,asc');
    const unidades = [
      { id: 1, nome: 'Sede São José' },
      { id: 2, nome: 'Bezerra de Menezes' },
      { id: 3, nome: 'SOS Bombeiros' },
    ];
    requisicao.flush({ content: unidades });
    expect(resultado).toHaveBeenCalledWith(unidades);
  });

  it.each(['getUnidades', 'getParceirosAtivos', 'getDiretoriaAtiva'] as const)(
    'preserva o erro de %s para a tela distinguir de conteúdo vazio', metodo => {
      const erro = vi.fn();
      const resultado = vi.fn();
      const consulta: Observable<unknown[]> = TestBed.inject(PublicContentService)[metodo]();
      consulta.subscribe({ next: resultado, error: erro });
      TestBed.inject(HttpTestingController).expectOne(() => true)
        .flush({}, { status: 503, statusText: 'Service Unavailable' });
      expect(resultado).not.toHaveBeenCalled();
      expect(erro).toHaveBeenCalledWith(expect.objectContaining({ status: 503 }));
    },
  );
});
