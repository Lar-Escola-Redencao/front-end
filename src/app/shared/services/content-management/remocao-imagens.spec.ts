import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DiretoriaService } from './diretoria/diretoria.service';
import { EventoService } from './evento/evento.service';
import { PartnersService } from './parceiro/partners.service';

describe('Envio da remoção de imagens', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('envia a intenção de remover a foto da diretoria sem anexar arquivo', () => {
    TestBed.inject(DiretoriaService).atualizar(1, {
      nome: 'Maria Silva', cargo: 'Presidente', ativo: true, removerFoto: true,
    }).subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(() => true);
    expect(request.request.body.get('removerFoto')).toBe('true');
    expect(request.request.body.has('foto')).toBe(false);
    request.flush({});
  });

  it('envia a intenção de remover a imagem do evento sem anexar arquivo', () => {
    TestBed.inject(EventoService).atualizar(1, { removerImagem: true }).subscribe();
    const request = TestBed.inject(HttpTestingController).expectOne(() => true);
    expect(request.request.body.get('removerImagem')).toBe('true');
    expect(request.request.body.has('imagem')).toBe(false);
    request.flush({});
  });

  it('envia a intenção de remover a logo do parceiro sem anexar arquivo', async () => {
    const resposta = TestBed.inject(PartnersService).update(1, { nome: 'Parceiro', logo: null, removerLogo: true });
    const request = TestBed.inject(HttpTestingController).expectOne(() => true);
    expect(request.request.body.get('removerLogo')).toBe('true');
    expect(request.request.body.has('logo')).toBe(false);
    request.flush({});
    await resposta;
  });
});
