import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { InputNumber } from 'primeng/inputnumber';
import { Select } from 'primeng/select';
import { map } from 'rxjs';

import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { calcPriceCents, rawPriceCents, toCents, toPesos } from '../../../../shared/utils/pricing';
import { Category, Product, ProductInput, SellBy, Supplier } from '../../products.models';

type VariantGroup = FormGroup<{
  id: FormControl<string | null>;
  name: FormControl<string>;
  stock: FormControl<number>;
}>;

/** Formulario de alta y edición de producto (panel derecho de Productos). */
@Component({
  selector: 'app-product-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Select, InputNumber, MoneyPipe],
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.scss',
})
export class ProductFormComponent {
  /** null = producto nuevo. */
  readonly product = input<Product | null>(null);
  readonly categories = input.required<Category[]>();
  readonly suppliers = input.required<Supplier[]>();
  /** Marcas ya cargadas, para sugerir al escribir (y no tener "Arcor" y "arcor"). */
  readonly brands = input<string[]>([]);
  readonly canEditPrices = input(false);
  readonly saving = input(false);
  readonly error = input<string | null>(null);

  readonly save = output<ProductInput>();
  readonly cancelEdit = output<void>();

  protected readonly sellByOptions: { value: SellBy; label: string }[] = [
    { value: 'unit', label: 'Unidad' },
    { value: 'unit-and-pack', label: 'Unidad y pack' },
  ];
  protected readonly expirationOptions = [
    { value: false, label: 'No aplica' },
    { value: true, label: 'Controla vencimiento' },
  ];

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(120)] }),
    brand: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(60)] }),
    barcode: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\d*$/)] }),
    categoryId: new FormControl<string | null>(null, Validators.required),
    supplierId: new FormControl<string | null>(null),
    costPesos: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    marginPct: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    isService: new FormControl(false, { nonNullable: true }),
    sellBy: new FormControl<SellBy>('unit', { nonNullable: true }),
    minStock: new FormControl<number | null>(0, [Validators.min(0)]),
    tracksExpiration: new FormControl(false, { nonNullable: true }),
    variants: new FormArray<VariantGroup>([]),
  });

  /** Valor actual del formulario como signal, para el precio en vivo. */
  private readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly isNew = computed(() => this.product() === null);
  protected readonly isService = computed(() => this.value().isService);

  protected readonly category = computed(() =>
    this.categories().find((c) => c.id === this.value().categoryId),
  );

  protected readonly roundTo = computed(() => this.category()?.roundTo ?? 10);

  protected readonly rawPrice = computed(() => {
    const { costPesos, marginPct } = this.value();
    return costPesos == null || marginPct == null ? null : rawPriceCents(toCents(costPesos), marginPct);
  });

  protected readonly finalPrice = computed(() => {
    const { costPesos, marginPct } = this.value();
    return costPesos == null || marginPct == null
      ? null
      : calcPriceCents(toCents(costPesos), marginPct, this.roundTo());
  });

  protected readonly lastChange = computed(() => {
    const change = this.product()?.lastPriceChange;
    if (!change) return null;
    const date = new Date(change.at).toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'America/Argentina/Buenos_Aires',
    });
    return `${date} (${change.pct >= 0 ? '+' : ''}${change.pct} %)`;
  });

  /** Input para escribir el nombre de una variante nueva. */
  protected readonly addingVariant = signal(false);
  private readonly variantInput = viewChild<ElementRef<HTMLInputElement>>('variantInput');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected get variants(): FormArray<VariantGroup> {
    return this.form.controls.variants;
  }

  constructor() {
    // Cargar el producto elegido (o vaciar para uno nuevo).
    effect(() => this.load(this.product()));

    // El cajero ve los precios pero no los cambia.
    effect(() => {
      const { costPesos, marginPct } = this.form.controls;
      for (const c of [costPesos, marginPct]) {
        if (this.canEditPrices()) c.enable({ emitEvent: false });
        else c.disable({ emitEvent: false });
      }
    });

    // Enfocar el nombre al crear uno nuevo.
    effect(() => {
      if (this.isNew()) setTimeout(() => this.nameInput()?.nativeElement.focus());
    });
  }

  isDirty(): boolean {
    return this.form.dirty;
  }

  /** Lo llama la página con Ctrl+S. */
  submit(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.save.emit({
      name: v.name.trim(),
      brand: v.brand.trim(),
      barcode: v.barcode.trim(),
      categoryId: v.categoryId!,
      supplierId: v.supplierId,
      costCents: toCents(v.costPesos),
      marginPct: v.marginPct ?? 0,
      isService: v.isService,
      sellBy: v.sellBy,
      minStock: v.isService ? 0 : (v.minStock ?? 0),
      tracksExpiration: v.tracksExpiration,
      variants: v.isService ? [] : v.variants.map((x) => ({ id: x.id ?? undefined, name: x.name.trim() })),
    });
  }

  /** Después de guardar bien: el formulario queda "limpio". */
  markSaved(): void {
    this.form.markAsPristine();
  }

  protected startAddVariant(): void {
    this.addingVariant.set(true);
    queueMicrotask(() => this.variantInput()?.nativeElement.focus());
  }

  protected confirmVariant(input: HTMLInputElement): void {
    const name = input.value.trim();
    if (name && !this.variants.value.some((v) => v.name?.toLowerCase() === name.toLowerCase())) {
      this.variants.push(this.variantGroup({ name }));
      this.form.markAsDirty();
    }
    input.value = '';
    this.addingVariant.set(false);
  }

  protected removeVariant(index: number): void {
    this.variants.removeAt(index);
    this.form.markAsDirty();
  }

  protected invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  private load(p: Product | null): void {
    this.variants.clear({ emitEvent: false });
    for (const v of p?.variants ?? []) this.variants.push(this.variantGroup(v), { emitEvent: false });
    this.form.reset({
      name: p?.name ?? '',
      brand: p?.brand ?? '',
      barcode: p?.barcode ?? '',
      categoryId: p?.categoryId ?? null,
      supplierId: p?.supplierId ?? null,
      costPesos: p ? toPesos(p.costCents) : null,
      marginPct: p?.marginPct ?? null,
      isService: p?.isService ?? false,
      sellBy: p?.sellBy ?? 'unit',
      minStock: p?.minStock ?? 0,
      tracksExpiration: p?.tracksExpiration ?? false,
    });
    this.addingVariant.set(false);
  }

  private variantGroup(v: { id?: string; name: string; stock?: number }): VariantGroup {
    return new FormGroup({
      id: new FormControl<string | null>(v.id ?? null),
      name: new FormControl(v.name, { nonNullable: true }),
      stock: new FormControl(v.stock ?? 0, { nonNullable: true }),
    });
  }
}
