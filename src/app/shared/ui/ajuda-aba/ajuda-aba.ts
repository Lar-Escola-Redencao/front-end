import { Component, ElementRef, HostListener, Input, inject, signal } from '@angular/core';
import { ConnectedPosition, OverlayModule } from '@angular/cdk/overlay';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-ajuda-aba',
  standalone: true,
  imports: [OverlayModule, MatIconModule],
  template: `
    <button type="button" cdkOverlayOrigin #origem="cdkOverlayOrigin"
      [attr.aria-label]="rotulo" [attr.aria-expanded]="aberta()" [attr.aria-controls]="aberta() ? idPainel : null"
      (click)="aberta.set(!aberta())">
      <mat-icon aria-hidden="true">{{ icone }}</mat-icon>
    </button>
    <ng-template cdkConnectedOverlay [cdkConnectedOverlayOrigin]="origem" [cdkConnectedOverlayOpen]="aberta()"
      [cdkConnectedOverlayUsePopover]="null" [cdkConnectedOverlayPositions]="posicoes"
      [cdkConnectedOverlayPush]="true" [cdkConnectedOverlayViewportMargin]="16"
      (overlayOutsideClick)="fecharAoClicarFora($event)">
      <section class="painel-ajuda" [id]="idPainel" role="region" [attr.aria-label]="rotulo">
        @if (titulo) { <strong>{{ titulo }}</strong> }
        @if (texto) { <p>{{ texto }}</p> }
        @if (itens.length) {
          <dl>@for (item of itens; track item.rotulo) {
            <div><dt>{{ item.rotulo }}:</dt><dd>{{ item.texto }}</dd></div>
          }</dl>
        }
      </section>
    </ng-template>
  `,
  styles: [`
    :host { display: inline-flex; align-items: center; flex-shrink: 0; color: inherit; }
    button { display: inline-flex; align-items: center; justify-content: center; width: 44px; height: 44px;
      padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; border-radius: 50%; }
    mat-icon { width: 24px; height: 24px; font-size: 24px; }
    button:hover, button[aria-expanded="true"] { color: var(--primary-color); background: #f5f5f5; }
    button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .painel-ajuda { box-sizing: border-box; width: min(340px, calc(100vw - 32px)); max-height: 65vh;
      overflow-y: auto; padding: 16px; border: 1px solid #ddd; border-radius: 8px;
      background: var(--branco, white); box-shadow: var(--sombra-padrao, 0 2px 6px #0002);
      color: var(--input-color); font: 400 16px/1.5 var(--fonte-texto); text-align: left; }
    strong { display: block; color: var(--preto, #222); text-align: center; font-weight: 600; }
    p { margin: 0; }
    dl { display: grid; gap: 12px; margin: 12px 0 0; }
    dt { display: inline; color: var(--preto, #222); }
    dd { display: inline; margin: 0; }
    dd::before { content: ' '; }
  `],
})
export class AjudaAba {
  private static proximoId = 0;
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly idPainel = `ajuda-aba-${++AjudaAba.proximoId}`;
  readonly aberta = signal(false);
  @Input({ required: true }) rotulo = '';
  @Input() icone = 'help_outline';
  @Input() titulo = '';
  @Input() texto = '';
  @Input() itens: readonly { rotulo: string; texto: string }[] = [];
  readonly posicoes: ConnectedPosition[] = [
    { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 8 },
    { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -8 },
  ];

  fecharAoClicarFora(evento: MouseEvent): void {
    if (evento.target instanceof Node && !this.elemento.nativeElement.contains(evento.target)) this.aberta.set(false);
  }

  @HostListener('document:keydown.escape')
  fechar(): void { this.aberta.set(false); }
}
