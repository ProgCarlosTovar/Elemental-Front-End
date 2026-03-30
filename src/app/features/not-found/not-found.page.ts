import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="not-found">
      <h1 class="not-found__code">404</h1>
      <p class="not-found__msg">Página no encontrada</p>
      <a routerLink="/" class="btn-el btn-el--primary">Volver al inicio</a>
    </div>
  `,
  styles: [`
    .not-found {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 60vh;
      gap: 1rem;
      text-align: center;
    }
    .not-found__code {
      font-size: 6rem;
      font-weight: 700;
      margin: 0;
      letter-spacing: -4px;
    }
    .not-found__msg {
      font-size: 1.25rem;
      color: var(--gray-dark);
      margin: 0;
    }
  `],
})
export class NotFoundPage {}
