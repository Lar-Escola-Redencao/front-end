import { Component, computed, input } from '@angular/core';
import { LIMITE_TEXTO_LONGO } from '../../utils/limites-texto';

@Component({
  selector: 'app-contador-caracteres',
  standalone: true,
  host: { style: 'display: contents' },
  template: `@if (ativo() && restantes() <= 100) {
    <span class="contador-descricao">({{ restantes() }} {{ restantes() === 1 ? 'caractere restante' : 'caracteres restantes' }})</span>
  }`,
})
export class ContadorCaracteres {
  readonly texto = input<string | null | undefined>('');
  readonly ativo = input(true);
  protected readonly restantes = computed(() => Math.max(0, LIMITE_TEXTO_LONGO - (this.texto()?.length ?? 0)));
}
