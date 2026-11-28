import { TestBed } from '@angular/core/testing';
import { ContadorCaracteres } from './contador-caracteres';

describe('Contador dos textos longos', () => {
  it('fica oculto até os últimos cem caracteres e explicita o singular e o plural', () => {
    const fixture = TestBed.createComponent(ContadorCaracteres);
    for (const restantes of [101, 100, 1, 0, 101]) {
      fixture.componentRef.setInput('texto', 'a'.repeat(10000 - restantes));
      fixture.detectChanges();
      if (restantes > 100) expect(fixture.nativeElement.textContent.trim()).toBe('');
      else expect(fixture.nativeElement.textContent).toContain(`${restantes} ${restantes === 1 ? 'caractere restante' : 'caracteres restantes'}`);
    }
  });
});
