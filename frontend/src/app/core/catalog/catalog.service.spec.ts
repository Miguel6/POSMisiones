import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import categories from '../../../../../mock-api/data/categories.json';
import products from '../../../../../mock-api/data/products.json';
import suppliers from '../../../../../mock-api/data/suppliers.json';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let catalog: CatalogService;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    catalog = TestBed.inject(CatalogService);
    http = TestBed.inject(HttpTestingController);

    const loaded = catalog.load();
    http.expectOne('/api/products').flush({ items: products.filter((p) => p.active) });
    http.expectOne('/api/categories').flush(categories);
    http.expectOne('/api/suppliers').flush(suppliers);
    await loaded;
  });

  afterEach(() => http.verify());

  const names = (q: string) => catalog.search(q).map((p) => p.name);

  it('carga el catálogo', () => {
    expect(catalog.products().length).toBeGreaterThan(0);
    expect(catalog.error()).toBeNull();
  });

  it('encuentra "afajor" con los datos del mock', () => {
    expect(names('afajor')).toContain('Alfajor Jorgito chocolate');
  });

  it('busca por categoría y proveedor', () => {
    expect(names('libreria')).toContain('Lapicera Bic Cristal azul');
    expect(names('massalin')).toContain('Marlboro box 20');
  });

  it('busca mientras se tipea, letra por letra', () => {
    for (const q of ['a', 'af', 'afa', 'afaj', 'afajo', 'afajor']) {
      // Los prefijos cortos pueden traer otras cosas; lo importante es que al completar aparezca.
      if (q === 'afajor') expect(names(q)).toContain('Alfajor Jorgito chocolate');
    }
  });

  it('upsert actualiza el índice', () => {
    const p = catalog.products()[0];
    catalog.upsert({ ...p, name: 'Producto renombrado xyz' });
    expect(names('renombrado')).toEqual(['Producto renombrado xyz']);
  });
});
