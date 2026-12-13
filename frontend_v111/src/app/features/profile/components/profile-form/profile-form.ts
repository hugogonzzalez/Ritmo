import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Profile, ProfilePayload } from '../../../../core/models/profile.model';

@Component({
  selector: 'app-profile-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form class="profile-form" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="avatar-card">
        <div class="avatar-preview" aria-hidden="true">
          @if (showImage()) {
            <img [src]="previewUrl()" alt="" (error)="brokenUrl.set(previewUrl())">
          } @else {
            <span>{{ previewInitials() }}</span>
          }
        </div>
        <div class="avatar-field">
          <label for="avatarUrl">Enlace de la foto</label>
          <input id="avatarUrl" type="url" formControlName="avatarUrl" maxlength="500" placeholder="https://…">
          <small class="hint">Pega el enlace de una imagen pública y cuadrada</small>
          @if (fieldInvalid('avatarUrl')) { <small class="field-error">Introduce una URL válida.</small> }
          @if (brokenUrl() && brokenUrl() === previewUrl()) { <small class="field-error">La URL no es una imagen válida. Se muestran las iniciales.</small> }
        </div>
      </div>

      <div class="form-grid">
        <div class="form-field">
          <label for="firstName">Nombre</label>
          <input id="firstName" formControlName="firstName" maxlength="60" placeholder="Ej. Ana">
          @if (fieldInvalid('firstName')) { <small class="field-error">Máximo 60 caracteres.</small> }
        </div>
        <div class="form-field">
          <label for="lastName">Apellidos</label>
          <input id="lastName" formControlName="lastName" maxlength="60" placeholder="Ej. García">
          @if (fieldInvalid('lastName')) { <small class="field-error">Máximo 60 caracteres.</small> }
        </div>
        <div class="form-field full">
          <label for="phone">Teléfono <span class="optional">(opcional)</span></label>
          <input id="phone" formControlName="phone" maxlength="20" placeholder="Ej. 600000000">
          @if (fieldInvalid('phone')) { <small class="field-error">Máximo 20 caracteres.</small> }
        </div>
        <div class="form-field full">
          <div class="label-row">
            <label for="bio">Biografía</label>
            <span class="counter">{{ bioCount() }} / 500</span>
          </div>
          <textarea id="bio" formControlName="bio" rows="4" maxlength="500" placeholder="Cuéntanos algo sobre ti"></textarea>
          @if (fieldInvalid('bio')) { <small class="field-error">Máximo 500 caracteres.</small> }
        </div>
      </div>

      <div class="form-actions">
        @if (form.dirty) {
          <span class="dirty"><i aria-hidden="true"></i>Cambios sin guardar</span>
        } @else {
          <span></span>
        }
        <div class="buttons">
          <button type="button" class="secondary-action" (click)="cancelClick.emit()">Deshacer cambios</button>
          <button type="submit" class="primary-action" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar cambios' }}</button>
        </div>
      </div>
    </form>
  `,
  styles: `
    .profile-form { display: flex; flex-direction: column; gap: 20px; }

    .avatar-card { display: flex; align-items: center; gap: 18px; padding: 16px; border-radius: 16px; background: #f8fafc; }
    .avatar-preview { display: grid; place-items: center; width: 72px; height: 72px; flex: 0 0 72px; overflow: hidden; border-radius: 50%; background: #dbeafe; color: #0878f9; font: 700 22px 'DM Sans', sans-serif; box-shadow: 0 0 0 4px #ffffff; }
    .avatar-preview img { width: 100%; height: 100%; object-fit: cover; }
    .avatar-field { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }

    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .form-field { min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .form-field.full { grid-column: 1 / -1; }
    .avatar-field label, .form-field label { color: #334155; font: 600 13px 'DM Sans', sans-serif; }
    .optional { font-weight: 400; color: #94a3b8; }
    .label-row { display: flex; justify-content: space-between; align-items: baseline; }
    .counter { color: #94a3b8; font-size: 12px; }
    .hint { color: #64748b; font-size: 12px; }

    input, textarea {
      width: 100%; box-sizing: border-box; height: 44px; padding: 0 14px;
      border: 1px solid #cbd5e1; border-radius: 12px; background: #ffffff;
      font: 400 15px 'DM Sans', sans-serif; color: #0f172a; outline: 0;
    }
    textarea { height: auto; min-height: 110px; padding: 12px 14px; line-height: 1.5; resize: vertical; }
    input:focus, textarea:focus { border-color: #0878f9; box-shadow: 0 0 0 4px rgba(8, 120, 249, 0.15); }
    .field-error { color: #c43f43; font-size: 12px; }

    .form-actions { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-top: 18px; border-top: 1px solid #e2e8f0; }
    .dirty { display: inline-flex; align-items: center; gap: 8px; color: #64748b; font-size: 13px; }
    .dirty i { width: 8px; height: 8px; border-radius: 50%; background: #f59e0b; display: inline-block; }
    .buttons { display: flex; gap: 10px; }
    .primary-action, .secondary-action {
      height: 42px; padding: 0 18px; display: inline-flex; align-items: center; justify-content: center;
      border-radius: 12px; font: 600 14px 'DM Sans', sans-serif; cursor: pointer;
    }
    .primary-action { border: 0; background: #0878f9; color: #ffffff; box-shadow: 0 6px 16px rgba(8, 120, 249, 0.3); }
    .primary-action:hover { background: #0669dc; }
    .primary-action:disabled { opacity: 0.6; cursor: wait; }
    .secondary-action { border: 1px solid #cbd5e1; background: #ffffff; color: #334155; }
    .secondary-action:hover { background: #f8fafc; }

    @media (max-width: 650px) {
      .form-grid { grid-template-columns: 1fr; }
      .form-field.full { grid-column: auto; }
      .form-actions { flex-direction: column-reverse; align-items: stretch; }
      .buttons { flex-direction: column; }
    }
  `
})
export class ProfileForm {
  private readonly fb = inject(FormBuilder).nonNullable;

  // Perfil actual y estado de guardado: los gestiona la página
  readonly value = input<Profile | null>(null);
  readonly saving = input(false);
  readonly formSubmit = output<ProfilePayload>();
  readonly cancelClick = output<void>();

  readonly form = this.fb.group({
    firstName: ['', [Validators.maxLength(60)]],
    lastName: ['', [Validators.maxLength(60)]],
    phone: ['', [Validators.maxLength(20)]],
    avatarUrl: ['', [Validators.maxLength(500)]],
    bio: ['', [Validators.maxLength(500)]]
  });

  // Valores del formulario en vivo, para la vista previa de la foto, las iniciales y el contador
  private readonly liveValues = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly bioCount = computed(() => (this.liveValues().bio ?? '').length);

  // URL escrita sin espacios; vacía significa "sin foto"
  readonly previewUrl = computed(() => {
    const url = (this.liveValues().avatarUrl ?? '').trim();
    return /^https?:\/\//i.test(url) ? url : null;
  });

  // URL que el navegador no ha podido cargar como imagen (así se cae a las iniciales)
  readonly brokenUrl = signal<string | null>(null);

  readonly showImage = computed(() => {
    const url = this.previewUrl();
    return url !== null && url !== this.brokenUrl();
  });

  readonly previewInitials = computed(() => {
    const values = this.liveValues();
    const letters = [values.firstName, values.lastName]
      .map((part) => (part ?? '').trim().charAt(0))
      .filter(Boolean)
      .join('')
      .toUpperCase();
    return letters || '?';
  });

  constructor() {
    effect(() => {
      const profile = this.value();

      this.brokenUrl.set(null);
      this.form.reset({
        firstName: profile?.firstName ?? '',
        lastName: profile?.lastName ?? '',
        phone: profile?.phone ?? '',
        avatarUrl: profile?.avatarUrl ?? '',
        bio: profile?.bio ?? ''
      });
    });
  }

  fieldInvalid(name: 'firstName' | 'lastName' | 'phone' | 'avatarUrl' | 'bio'): boolean {
    const control = this.form.controls[name];
    return control.touched && control.invalid;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.formSubmit.emit({
      firstName: this.emptyToNull(raw.firstName),
      lastName: this.emptyToNull(raw.lastName),
      phone: this.emptyToNull(raw.phone),
      avatarUrl: this.emptyToNull(raw.avatarUrl),
      bio: this.emptyToNull(raw.bio)
    });
  }

  // El backend acepta null para borrar un dato; una cadena vacía no es una URL válida
  private emptyToNull(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
}
