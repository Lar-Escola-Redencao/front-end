import { Directive, ElementRef, EventEmitter, HostListener, Input, OnDestroy, OnInit, Output, inject, signal } from '@angular/core';

/** Arraste livre de uma animação contínua ou gesto para avançar os cards existentes. */
@Directive({
  selector: '[appCarrosselGestos]',
  standalone: true,
  host: {
    '[class.arrastando]': 'arrastando()',
    '[style.touch-action]': 'desabilitadoCarrossel ? null : "pan-y pinch-zoom"',
    '[style.user-select]': 'desabilitadoCarrossel ? null : "none"',
    '[style.cursor]': 'desabilitadoCarrossel ? null : arrastando() ? "grabbing" : "grab"',
  },
})
export class CarrosselGestos implements OnInit, OnDestroy {
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Seletor do trilho animado; vazio para navegação por cards. */
  @Input() appCarrosselGestos = '';
  @Input() passoCarrossel = 248;
  @Input() desabilitadoCarrossel = false;
  @Output() proximoCarrossel = new EventEmitter<void>();
  @Output() anteriorCarrossel = new EventEmitter<void>();
  @Output() inicioInteracaoCarrossel = new EventEmitter<void>();
  @Output() fimInteracaoCarrossel = new EventEmitter<void>();
  readonly arrastando = signal(false);
  private gesto?: { id: number; x: number; inicioX: number; inicioY: number; atualX: number };
  private bloquearClique = false;

  ngOnInit(): void { this.elemento.nativeElement.addEventListener('click', this.impedirCliqueAposArraste, true); }
  ngOnDestroy(): void { this.elemento.nativeElement.removeEventListener('click', this.impedirCliqueAposArraste, true); }

  private readonly impedirCliqueAposArraste = (evento: MouseEvent): void => {
    if (!this.bloquearClique || evento.detail === 0) return;
    this.bloquearClique = false;
    evento.preventDefault();
    evento.stopImmediatePropagation();
  };

  @HostListener('pointerdown', ['$event'])
  iniciar(evento: PointerEvent): void {
    this.bloquearClique = false;
    if (this.desabilitadoCarrossel || !evento.isPrimary || evento.button !== 0) return;
    this.gesto = { id: evento.pointerId, x: evento.clientX, inicioX: evento.clientX, inicioY: evento.clientY, atualX: evento.clientX };
    this.inicioInteracaoCarrossel.emit();
  }

  @HostListener('pointermove', ['$event'])
  arrastar(evento: PointerEvent): void {
    const gesto = this.gesto;
    if (!gesto || gesto.id !== evento.pointerId || this.desabilitadoCarrossel) return;
    if (!this.arrastando()) {
      const horizontal = Math.abs(evento.clientX - gesto.inicioX);
      const vertical = Math.abs(evento.clientY - gesto.inicioY);
      if (vertical >= 6 && vertical > horizontal) { this.finalizar(evento, false); return; }
      if (horizontal < 6 || horizontal <= vertical) return;
      this.arrastando.set(true);
      this.elemento.nativeElement.setPointerCapture?.(evento.pointerId);
    }
    evento.preventDefault();
    if (this.appCarrosselGestos) this.mover(gesto.x - evento.clientX);
    gesto.x = gesto.atualX = evento.clientX;
  }

  @HostListener('pointerup', ['$event'])
  soltar(evento: PointerEvent): void { this.finalizar(evento, true); }

  @HostListener('pointercancel', ['$event'])
  @HostListener('lostpointercapture', ['$event'])
  cancelar(evento: PointerEvent): void {
    // No toque, a captura implícita do filho é perdida ao transferi-la para o host.
    // Esse evento propaga até aqui, mas não representa a perda da captura do carrossel.
    if (evento.type === 'lostpointercapture' && evento.target !== this.elemento.nativeElement) return;
    this.finalizar(evento, false);
  }

  private finalizar(evento: PointerEvent, navegar: boolean): void {
    const gesto = this.gesto;
    if (!gesto || gesto.id !== evento.pointerId) return;
    const arrastou = this.arrastando();
    this.gesto = undefined;
    this.arrastando.set(false);
    this.bloquearClique = arrastou;
    const host = this.elemento.nativeElement;
    if (host.hasPointerCapture?.(evento.pointerId)) host.releasePointerCapture(evento.pointerId);
    const distancia = gesto.inicioX - gesto.atualX;
    if (navegar && arrastou && !this.appCarrosselGestos && Math.abs(distancia) >= 40) {
      if (distancia > 0) this.proximoCarrossel.emit();
      else this.anteriorCarrossel.emit();
    }
    this.fimInteracaoCarrossel.emit();
  }

  @HostListener('wheel', ['$event'])
  rolar(evento: WheelEvent): void {
    if (!this.appCarrosselGestos || this.desabilitadoCarrossel) return;
    const delta = evento.deltaX || (evento.shiftKey ? evento.deltaY : 0);
    if (!delta) return;
    evento.preventDefault();
    const escala = evento.deltaMode === 1 ? 16 : evento.deltaMode === 2 ? this.elemento.nativeElement.clientWidth : 1;
    this.mover(delta * escala);
  }

  @HostListener('keydown', ['$event'])
  teclado(evento: KeyboardEvent): void {
    if (!this.appCarrosselGestos || this.desabilitadoCarrossel || !['ArrowLeft', 'ArrowRight'].includes(evento.key)) return;
    evento.preventDefault();
    this.mover(evento.key === 'ArrowLeft' ? -this.passoCarrossel : this.passoCarrossel);
  }

  @HostListener('dragstart', ['$event'])
  impedirArrasteNativo(evento: DragEvent): void { if (!this.desabilitadoCarrossel) evento.preventDefault(); }

  private mover(pixels: number): void {
    const host = this.elemento.nativeElement;
    const trilho = host.querySelector<HTMLElement>(this.appCarrosselGestos);
    const larguraGrupo = trilho?.firstElementChild?.getBoundingClientRect().width ?? 0;
    const animacao = trilho?.getAnimations?.()[0];
    if (!animacao || !larguraGrupo) { host.scrollLeft += pixels; return; }
    const tempo = animacao.effect?.getComputedTiming().duration;
    const duracao = typeof tempo === 'number' ? tempo : 42000;
    if (duracao <= 0) return;
    const atual = typeof animacao.currentTime === 'number' ? animacao.currentTime : 0;
    const destino = atual + pixels * duracao / larguraGrupo;
    animacao.currentTime = ((destino % duracao) + duracao) % duracao;
  }
}
