import { Component, HostListener, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Profile, ProfilePayload } from '../../../../core/models/profile.model';
import { AlertService } from '../../../../core/services/alert.service';
import { getApiErrorMessage } from '../../../../core/services/api-error.util';
import { AuthService } from '../../../../core/services/auth.service';
import { ProfileService } from '../../../../core/services/profile.service';
import { ProfileForm } from '../../../profile/components/profile-form/profile-form';
import { MyBookings } from '../../../profile/components/my-bookings/my-bookings';

// Ventana para editar el perfil desde la tienda. Usa el mismo formulario que el dashboard.
@Component({
  selector: 'app-profile-dialog',
  standalone: true,
  imports: [ProfileForm, MyBookings],
  template: `
    @if (open()) {
      <div class="overlay" (click)="cerrar()">
        <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="perfil-titulo" (click)="$event.stopPropagation()">
          <header class="dialog-head">
            <div>
              <h2 id="perfil-titulo">Editar perfil</h2>
              <p class="subtitle">Así te verán los demás en Ritmo</p>
            </div>
            <button type="button" class="close" (click)="cerrar()" aria-label="Cerrar">×</button>
          </header>

          @if (error()) {
            <p class="error">{{ error() }}</p>
          }

          @if (loading()) {
            <p class="loading">Cargando tu perfil…</p>
          } @else {
            <app-profile-form [value]="profile()" [saving]="saving()" (formSubmit)="guardar($event)" (cancelClick)="cargar()" />
          }
          <app-my-bookings />
        </section>
      </div>
    }
  `,
  styles: `
    .overlay { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; padding: 20px; background: rgba(15, 23, 42, 0.55); }
    .dialog { width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto; border-radius: 20px; background: #ffffff; padding: 24px 28px 28px; box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35); color: #0f172a; font-family: 'DM Sans', sans-serif; box-sizing: border-box; }
    .dialog-head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 20px; }
    .dialog-head h2 { margin: 0; font: 700 20px 'DM Sans', sans-serif; color: #0f172a; }
    .subtitle { margin: 4px 0 0; font-size: 14px; color: #64748b; }
    .close { width: 36px; height: 36px; flex: 0 0 36px; border: 0; border-radius: 50%; background: #f1f5f9; color: #475569; font-size: 20px; line-height: 1; cursor: pointer; }
    .close:hover { background: #e2e8f0; color: #0f172a; }
    .error { margin: 0 0 12px; color: #c43f43; font-size: 13px; }
    .loading { color: #64748b; font-size: 13px; }
  `
})
export class ProfileDialog {
  private readonly profileService = inject(ProfileService);
  private readonly authService = inject(AuthService);
  private readonly alerts = inject(AlertService);

  readonly open = input(false);
  readonly closed = output<void>();

  readonly profile = signal<Profile | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    // Cada vez que se abre, se carga el perfil actual
    effect(() => {
      if (this.open()) {
        untracked(() => void this.cargar());
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.cerrar();
  }

  cerrar(): void {
    this.closed.emit();
  }

  async cargar(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const respuesta = await this.profileService.getMe();
      this.profile.set(respuesta.data);
    } catch (error) {
      this.error.set(getApiErrorMessage(error, 'No se ha podido cargar tu perfil.'));
    } finally {
      this.loading.set(false);
    }
  }

  async guardar(payload: ProfilePayload): Promise<void> {
    this.saving.set(true);
    this.error.set(null);
    try {
      const respuesta = await this.profileService.updateMe(payload);
      this.profile.set(respuesta.data);
      // Actualiza nombre y foto de la cabecera
      await this.authService.refresh();
      await this.alerts.success('Perfil actualizado', 'Tus datos se han guardado correctamente.');
      this.cerrar();
    } catch (error) {
      this.error.set(getApiErrorMessage(error, 'No se han podido guardar los cambios.'));
    } finally {
      this.saving.set(false);
    }
  }
}
